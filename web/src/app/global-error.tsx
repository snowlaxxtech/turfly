'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

/**
 * Last-resort error boundary. It replaces the root layout, so styling is inline
 * and self-contained; no global stylesheet or shared component is required.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#f6f1e7',
          color: '#23281f',
          fontFamily:
            'Hanken Grotesk, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          padding: '24px',
        }}
      >
        <main style={{ maxWidth: '28rem', textAlign: 'center' }}>
          <p
            style={{
              margin: 0,
              fontSize: '0.625rem',
              fontWeight: 800,
              letterSpacing: '0.24em',
              textTransform: 'uppercase',
              color: '#2f5d3a',
            }}
          >
            Something broke
          </p>
          <h1
            style={{
              margin: '0.75rem 0 0',
              fontSize: '1.875rem',
              lineHeight: 1.15,
              fontWeight: 700,
            }}
          >
            That didn&apos;t go to plan.
          </h1>
          <p style={{ margin: '0.5rem 0 0', fontSize: '0.875rem', lineHeight: 1.6, color: '#5c6157' }}>
            The page hit an unexpected error. Retrying usually fixes it.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: '1.5rem',
              minHeight: '44px',
              padding: '0.75rem 1.25rem',
              borderRadius: '999px',
              border: 'none',
              background: '#2f5d3a',
              color: '#ffffff',
              fontSize: '0.875rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
          {error.digest ? (
            <p style={{ marginTop: '1.25rem', fontFamily: 'monospace', fontSize: '0.625rem', color: '#7a7f74' }}>
              ref: {error.digest}
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
