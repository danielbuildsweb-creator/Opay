import type {CapacitorConfig} from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.daniel.myapp',
  appName: 'OPay',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
