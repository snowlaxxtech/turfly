import GuestLookup from '@/components/account/GuestLookup';

export const metadata = { title: 'Guest booking lookup' };
export const dynamic = 'force-dynamic';

export default function GuestLookupPage() {
  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Find a guest pass</h1>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Paste the secure link from your confirmation. The booking code alone intentionally cannot open personal details.
        </p>
      </div>
      <GuestLookup />
    </div>
  );
}
