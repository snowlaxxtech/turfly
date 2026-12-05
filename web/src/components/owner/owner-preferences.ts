export const TEXT_SIZES = ['sm', 'md', 'lg'] as const;
export type OwnerTextSize = (typeof TEXT_SIZES)[number];

export const TEXT_SIZE_STORAGE_KEY = 'turfly:owner-text-size';

export const TEXT_SIZE_LABELS: Record<OwnerTextSize, string> = {
  sm: 'Small',
  md: 'Default',
  lg: 'Large',
};

export const TEXT_SIZE_PX: Record<OwnerTextSize, string> = {
  sm: '14px',
  md: '16px',
  lg: '18px',
};

export function isOwnerTextSize(value: unknown): value is OwnerTextSize {
  return typeof value === 'string' && (TEXT_SIZES as readonly string[]).includes(value);
}

export function resolveStoredTextSize(raw: string | null | undefined): OwnerTextSize {
  return isOwnerTextSize(raw) ? raw : 'md';
}

export function textSizePx(size: OwnerTextSize): string {
  return TEXT_SIZE_PX[size];
}
