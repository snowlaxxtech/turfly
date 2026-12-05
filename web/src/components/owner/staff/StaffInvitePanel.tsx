'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { Check, Copy, Mail, ShieldAlert } from 'lucide-react';
import { inviteStaffMember, type InviteStaffActionResult } from '@/app/owner/staff-permission-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const ROLE_HINTS: Record<string, string> = {
  manager: 'All 14 permissions by default.',
  staff: 'No access until you grant permissions.',
  bookings_only: 'Bookings, check-in and collections by default.',
};

export default function StaffInvitePanel({ venueId }: { venueId: string }) {
  const [state, formAction, pending] = useActionState<
    InviteStaffActionResult | null,
    FormData
  >(async (previous, formData) => inviteStaffMember(previous, formData), null);
  const [role, setRole] = React.useState('staff');
  const [copied, setCopied] = React.useState(false);
  const [copyError, setCopyError] = React.useState('');
  const inviteLink = state?.invite_link;

  React.useEffect(() => {
    setCopied(false);
    setCopyError('');
  }, [inviteLink]);

  async function copyLink() {
    if (!inviteLink) return;
    setCopyError('');
    try {
      await navigator.clipboard.writeText(new URL(inviteLink, window.location.origin).toString());
      setCopied(true);
    } catch {
      setCopyError('Copy failed. Select the link text and copy it manually.');
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="invite-staff-heading">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Mail className="size-4" aria-hidden />
        </span>
        <div>
          <h2 id="invite-staff-heading" className="font-display text-base font-bold tracking-tight text-foreground">
            Invite a teammate
          </h2>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted-foreground">
            Invitations expire after 7 days. The invitee must sign in with the same email to accept.
            Roles are enforced by the database; this form never sends a role to a public endpoint.
          </p>
        </div>
      </div>

      <form action={formAction} className="mt-4 space-y-3">
        <input type="hidden" name="venue_id" value={venueId} />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px_auto] sm:items-end">
          <div>
            <Label htmlFor="staff-invite-email">Email</Label>
            <Input
              id="staff-invite-email"
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              placeholder="manager@venue.in"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="staff-invite-role">Role</Label>
            <Select name="role" value={role} onValueChange={setRole}>
              <SelectTrigger id="staff-invite-role" className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manager">Manager</SelectItem>
                <SelectItem value="staff">Staff</SelectItem>
                <SelectItem value="bookings_only">Bookings only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="min-h-11" loading={pending}>
            Send invitation
          </Button>
        </div>
        <p className="text-[11px] font-semibold text-muted-foreground">
          {ROLE_HINTS[role]} You can fine-tune permissions after they accept.
        </p>
      </form>

      <div aria-live="polite" className="mt-3 space-y-2">
        {state?.error && (
          <p className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-[11px] font-semibold text-destructive">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {state.error}
          </p>
        )}

        {inviteLink && (
          <div className="rounded-xl border border-primary/25 bg-primary/[0.05] p-3">
            <div className="flex items-start gap-2">
              <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-foreground">
                  {state?.emailed
                    ? 'Invitation emailed. The link below also works.'
                    : state?.email_configured
                      ? 'Email delivery failed. Share this link manually.'
                      : 'Email provider is not configured. Share this link manually.'}
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <code className="min-w-0 flex-1 break-all rounded-lg border border-border bg-background px-2.5 py-2 font-mono text-[11px] text-muted-foreground">
                    {inviteLink}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-11 shrink-0"
                    onClick={copyLink}
                  >
                    <Copy aria-hidden />
                    {copied ? 'Copied' : 'Copy link'}
                  </Button>
                </div>
                {copyError && (
                  <p className="mt-1 text-[11px] font-semibold text-destructive">{copyError}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
