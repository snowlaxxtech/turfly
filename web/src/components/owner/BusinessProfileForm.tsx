'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { saveBusinessProfile } from '@/app/owner/owner-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Check } from 'lucide-react';

export default function BusinessProfileForm({ account, email }: { account: any; email: string }) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => saveBusinessProfile(null, fd), null as any);
  return (
    <form action={action as any} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="business_name">Business / owner name</Label><Input id="business_name" name="business_name" defaultValue={account?.business_name || ''} required /></div>
        <div><Label htmlFor="business_type">Business type</Label><Input id="business_type" name="business_type" placeholder="Proprietorship, LLP, Pvt Ltd" defaultValue={account?.business_type || ''} /></div>
        <div><Label htmlFor="phone">Phone</Label><Input id="phone" name="phone" inputMode="tel" placeholder="98765 43210" defaultValue={(account?.phone || '').replace('+91', '')} /></div>
        <div><Label htmlFor="billing_email">Billing email</Label><Input id="billing_email" name="billing_email" type="email" defaultValue={account?.billing_email || email} /></div>
      </div>
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="flex items-center gap-1.5 text-[11px] font-bold text-primary"><Check className="size-3.5" /> Business profile saved</p>}
      <Button type="submit" loading={pending}>{state?.ok ? 'Saved' : 'Save business profile'}</Button>
    </form>
  );
}
