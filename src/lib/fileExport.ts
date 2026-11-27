import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNativePlatform } from './platform';

/**
 * Cross-platform text file export.
 *
 * - Web (browser / Firebase Hosting): classic Blob + <a download>.
 * - Android (Capacitor WebView): `<a download>` and blob URLs are silently ignored,
 *   so we write the file into the app cache with @capacitor/filesystem and open the
 *   native share sheet (@capacitor/share) → user can save to Drive/Files, Zalo, Gmail…
 */

const UTF8_BOM = '\uFEFF';

function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|\s]+/g, '_');
}

function downloadInBrowser(fileName: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function shareOnNative(fileName: string, content: string, title: string): Promise<void> {
  const path = `exports/${sanitizeFileName(fileName)}`;
  const written = await Filesystem.writeFile({
    path,
    data: content,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  try {
    await Share.share({ title, dialogTitle: title, files: [written.uri] });
  } catch (err: any) {
    // User dismissing the share sheet is not an error.
    const msg = String(err?.message ?? err ?? '');
    if (/cancel/i.test(msg)) return;
    throw err;
  }
}

/**
 * Save/share a text file. `addBom` prefixes a UTF-8 BOM so Excel renders Vietnamese correctly.
 */
export async function exportTextFile(opts: {
  fileName: string;
  content: string;
  mimeType: string;
  title?: string;
  addBom?: boolean;
}): Promise<void> {
  const content = opts.addBom && !opts.content.startsWith(UTF8_BOM) ? UTF8_BOM + opts.content : opts.content;
  if (isNativePlatform()) {
    await shareOnNative(opts.fileName, content, opts.title ?? opts.fileName);
    return;
  }
  downloadInBrowser(opts.fileName, content, opts.mimeType);
}

export function exportCsvFile(fileName: string, csv: string, title?: string): Promise<void> {
  return exportTextFile({ fileName, content: csv, mimeType: 'text/csv;charset=utf-8;', title, addBom: true });
}

/**
 * Print an HTML document.
 * - Web: opens a print window (existing behaviour).
 * - Android WebView: window.open/print are not supported, so the HTML report is shared
 *   as a file; the user opens it in Chrome / a viewer and prints or saves as PDF.
 */
export async function printOrShareHtml(fileName: string, html: string, title?: string): Promise<void> {
  if (isNativePlatform()) {
    await shareOnNative(fileName, html, title ?? fileName);
    return;
  }
  const w = window.open('', '_blank');
  if (w) {
    w.document.write(html);
    w.document.close();
    w.print();
  } else {
    // Popup blocked → fall back to downloading the HTML file.
    downloadInBrowser(fileName, html, 'text/html;charset=utf-8;');
  }
}
