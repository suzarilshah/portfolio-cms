'use client';

import dynamic from 'next/dynamic';

// The screen uses Framer Motion (39 KB). Next loads this file with each page,
// so the screen itself loads only for an address that does not exist.
const NotFoundScreen = dynamic(() => import('./components/NotFoundScreen'));

export default function NotFound() {
  return <NotFoundScreen />;
}
