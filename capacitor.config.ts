import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'org.chatsirlax.tutor',
  appName: 'Chat Sir Lax',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#fef3c7',
  },
};

export default config;
