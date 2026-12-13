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
const rlsTest = readFileSync(join(root, 'supabase/tests/rls_test.sql'), 'utf8');

const stubs = readFileSync(join(root, 'supabase/tests/local_stubs.sql'), 'utf8');

const db = await PGlite.create({ extensions: { pgcrypto } });
try {
  await db.exec(stubs);
  console.log('stubs: ok');
  await db.exec(migration);
  console.log('migration 202612130001_init.sql: ok');
  const res = await db.exec(rlsTest);
  const last = res.at(-1);
  console.log('rls_test.sql:', JSON.stringify(last?.rows ?? []));
  console.log('SQL/RLS LOCAL TESTS PASSED');
} finally {
  await db.close();
}
