'use client';

import { useEffect, useState, type ComponentType } from 'react';
import { NOTICE_FRAME, OfflinePill, RestoredPill, type NoticeState } from './OfflineNotice';

/**
 * OfflineIndicator Component
 *
 * Shows a notification when the user loses internet connection.
 * Automatically hides when connection is restored.
 *
 * This component is in the root layout, so it loads with each page. Its motion
 * needs Framer Motion (39 KB), which the first paint does not need. So the
 * animated notice (OfflineToast) loads when the page is idle: early enough to
 * be in memory before the network goes away. Until then the notice shows
 * without motion.
 */
export default function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(true);
  const [showRestored, setShowRestored] = useState(false);
  const [Toast, setToast] = useState<ComponentType<NoticeState> | null>(null);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = () => {
      import('./OfflineToast')
        .then((module) => {
          if (!stopped) setToast(() => module.default);
        })
        .catch(() => {
          // Offline already: the notice without motion stays.
        });
    };
    const whenIdle = () => {
      timer = setTimeout(load, 1500);
    };
    if (document.readyState === 'complete') whenIdle();
    else window.addEventListener('load', whenIdle, { once: true });
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener('load', whenIdle);
    };
  }, []);

  useEffect(() => {
    // Check initial status
    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      setShowRestored(true);
      // Hide the "restored" message after 3 seconds
      setTimeout(() => setShowRestored(false), 3000);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowRestored(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (Toast) return <Toast isOnline={isOnline} showRestored={showRestored} />;
  if (!isOnline) {
    return (
      <div className={NOTICE_FRAME}>
        <OfflinePill />
      </div>
    );
  }
  if (showRestored) {
    return (
      <div className={NOTICE_FRAME}>
        <RestoredPill />
      </div>
    );
  }
  return null;
}
