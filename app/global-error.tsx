'use client';

import './globals.css';
import ErrorPage from './error';

/** Shown when the root layout itself fails, so it brings its own document. */
export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <head>
        <title>This page did not load</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
      </head>
      <body>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
