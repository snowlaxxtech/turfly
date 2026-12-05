export const DESIGN_SYSTEM_VERSION = 'v2';
export const DESIGN_SYSTEM_ENV = 'NEXT_PUBLIC_DESIGN_SYSTEM';
export const DESIGN_PREVIEW_ENV = 'NEXT_PUBLIC_DESIGN_SYSTEM_PREVIEW';

export function isDesignSystemEnabled(): boolean {
  return process.env[DESIGN_SYSTEM_ENV] === DESIGN_SYSTEM_VERSION;
}

export function isDesignPreviewEnabled(): boolean {
  if (process.env.NODE_ENV !== 'production') return true;
  return isDesignSystemEnabled() || process.env[DESIGN_PREVIEW_ENV] === 'true';
}
