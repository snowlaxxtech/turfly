'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { RotateCcw, Home } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Surface in console only  -  no PII is included by the app's error boundary.
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-[70vh] place-items-center bg-background px-4">
      <div className="w-full max-w-md text-center">
        <p className="font-mono text-[10px] font-black uppercase tracking-[0.24em] text-primary">Something broke</p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground">That didn&apos;t go to plan.</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The page hit an unexpected error. Retrying usually fixes it  -  if not, head back to the home page.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Button onClick={reset} variant="premium"><RotateCcw /> Try again</Button>
          <Link href="/" className={cn(buttonVariants({ variant: 'outline' }))}><Home /> Home</Link>
          <Link href="/for-owners" className={cn(buttonVariants({ variant: 'ghost' }))}>For venue owners</Link>
          <Link href="/for-players" className={cn(buttonVariants({ variant: 'ghost' }))}>For players</Link>
        </div>
        {error.digest && <p className="mt-5 font-mono text-[10px] text-muted-foreground/60">ref: {error.digest}</p>}
      </div>
    </div>
  );
}
