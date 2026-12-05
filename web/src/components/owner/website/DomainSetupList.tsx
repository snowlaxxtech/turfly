'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface VenueDomainRow {
  id: string;
  domain: string;
  status: string;
  verification_token: string;
  verified_at: string | null;
  created_at: string;
}

const SECOND_LEVEL_SUFFIXES = new Set([
  'co',
  'com',
  'org',
  'net',
  'gov',
  'ac',
  'edu',
  'firm',
  'gen',
  'ind',
  'nic',
]);

function isApexDomain(domain: string): boolean {
  const labels = domain.split('.').filter(Boolean);
  if (labels.length <= 2) return true;
  if (labels.length === 3 && SECOND_LEVEL_SUFFIXES.has(labels[1])) return true;
  return false;
}

function formatVerifiedAt(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function DomainRowItem({ row, cnameTarget }: { row: VenueDomainRow; cnameTarget: string }) {
  const router = useRouter();
  const [checking, setChecking] = React.useState(false);
  const [detail, setDetail] = React.useState<string | null>(null);
  const verified = row.status === 'verified';
  const apex = isApexDomain(row.domain);
  const verifiedAt = formatVerifiedAt(row.verified_at);

  const checkDns = async () => {
    setChecking(true);
    setDetail(null);
    try {
      const response = await fetch('/api/owner/domain/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain_id: row.id }),
      });
      const payload = (await response.json()) as { ok?: boolean; detail?: string };
      setDetail(payload.detail || (response.ok ? 'Domain verified.' : 'The DNS records are not ready yet.'));
      if (response.ok && payload.ok) router.refresh();
    } catch {
      setDetail('The DNS check could not run. Try again.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <li className="rounded-xl border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 break-all font-mono text-xs font-semibold text-foreground">{row.domain}</p>
        <span
          className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-[9px] font-bold uppercase tracking-[0.12em] ${
            verified
              ? 'border-primary/30 bg-primary/10 text-primary'
              : 'border-border bg-muted text-muted-foreground'
          }`}
        >
          {verified ? 'Verified' : row.status}
        </span>
      </div>

      {verified && verifiedAt ? (
        <p className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-primary">
          <CheckCircle2 className="size-3" aria-hidden />
          Verified on {verifiedAt}
        </p>
      ) : null}

      <div className="mt-3 space-y-2 text-[11px] leading-5 text-muted-foreground">
        {apex ? (
          <>
            <p>
              <span className="font-semibold text-foreground">Apex domain.</span> Some DNS providers
              do not allow a CNAME at the apex. If yours supports ALIAS or ANAME, point the root domain
              at <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-foreground">{cnameTarget}</code>.
              Otherwise use an A record with the IP address from your hosting provider. Apex domains
              depend on host and DNS support.
            </p>
            <p>
              <span className="font-semibold text-foreground">A record</span> at{' '}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-foreground">{row.domain}</code>{' '}
              to the IP shown by your host.
            </p>
          </>
        ) : (
          <p>
            <span className="font-semibold text-foreground">CNAME</span> at{' '}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-foreground">{row.domain}</code>{' '}
            to{' '}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-foreground">{cnameTarget}</code>.
          </p>
        )}

        <p>
          <span className="font-semibold text-foreground">TXT</span> at{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-foreground">_turfly.{row.domain}</code>{' '}
          with the value{' '}
          <code className="break-all rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-foreground">
            {row.verification_token}
          </code>
          .
        </p>
        <p className="text-[10px]">
          DNS changes can take time to propagate. The check reads the TXT record and the CNAME from the
          public DNS.
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={checkDns}
          loading={checking}
          disabled={checking}
        >
          {checking ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}
          Check DNS now
        </Button>
        {detail ? (
          <p className={`text-[10px] font-semibold ${detail.toLowerCase().includes('verified') ? 'text-primary' : 'text-muted-foreground'}`}>
            {detail}
          </p>
        ) : null}
      </div>
    </li>
  );
}

export function DomainSetupList({
  domains,
  cnameTarget,
}: {
  domains: VenueDomainRow[];
  cnameTarget: string;
}) {
  if (domains.length === 0) {
    return (
      <p className="mt-2 rounded-xl border border-dashed border-border px-3 py-4 text-[11px] leading-5 text-muted-foreground">
        No custom domain added yet. Add one below to see its DNS records.
      </p>
    );
  }

  return (
    <ul className="mt-3 space-y-2">
      {domains.map((row) => (
        <DomainRowItem key={row.id} row={row} cnameTarget={cnameTarget} />
      ))}
    </ul>
  );
}
