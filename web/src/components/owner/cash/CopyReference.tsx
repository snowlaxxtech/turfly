'use client';

import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';

/** Copy a shareable handover reference without exposing any secret. */
export function CopyReference({ value, label = 'Copy reference' }: { value: string; label?: string }) {
  const [copied, setCopied] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  async function copy() {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_500);
    } catch {
      setFailed(true);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="outline" className="h-11" onClick={copy}>
        {copied ? <Check /> : <Copy />}
        {copied ? 'Copied' : label}
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? 'Reference copied to clipboard' : failed ? 'Could not copy the reference' : ''}
      </span>
      {failed && <span className="text-[10px] font-semibold text-destructive">Copy failed  -  select the reference manually.</span>}
    </span>
  );
}
