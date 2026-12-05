export const EXPENSE_CATEGORIES = [
  'Maintenance',
  'Electricity & Utilities',
  'Staff Wages',
  'Ground Repairs',
  'Equipment',
  'Rent',
  'Water',
  'Marketing',
  'Refreshments',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_PAID_VIA = ['cash', 'upi', 'bank_transfer', 'card', 'other'] as const;

export type ExpensePaidVia = (typeof EXPENSE_PAID_VIA)[number];

export const EXPENSE_PAID_VIA_LABELS: Record<ExpensePaidVia, string> = {
  cash: 'Cash',
  upi: 'UPI',
  bank_transfer: 'Bank transfer',
  card: 'Card',
  other: 'Other',
};

export function isExpenseCategory(value: unknown): value is ExpenseCategory {
  return typeof value === 'string' && (EXPENSE_CATEGORIES as readonly string[]).includes(value);
}

export function isExpensePaidVia(value: unknown): value is ExpensePaidVia {
  return typeof value === 'string' && (EXPENSE_PAID_VIA as readonly string[]).includes(value);
}
