'use client';

import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/** Says that the connection is lost, and goes away when it is back. */
export default function OfflineIndicator() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
      {offline && (
        <p className="flex items-center gap-3 rounded-full bg-ink px-5 py-3 font-semibold text-paper shadow-float">
          <WifiOff size={18} aria-hidden />
          You are offline. The page still works.
        </p>
      )}
    </div>
  );
}
