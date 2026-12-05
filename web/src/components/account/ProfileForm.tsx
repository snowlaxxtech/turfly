'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { updateProfile } from '@/app/auth/auth-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Check, AlertCircle, Mail, Lock } from 'lucide-react';

export default function ProfileForm({ user }: { user: { full_name: string; email: string; phone: string } }) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => updateProfile(null, fd), null as any);

  return (
    <form action={action as any} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      {state?.error && (
        <p className="flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-xs font-semibold text-destructive">
          <AlertCircle className="size-3.5" /> {state.error}
        </p>
      )}
      {state?.ok && (
        <p className="flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2.5 text-xs font-bold text-primary">
          <Check className="size-3.5" /> Profile updated
        </p>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="name">Full name</Label>
        <Input id="name" name="name" defaultValue={user.full_name} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="phone">Mobile (WhatsApp)</Label>
        <Input id="phone" name="phone" defaultValue={user.phone.replace('+91', '')} placeholder="98765 43210" inputMode="tel" />
      </div>
      <div className="space-y-1.5">
        <Label>Email</Label>
        <div className="relative">
          <Mail className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={user.email} disabled className="pl-10 opacity-70" />
        </div>
        <p className="flex items-center gap-1 text-[10px] text-muted-foreground"><Lock className="size-2.5" /> Email changes require re-verification  -  contact support.</p>
      </div>

      <Button type="submit" loading={pending} className="w-full sm:w-auto">{pending ? 'Saving' : 'Save changes'}</Button>
    </form>
  );
}
