// ╔══════════════════════════════════════════════════════════════╗
// ║  PERSIST — useState + localStorage                          ║
// ║  For UI-side state that should survive a refresh during a   ║
// ║  demo (active tab, last scenario, user preferences).        ║
// ║                                                              ║
// ║  NOTE: actual link impairments are backend-owned and come   ║
// ║  through the WebSocket telemetry stream. We don't persist   ║
// ║  them here — a page refresh just re-syncs from the backend. ║
// ╚══════════════════════════════════════════════════════════════╝

import { useState, useEffect } from 'react';

export function usePersistentState(key, initialValue) {
  const storageKey = `sdwan-sim:${key}`;
  const [value, setValue] = useState(() => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      return stored !== null ? JSON.parse(stored) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      /* quota exceeded / storage disabled - fail silently */
    }
  }, [storageKey, value]);

  return [value, setValue];
}
