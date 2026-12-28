'use client';

import { WifiOff, Wifi, RefreshCw } from 'lucide-react';

/** The two notices of OfflineIndicator, without their motion. */
export const NOTICE_FRAME = 'fixed top-0 left-0 right-0 z-[9999] flex items-center justify-center';

export interface NoticeState {
  isOnline: boolean;
  showRestored: boolean;
}

export function OfflinePill() {
  return (
    <div className="m-4 px-6 py-3 bg-gradient-to-r from-red-600 to-red-500 text-white rounded-full shadow-lg shadow-red-500/25 flex items-center gap-3">
      <WifiOff className="w-5 h-5 animate-pulse" />
      <span className="font-medium">You&apos;re offline</span>
      <span className="text-white/80 text-sm hidden sm:inline">
        • Check your connection
      </span>
      <button
        onClick={() => window.location.reload()}
        className="ml-2 p-1.5 bg-white/20 rounded-full hover:bg-white/30 transition-colors"
        title="Retry"
      >
        <RefreshCw className="w-4 h-4" />
      </button>
    </div>
  );
}

export function RestoredPill() {
  return (
    <div className="m-4 px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-500 text-white rounded-full shadow-lg shadow-green-500/25 flex items-center gap-3">
      <Wifi className="w-5 h-5" />
      <span className="font-medium">Back online</span>
    </div>
  );
}
