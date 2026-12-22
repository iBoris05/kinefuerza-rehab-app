import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kinefuerza.rehab',
  appName: 'KineFuerza',
  webDir: 'dist',
  server: {
    hostname: 'kinefuerza.local',
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#F4F1EA',
  },
};

export default config;
