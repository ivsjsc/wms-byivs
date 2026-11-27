import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor (Android) shell for WMS by IVS.
 *
 * - Reuses the exact Vite web build in `dist/` (same bundle as Firebase Hosting).
 * - Talks to the same Production Firebase project (`wms-byivs`) via the Web SDK config
 *   compiled into the bundle — no separate backend or data copy.
 * - `androidScheme: 'https'` serves the app from https://localhost so Firebase Auth
 *   persistence (IndexedDB) and secure-context APIs work as on the web.
 */
const config: CapacitorConfig = {
  appId: 'vn.ivsjsc.wms',
  appName: 'WMS by IVS',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    // Never allow cleartext / mixed content in the production shell.
    allowMixedContent: false,
    // webContentsDebuggingEnabled left undefined → Capacitor enables chrome://inspect
    // only for debug APKs and disables it automatically for release builds.
  },
  plugins: {
    // Capacitor 8 core: inject --safe-area-inset-* CSS vars for older Android WebViews
    // (env(safe-area-inset-*) is unreliable on Chromium < 140 in edge-to-edge mode).
    SystemBars: {
      insetsHandling: 'css',
    },
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
};

export default config;
