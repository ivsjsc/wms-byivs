import { Style, StatusBar } from '@capacitor/status-bar';
import { isNativePlatform } from './platform';

/**
 * One-time setup for the Capacitor Android shell. No-op on the web build.
 *
 * Layout model: edge-to-edge (WebView draws under the system bars, which Android 15+
 * enforces anyway). Content is kept clear of the bars by the safe-area CSS in index.css
 * (`--wms-safe-*` variables), so we only need to keep the status-bar icon colour in
 * sync with the app theme (light/dark class on <html>).
 */
export async function initNativeShell(): Promise<void> {
  if (!isNativePlatform()) return;

  document.documentElement.classList.add('native-app');

  const applyStyle = async () => {
    const dark = document.documentElement.classList.contains('dark');
    try {
      // Style.Dark = light icons (for dark backgrounds); Style.Light = dark icons.
      await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    } catch {
      /* plugin not available — ignore */
    }
  };

  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
  } catch {
    /* ignore */
  }
  await applyStyle();

  new MutationObserver(() => void applyStyle()).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
}
