'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { addExpenseAction, deleteExpenseAction, type FinanceActionResult } from '@/app/owner/finance-actions';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_PAID_VIA,
  EXPENSE_PAID_VIA_LABELS,
} from '@/lib/finance/expense-options';

const RECEIPT_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif,application/pdf';
const MAX_RECEIPT_BYTES = 8 * 1024 * 1024;
const RECEIPT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'application/pdf',
]);

export function ExpenseManager({ venueId, today }: { venueId: string; today: string }) {
  const [state, action, pending] = useActionState<FinanceActionResult | null, FormData>(
    addExpenseAction,
    null
  );
  const uid = React.useId();
  const receiptInputRef = React.useRef<HTMLInputElement>(null);
  const [receiptUrl, setReceiptUrl] = React.useState('');
  const [receiptUploading, setReceiptUploading] = React.useState(false);
  const [receiptError, setReceiptError] = React.useState<string | null>(null);

  async function handleReceiptFile(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setReceiptError(null);

    if (!RECEIPT_TYPES.has(file.type)) {
      setReceiptError('Choose a PDF, JPEG, PNG, WebP or AVIF receipt.');
      input.value = '';
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      setReceiptError('Receipt must be 8 MB or smaller.');
      input.value = '';
      return;
    }

    setReceiptUploading(true);
    try {
      const body = new FormData();
      body.append('venue_id', venueId);
      body.append('kind', 'receipt');
      body.append('file', file);
      const response = await fetch('/api/owner/uploads', { method: 'POST', body });
      const payload = (await response.json().catch(() => null)) as { url?: unknown } | null;
      const url = payload?.url;
      if (!response.ok || typeof url !== 'string' || !url) {
        setReceiptError('Receipt upload failed. Try another file or paste a link.');
        return;
      }
      setReceiptUrl(url);
    } catch {
      setReceiptError('Receipt upload failed. Check your connection and retry.');
    } finally {
      setReceiptUploading(false);
      input.value = '';
    }
  }

  function clearReceipt() {
    setReceiptUrl('');
    setReceiptError(null);
    if (receiptInputRef.current) receiptInputRef.current.value = '';
  }

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <input type="hidden" name="venue_id" value={venueId} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <Label htmlFor={`expense-date-${uid}`}>Date</Label>
          <Input id={`expense-date-${uid}`} name="spent_on" type="date" defaultValue={today} required className="mt-1" />
        </div>
        <div>
          <Label htmlFor={`expense-category-${uid}`}>Category</Label>
          <Select name="category" defaultValue={EXPENSE_CATEGORIES[0]}>
            <SelectTrigger id={`expense-category-${uid}`} className="mt-1" aria-label="Expense category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPENSE_CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor={`expense-amount-${uid}`}>Amount (INR)</Label>
          <Input
            id={`expense-amount-${uid}`}
            name="amount_rupees"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            required
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor={`expense-paid-${uid}`}>Paid via</Label>
          <Select name="paid_via" defaultValue="cash">
            <SelectTrigger id={`expense-paid-${uid}`} className="mt-1" aria-label="Paid via">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPENSE_PAID_VIA.map((method) => (
                <SelectItem key={method} value={method}>
                  {EXPENSE_PAID_VIA_LABELS[method]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor={`expense-vendor-${uid}`}>Vendor (optional)</Label>
          <Input id={`expense-vendor-${uid}`} name="vendor_name" maxLength={160} placeholder="Vendor or shop" className="mt-1" />
        </div>
        <div>
          <Label htmlFor={`expense-reference-${uid}`}>Reference (optional)</Label>
          <Input id={`expense-reference-${uid}`} name="reference_number" maxLength={160} placeholder="Bill or UTR number" className="mt-1" />
        </div>
      </div>

      <div className="rounded-xl border border-dashed border-border bg-background/60 p-3">
        <Label htmlFor={`expense-receipt-file-${uid}`}>Receipt (optional)</Label>
        <Input
          id={`expense-receipt-file-${uid}`}
          ref={receiptInputRef}
          type="file"
          accept={RECEIPT_ACCEPT}
          onChange={handleReceiptFile}
          disabled={receiptUploading}
          aria-describedby={`expense-receipt-help-${uid}`}
          className="mt-1 cursor-pointer file:mr-3 file:h-9 file:cursor-pointer file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:text-xs file:font-bold file:text-foreground"
        />
        <p id={`expense-receipt-help-${uid}`} className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
          PDF, JPEG, PNG, WebP or AVIF up to 8 MB. The server verifies the file type.
        </p>
        {receiptUploading && (
          <p role="status" className="mt-1 text-[11px] font-semibold text-muted-foreground">
            Uploading receipt...
          </p>
        )}
        {receiptError && (
          <p role="alert" className="mt-1 text-[11px] font-semibold text-destructive">
            {receiptError}
          </p>
        )}
        {receiptUrl && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <a
              href={receiptUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-semibold text-primary underline underline-offset-2"
            >
              View receipt
            </a>
            <Button type="button" variant="ghost" size="sm" onClick={clearReceipt} aria-label="Remove receipt">
              <Trash2 /> Remove
            </Button>
          </div>
        )}
        <input type="hidden" name="receipt_url" value={receiptUrl} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`expense-receipt-${uid}`}>Receipt URL (optional)</Label>
          <Input
            id={`expense-receipt-${uid}`}
            type="url"
            maxLength={500}
            value={receiptUrl}
            onChange={(event) => setReceiptUrl(event.target.value)}
            placeholder="https://..."
            className="mt-1"
          />
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
            Upload a file above or paste a link.
          </p>
        </div>
        <div>
          <Label htmlFor={`expense-description-${uid}`}>Description (optional)</Label>
          <Textarea
            id={`expense-description-${uid}`}
            name="description"
            maxLength={500}
            placeholder="What was paid for"
            className="mt-1 min-h-[44px] text-xs"
          />
        </div>
      </div>

      {state?.error && (
        <p role="alert" className="text-[11px] font-semibold text-destructive">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary">
          <Check className="size-3.5" aria-hidden /> Expense recorded.
        </p>
      )}

      <Button type="submit" className="h-11 w-full sm:w-auto" loading={pending} disabled={receiptUploading}>
        Add expense
      </Button>
    </form>
  );
}

export function DeleteExpenseButton({
  venueId,
  expenseId,
}: {
  venueId: string;
  expenseId: string;
}) {
  const [state, action, pending] = useActionState<FinanceActionResult | null, FormData>(
    deleteExpenseAction,
    null
  );

  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="venue_id" value={venueId} />
      <input type="hidden" name="expense_id" value={expenseId} />
      <Button
        type="submit"
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground hover:text-destructive"
        loading={pending}
        aria-label="Delete expense"
        title="Delete expense"
      >
        <Trash2 />
      </Button>
      {state?.error && (
        <span role="alert" className="max-w-[180px] text-right text-[10px] font-semibold text-destructive">
          {state.error}
        </span>
      )}
    </form>
  );
}
