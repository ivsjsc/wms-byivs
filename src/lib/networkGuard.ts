import { Network } from '@capacitor/network';
import { isNativePlatform } from './platform';

/**
 * Network guard for ledger-writing operations (runTransaction in stockService /
 * commercialService / distributionService).
 *
 * Firestore transactions REQUIRE a live server round-trip: they are never queued
 * offline. On a flaky mobile connection the SDK would retry and finally fail with
 * `unavailable`, leaving the operator unsure whether the voucher was posted.
 * We therefore fail fast — BEFORE starting any write — with a clear Vietnamese
 * message. This is a UI-side pre-check only; it does not alter any service logic.
 */

export const OFFLINE_LEDGER_MESSAGE =
  'Mất kết nối mạng — không thể ghi sổ kho/công nợ lúc này. Vui lòng kiểm tra Wi-Fi/4G rồi thử lại. (Chưa có dữ liệu nào được ghi.)';

export class OfflineLedgerWriteError extends Error {
  readonly code = 'OFFLINE';
  constructor(message = OFFLINE_LEDGER_MESSAGE) {
    super(message);
    this.name = 'OfflineLedgerWriteError';
  }
}

/** Current connectivity: Capacitor Network on native, navigator.onLine on web. */
export async function isNetworkOnline(): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      const status = await Network.getStatus();
      return status.connected;
    } catch {
      // Plugin unavailable → fall back to the WebView flag.
    }
  }
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

/** Throws OfflineLedgerWriteError when the device is offline. */
export async function assertOnlineForLedgerWrite(): Promise<void> {
  if (!(await isNetworkOnline())) {
    throw new OfflineLedgerWriteError();
  }
}

/** Subscribe to connectivity changes. Returns an unsubscribe function. */
export function subscribeNetworkStatus(cb: (online: boolean) => void): () => void {
  if (isNativePlatform()) {
    let removed = false;
    let remove: (() => void) | null = null;
    Network.addListener('networkStatusChange', (s) => cb(s.connected))
      .then((h) => {
        if (removed) void h.remove();
        else remove = () => void h.remove();
      })
      .catch(() => undefined);
    void isNetworkOnline().then((v) => { if (!removed) cb(v); });
    return () => {
      removed = true;
      remove?.();
    };
  }

  const onUp = () => cb(true);
  const onDown = () => cb(false);
  window.addEventListener('online', onUp);
  window.addEventListener('offline', onDown);
  return () => {
    window.removeEventListener('online', onUp);
    window.removeEventListener('offline', onDown);
  };
}
