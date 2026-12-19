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
    SystemBars: {
      // The page is edge-to-edge (viewport-fit=cover) and pads itself with env(safe-area-inset-*)
      initialViewportFitValueHint: 'cover',
    },
    SplashScreen: {
      // The page hides the splash itself as soon as it has drawn (src/main.tsx), so there is no fixed wait
      launchAutoHide: false,
      launchShowDuration: 4000,
      launchFadeOutDuration: 150,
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
