// Local disposable SQL/RLS test using PGlite (Postgres WASM). No accounts, no network.
// Creates minimal Supabase stubs (auth/storage/realtime/roles), applies the real
// migration, then runs supabase/tests/rls_test.sql (which rolls itself back).
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const migration = readFileSync(join(root, 'supabase/migrations/202612130001_init.sql'), 'utf8');
const migration2 = readFileSync(join(root, 'supabase/migrations/202612130002_next_level.sql'), 'utf8');
const migration3 = readFileSync(join(root, 'supabase/migrations/202612130003_competitor_grade.sql'), 'utf8');
const rlsTest = readFileSync(join(root, 'supabase/tests/rls_test.sql'), 'utf8');

const stubs = readFileSync(join(root, 'supabase/tests/local_stubs.sql'), 'utf8');

const db = await PGlite.create({ extensions: { pgcrypto } });
try {
  await db.exec(stubs);
  console.log('stubs: ok');
  await db.exec(migration);
  console.log('migration 202612130001_init.sql: ok');
  await db.exec(migration2);
  console.log('migration 202612130002_next_level.sql: ok');
  await db.exec(migration3);
  console.log('migration 202612130003_competitor_grade.sql: ok');
  const open = await db.query(`select public.salon_is_open('{"mon":["09:00","18:00"]}'::jsonb,'Europe/Oslo','2026-12-14T10:00:00Z'::timestamptz) as o1,
    public.salon_is_open('{"mon":["09:00","18:00"]}'::jsonb,'Europe/Oslo','2026-12-14T20:00:00Z'::timestamptz) as o2,
    public.salon_is_open('{}'::jsonb,'Europe/Oslo') as o3`);
  if(!(open.rows[0].o1===true&&open.rows[0].o2===false&&open.rows[0].o3===true)) throw new Error('salon_is_open assert failed '+JSON.stringify(open.rows));
  console.log('salon_is_open asserts: ok');
  const res = await db.exec(rlsTest);
  const last = res.at(-1);
  console.log('rls_test.sql:', JSON.stringify(last?.rows ?? []));
  console.log('SQL/RLS LOCAL TESTS PASSED');
} finally {
  await db.close();
}
