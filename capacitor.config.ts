import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.wahaw.client',
  appName: 'wahaw',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#FAF8F4',
  },
  plugins: {
    Camera: {
      presentationStyle: 'fullscreen',
    },
  },
};

export default config;
