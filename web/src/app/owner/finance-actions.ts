'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { isValidIsoDate } from '@/lib/cash/date';
import { parseRupeesToPaise } from '@/lib/cash/money';
import {
  isExpenseCategory,
  isExpensePaidVia,
} from '@/lib/finance/expense-options';

export interface FinanceActionResult {
  ok?: boolean;
  error?: string;
}

const uuid = z.string().uuid();
const shortText = z.string().trim().max(160);
const optionalUrl = z.string().trim().max(500);

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value : '';
}

async function writeAudit(entry: {
  actor: string;
  action: string;
  entity: string;
  entityId: string;
  venueId: string;
  metadata: Record<string, unknown>;
}): Promise<void> {
  if (!isServiceRoleConfigured()) return;
  try {
    const admin = supabaseAdminClient();
    await admin.from('audit_logs').insert({
      actor: entry.actor,
      action: entry.action,
      entity: entry.entity,
      entity_id: entry.entityId,
      venue_id: entry.venueId,
      metadata: entry.metadata,
    } as never);
  } catch {
    /* Audit is best-effort when the service role is absent. */
  }
}

async function canManageExpenses(
  supabase: Awaited<ReturnType<typeof supabaseServerActionClient>>,
  venueId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const [financeRes, roleRes] = await Promise.all([
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'view_finance' }),
    supabase.rpc('has_venue_role', { p_venue_id: venueId, p_roles: ['owner', 'manager'] }),
  ]);
  if (financeRes.error || roleRes.error) {
    return { ok: false, error: 'The server could not verify your venue permission. Refresh and retry.' };
  }
  if (financeRes.data !== true) {
    return { ok: false, error: 'Your role needs View finance to manage expenses.' };
  }
  if (roleRes.data !== true) {
    return { ok: false, error: 'Only an owner or manager can add or delete expenses.' };
  }
  return { ok: true };
}

function receiptUrlError(value: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return 'Receipt URL must start with http:// or https://.';
    }
    return null;
  } catch {
    return 'Enter a valid receipt URL or leave it empty.';
  }
}

export async function addExpenseAction(
  _prev: FinanceActionResult | null,
  formData: FormData
): Promise<FinanceActionResult> {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to record an expense.' };

  const parsed = z
    .object({
      venue_id: uuid,
      spent_on: z.string().refine(isValidIsoDate, 'Invalid expense date'),
      category: z.string().refine(isExpenseCategory, 'Choose a valid category'),
      amount_rupees: z.string().trim().min(1).max(24),
      paid_via: z.string().refine(isExpensePaidVia, 'Choose a valid payment method'),
      vendor_name: shortText.optional().default(''),
      reference_number: shortText.optional().default(''),
      receipt_url: optionalUrl.optional().default(''),
      description: z.string().trim().max(500).optional().default(''),
    })
    .safeParse({
      venue_id: readString(formData, 'venue_id'),
      spent_on: readString(formData, 'spent_on'),
      category: readString(formData, 'category'),
      amount_rupees: readString(formData, 'amount_rupees'),
      paid_via: readString(formData, 'paid_via'),
      vendor_name: readString(formData, 'vendor_name'),
      reference_number: readString(formData, 'reference_number'),
      receipt_url: readString(formData, 'receipt_url'),
      description: readString(formData, 'description'),
    });
  if (!parsed.success) {
    return { error: 'Choose a date, category and payment method, then enter a valid amount.' };
  }

  const data = parsed.data;
  const amountPaise = parseRupeesToPaise(data.amount_rupees);
  if (amountPaise === null || amountPaise <= 0) {
    return { error: 'Enter a positive rupee amount with up to 2 decimal places.' };
  }
  const urlError = receiptUrlError(data.receipt_url);
  if (urlError) return { error: urlError };

  const access = await canManageExpenses(supabase, data.venue_id);
  if (!access.ok) return { error: access.error };

  const { error } = await supabase.from('expenses').insert({
    venue_id: data.venue_id,
    spent_on: data.spent_on,
    category: data.category,
    description: data.description || null,
    amount_paise: amountPaise,
    paid_via: data.paid_via,
    vendor_name: data.vendor_name || null,
    reference_number: data.reference_number || null,
    receipt_url: data.receipt_url || null,
    created_by: auth.user.id,
    updated_by: auth.user.id,
  } as never);
  if (error) return { error: 'The expense could not be saved. Check the values and try again.' };

  revalidatePath(`/owner/venues/${data.venue_id}/expenses`);
  revalidatePath(`/owner/venues/${data.venue_id}/finance`);
  revalidatePath(`/owner/venues/${data.venue_id}/finance/ledger`);

  return { ok: true };
}

