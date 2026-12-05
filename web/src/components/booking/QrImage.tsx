'use client';

import * as React from 'react';
import Image from 'next/image';

export function QrImage({
  value,
  label,
  size = 248,
  className,
}: {
  value: string;
  label: string;
  size?: number;
  className?: string;
}) {
  const [src, setSrc] = React.useState('');
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    setSrc('');
    setFailed(false);
    void import('qrcode')
      .then((module) =>
        module.default.toDataURL(value, {
          width: size,
          margin: 2,
          color: { dark: '#04120c', light: '#ffffff' },
        })
      )
      .then((dataUrl) => {
        if (!cancelled) setSrc(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [size, value]);

  if (failed) {
    return (
      <div
        className={className}
        style={{ width: size, height: size }}
        role="img"
        aria-label={`${label}. QR code unavailable, use the booking code.`}
      >
        <div className="grid size-full place-items-center rounded-lg border border-border bg-white p-3 text-center text-[10px] font-semibold text-black">
          QR unavailable. Show the booking code instead.
        </div>
      </div>
    );
  }

  if (!src) {
    return (
      <div
        className={className}
        style={{ width: size, height: size }}
        aria-hidden
      >
        <div className="size-full animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  return (
    <Image
      src={src}
      width={size}
      height={size}
      alt={label}
      className={className}
      style={{ width: size, height: 'auto', maxWidth: '100%' }}
      unoptimized
    />
  );
}
