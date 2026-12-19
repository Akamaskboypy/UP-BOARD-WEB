import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { hideSplash, isNativeApp } from './native';

// The Android app ships its files inside the APK, so the website's offline service worker is not needed there
if (!isNativeApp) {
  const updateSW = registerSW({
    onNeedRefresh() {
      if (confirm('New content available. Reload?')) {
        updateSW(true);
      }
    },
    onOfflineReady() {
      console.log('App ready to work offline');
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// App hides the launch splash once it has drawn; never leave it up longer than this
setTimeout(hideSplash, 3000);
