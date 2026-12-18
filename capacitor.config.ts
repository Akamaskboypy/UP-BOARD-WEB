import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.akamaskboypy.upboard',
  appName: 'UP Board',
  webDir: 'dist',
  android: {
    // Firebase + Google fonts are loaded over https only
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: '#0B0F17',
      showSpinner: false,
    },
    SocialLogin: {
      // Only Google sign-in is used: leave the other providers' SDKs out of the APK
      providers: {
        google: true,
        facebook: false,
        apple: false,
        twitter: false,
      },
    },
  },
};

export default config;
