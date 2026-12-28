'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { NOTICE_FRAME, OfflinePill, RestoredPill, type NoticeState } from './OfflineNotice';

const drop = {
  initial: { y: -100, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  exit: { y: -100, opacity: 0 },
  transition: { type: 'spring', damping: 20, stiffness: 300 },
} as const;

/** The notices with their spring. Loaded by OfflineIndicator after the page is idle. */
export default function OfflineToast({ isOnline, showRestored }: NoticeState) {
  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div key="offline" {...drop} className={NOTICE_FRAME}>
          <OfflinePill />
        </motion.div>
      )}
      {isOnline && showRestored && (
        <motion.div key="restored" {...drop} className={NOTICE_FRAME}>
          <RestoredPill />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
