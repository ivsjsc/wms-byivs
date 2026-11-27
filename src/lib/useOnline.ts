import { useEffect, useState } from 'react';
import { subscribeNetworkStatus } from './networkGuard';

/** Reactive online flag (Capacitor Network on Android, window online/offline on web). */
export function useOnline(): boolean {
  const [online, setOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  useEffect(() => subscribeNetworkStatus(setOnline), []);
  return online;
}
