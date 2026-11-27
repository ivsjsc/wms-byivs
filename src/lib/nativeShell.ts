import { Style, StatusBar } from '@capacitor/status-bar';
import { isNativePlatform } from './platform';

/**
 * One-time setup for the Capacitor Android shell. No-op on the web build.
 *
 * Uses a non-overlay dark status bar (#0f172a with light icons) so status bar
 * text never washes out against light app surfaces or overlaps web content.
 */
export async function initNativeShell(): Promise<void> {
  if (!isNativePlatform()) return;

  document.documentElement.classList.add('native-app');

  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    /* ignore */
  }
  try {
    await StatusBar.setBackgroundColor({ color: '#0f172a' });
  } catch {
    /* ignore */
  }
  try {
    // Style.Dark = light icons/text on dark background.
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    /* ignore */
  }
}
