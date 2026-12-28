'use client';

import dynamic from 'next/dynamic';
import type { ErrorProps } from './components/ErrorScreen';

// The screen uses Framer Motion (39 KB). Next loads this file with each page,
// so the screen itself loads only when there is an error to show.
const ErrorScreen = dynamic(() => import('./components/ErrorScreen'), { loading: () => null });

export default function Error(props: ErrorProps) {
  return <ErrorScreen {...props} />;
}