export async function deleteExpenseAction(
  _prev: FinanceActionResult | null,
  formData: FormData
): Promise<FinanceActionResult> {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to delete an expense.' };

  const parsed = z
    .object({ venue_id: uuid, expense_id: uuid })
    .safeParse({
      venue_id: readString(formData, 'venue_id'),
      expense_id: readString(formData, 'expense_id'),
    });
  if (!parsed.success) return { error: 'That expense reference is invalid. Refresh and retry.' };

  const { venue_id, expense_id } = parsed.data;
  const access = await canManageExpenses(supabase, venue_id);
  if (!access.ok) return { error: access.error };

  const existing = await supabase
    .from('expenses')
    .select('id, venue_id, amount_paise, category, spent_on')
    .eq('id', expense_id)
    .eq('venue_id', venue_id)
    .maybeSingle();
  if (existing.error) return { error: 'The expense could not be read. Refresh and retry.' };
  if (!existing.data) return { error: 'That expense was not found for this venue.' };

  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', expense_id)
    .eq('venue_id', venue_id);
  if (error) return { error: 'The expense could not be deleted. Refresh and retry.' };

  await writeAudit({
    actor: auth.user.id,
    action: 'expense.deleted',
    entity: 'expenses',
    entityId: expense_id,
    venueId: venue_id,
    metadata: {
      expense_id,
      venue_id,
      amount_paise: Number((existing.data as { amount_paise?: number }).amount_paise) || 0,
      category: (existing.data as { category?: string }).category || null,
      spent_on: (existing.data as { spent_on?: string }).spent_on || null,
    },
  });

  revalidatePath(`/owner/venues/${venue_id}/expenses`);
  revalidatePath(`/owner/venues/${venue_id}/finance`);
  revalidatePath(`/owner/venues/${venue_id}/finance/ledger`);

  return { ok: true };
}

export async function rejectUpiAction(
  _prev: FinanceActionResult | null,
  formData: FormData
): Promise<FinanceActionResult> {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to reject a payment.' };

  const parsed = z
    .object({
      venue_id: uuid,
      payment_id: uuid,
      reason: z.string().trim().max(280).optional().default(''),
    })
    .safeParse({
      venue_id: readString(formData, 'venue_id'),
      payment_id: readString(formData, 'payment_id'),
      reason: readString(formData, 'reason'),
    });
  if (!parsed.success) return { error: 'That payment reference is invalid. Refresh and retry.' };

  const data = parsed.data;
  const [collectRes, manageRes] = await Promise.all([
    supabase.rpc('has_venue_permission', { p_venue_id: data.venue_id, p_permission: 'mark_collected' }),
    supabase.rpc('has_venue_permission', { p_venue_id: data.venue_id, p_permission: 'manage_bookings' }),
  ]);
  if (collectRes.error || manageRes.error) {
    return { error: 'The server could not verify your venue permission. Refresh and retry.' };
  }
  if (collectRes.data !== true && manageRes.data !== true) {
    return { error: 'Your role needs Mark collected or Manage bookings to reject a payment.' };
  }

  const { error } = await supabase.rpc('reject_upi_payment_manually', {
    p_payment_id: data.payment_id,
    p_reason: data.reason || null,
  });
  if (error) {
    const text = error.message.toLowerCase();
    if (text.includes('payment_already_captured')) return { error: 'This payment is already captured.' };
    if (text.includes('payment_not_found')) return { error: 'That payment no longer exists.' };
    if (text.includes('not_upi_qr_payment')) return { error: 'This is not a manual UPI payment.' };
    if (text.includes('permission_denied')) return { error: 'Your role cannot reject this payment.' };
    return { error: 'The payment could not be rejected. Refresh and retry.' };
  }

  revalidatePath(`/owner/venues/${data.venue_id}/payments`);
  revalidatePath(`/owner/venues/${data.venue_id}/payments/upi-queue`);
  revalidatePath(`/owner/venues/${data.venue_id}/finance`);

  return { ok: true };
}
