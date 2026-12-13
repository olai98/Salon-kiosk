import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'no.agdertk.salonkiosk.admin',
  appName: 'Salon Kiosk Admin',
  webDir: 'www',
  server: { androidScheme: 'https' }, // never point production server.url at a remote website
  ios: { contentInset: 'always' },
  plugins: { PushNotifications: { presentationOptions: ['badge','sound','alert'] } }
};
export default config;
