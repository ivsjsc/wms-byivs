import { Capacitor } from '@capacitor/core';

/**
 * True when running inside the Capacitor native shell (Android APK).
 * Always false on the Firebase Hosting web build opened in a normal browser.
 */
export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** 'android' | 'ios' | 'web' */
export function getPlatform(): string {
  try {
    return Capacitor.getPlatform();
  } catch {
    return 'web';
  }
}
