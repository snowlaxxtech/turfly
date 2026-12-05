'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Clock3, Mail, ShieldAlert, X } from 'lucide-react';
import { revokeStaffInvitationAction } from '@/app/owner/staff-permission-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/Button';
import {
  invitationStateLabel,
  roleLabel,
  type InvitationDisplayState,
  type VenueRole,
} from '@/components/owner/staff/permission-model';
import { formatDate } from '@/lib/utils';

export interface StaffInvitationItem {
  id: string;
  email: string;
  role: VenueRole;
  state: InvitationDisplayState;
  createdAt: string | null;
  expiresAt: string | null;
  acceptedAt: string | null;
  invitedByName: string | null;
}

function badgeVariant(state: InvitationDisplayState) {
  if (state === 'pending') return 'default' as const;
  if (state === 'accepted') return 'secondary' as const;
  if (state === 'expired') return 'warn' as const;
  if (state === 'revoked') return 'danger' as const;
  return 'outline' as const;
}

function dateOrFallback(value: string | null): string {
  if (!value) return 'date unavailable';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? 'date unavailable' : formatDate(value);
}

function expiryCopy(state: InvitationDisplayState, expiresAt: string | null, acceptedAt: string | null) {
  if (state === 'accepted') return `Accepted ${dateOrFallback(acceptedAt)}`;
  if (state === 'revoked') return 'Revoked  -  this invite link can no longer be used';
  if (state === 'expired') return `Expired ${dateOrFallback(expiresAt)}  -  resend an invitation for a fresh 7-day link`;
  if (state === 'pending') return `Expires ${dateOrFallback(expiresAt)}`;
  return 'Status unavailable';
}

export default function StaffInvitationsPanel({
  venueId,
  invitations,
}: {
  venueId: string;
  invitations: StaffInvitationItem[];
}) {
  const router = useRouter();
  const [revoked, setRevoked] = React.useState<Record<string, boolean>>({});
  const [confirmId, setConfirmId] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');

  const serverSignature = invitations
    .map(
      (invitation) =>
        `${invitation.id}:${invitation.state}:${invitation.expiresAt || ''}:${invitation.acceptedAt || ''}`
    )
    .join('|');

  // Follow the last server state after a refresh (for example, re-inviting the
  // same email reuses the row id and must clear the local "revoked" mark).
  React.useEffect(() => {
    setRevoked({});
    setError('');
  }, [serverSignature]);

  async function revoke(invitation: StaffInvitationItem) {
    setError('');
    setNotice('');
    setBusyId(invitation.id);
    try {
      const result = await revokeStaffInvitationAction({
        venueId,
        invitationId: invitation.id,
      });
      if (!result.ok) {
        setError(result.error);
        setConfirmId(null);
        return;
      }
      setRevoked((current) => ({ ...current, [invitation.id]: true }));
      setConfirmId(null);
      setNotice(`Invitation for ${invitation.email} was revoked. The link is no longer valid.`);
      router.refresh();
    } catch {
      setError('The invitation could not be revoked. Check your connection and try again.');
      setConfirmId(null);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card" aria-labelledby="staff-invitations-heading">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
        <div>
          <h2 id="staff-invitations-heading" className="font-display text-base font-bold tracking-tight text-foreground">
            Invitations
          </h2>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Invitation links are shown once when sent. Revoking a pending invitation stops the link immediately.
          </p>
        </div>
        <Badge variant="outline">{invitations.length} total</Badge>
      </div>

      <div aria-live="polite" className="px-4 pt-3 sm:px-5">
        {error && (
          <p className="mb-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-[11px] font-semibold text-destructive">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        )}
        {notice && (
          <p className="mb-3 rounded-xl border border-primary/25 bg-primary/[0.05] p-3 text-[11px] font-semibold text-primary">
            {notice}
          </p>
        )}
      </div>

      {invitations.length === 0 ? (
        <div className="px-4 py-8 text-center sm:px-5">
          <Mail className="mx-auto size-5 text-muted-foreground" aria-hidden />
          <p className="mt-2 text-xs font-bold text-foreground">No invitations yet</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Use the invite form above. Every invitation expires after 7 days.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {invitations.map((invitation) => {
            const state = revoked[invitation.id] ? 'revoked' : invitation.state;
            const revocable = state === 'pending' || state === 'expired';
            const isConfirming = confirmId === invitation.id;
            const isBusy = busyId === invitation.id;

            return (
              <li key={invitation.id} className="px-4 py-4 sm:px-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-all text-xs font-bold text-foreground">{invitation.email}</p>
                      <Badge variant={badgeVariant(state)}>{invitationStateLabel(state)}</Badge>
                      <Badge variant="outline">{roleLabel(invitation.role)}</Badge>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Clock3 className="size-3" aria-hidden />
                      {expiryCopy(state, invitation.expiresAt, invitation.acceptedAt)}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Sent {dateOrFallback(invitation.createdAt)}
                      {invitation.invitedByName ? ` by ${invitation.invitedByName}` : ''}
                    </p>
                  </div>

                  {revocable && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {isConfirming ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11"
                            disabled={isBusy}
                            onClick={() => setConfirmId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            className="min-h-11"
                            loading={isBusy}
                            onClick={() => revoke(invitation)}
                          >
                            <X aria-hidden />
                            Confirm revoke
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11"
                          onClick={() => {
                            setError('');
                            setConfirmId(invitation.id);
                          }}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  )}
                </div>
                {isConfirming && (
                  <p className="mt-2 rounded-xl border border-destructive/25 bg-destructive/5 p-2.5 text-[11px] font-semibold text-destructive">
                    Revoke this invitation? The 7-day link stops working immediately. You can send a new invitation afterwards.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
