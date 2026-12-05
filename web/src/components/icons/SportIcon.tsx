import type { SVGProps } from 'react';

export type SportIconName =
  | 'football'
  | 'cricket'
  | 'badminton'
  | 'tennis'
  | 'basketball'
  | 'volleyball'
  | 'pickleball'
  | 'multi-sport';

const paths: Record<SportIconName, React.ReactNode> = {
  football: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m12 7 3 2.2-1.1 3.5h-3.8L9 9.2 12 7Z" />
      <path d="m9 9.2-2.7-1M15 9.2l2.7-1M13.9 12.7l0 3.1M10.1 12.7l0 3.1M12 15.8l-2 2.2M12 15.8l2 2.2" />
    </>
  ),
  cricket: (
    <>
      <path d="m5 19 8.5-8.5" />
      <path d="m14.2 9.1 1.4-1.4c.8-.8 2-.8 2.8 0l.8.8c.8.8.8 2 0 2.8l-1.4 1.4" />
      <path d="m4 18 2 2" />
      <circle cx="18.5" cy="5.5" r="1.5" />
      <path d="m5.5 17.5 1-1" />
    </>
  ),
  badminton: (
    <>
      <ellipse cx="9.5" cy="9.5" rx="5.2" ry="6.3" transform="rotate(-38 9.5 9.5)" />
      <path d="m13.5 13.5 5 5M7.7 6.7l3.6 5.6M6.7 9.2l5.6 3.6" />
      <path d="m17.7 19.7 1-1" />
    </>
  ),
  tennis: (
    <>
      <circle cx="9.5" cy="9.5" r="6.2" />
      <path d="M5 5c2.6 1.3 4.4 3.2 5.6 6M14.9 5.6c-2.7 1.3-4.5 3.2-5.7 6.1M14.6 15.7l4.7 4.7M18.2 20.3l1-1" />
    </>
  ),
  basketball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M4.2 8.5c4.4.5 8.2 2.5 10.7 6.1M19.8 15.5c-4.4-.5-8.2-2.5-10.7-6.1M12 3v18M3 12h18" />
    </>
  ),
  volleyball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.4 6.8c2.8 1.2 5.5 3.3 7 6.8M12.7 21c-.8-3.6-.2-7.1 2.1-10M3.1 13.3c3.5-.8 7-.2 10 2" />
      <path d="M9.4 4.2c1.3 2.8 3.4 5.5 7 7M19.4 8.2c-2.7 2.2-4.4 5.5-4.4 9.5M6.1 18.4c2.7-2.3 4.3-5.6 4.3-9.5" />
    </>
  ),
  pickleball: (
    <>
      <path d="M8.4 3.6c2.2-1 5.2.2 6.7 2.7 1.5 2.6 1.2 5.6-.7 6.7l-2.3 1.3-4.6-6.6 1-4.1Z" />
      <path d="m11 13.6-3.3 4.9a1.7 1.7 0 0 1-2.8-1.9l3.3-4.9" />
      <circle cx="18.5" cy="17.5" r="1.5" />
    </>
  ),
  'multi-sport': (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v18M3 12h18" />
      <path d="m6 6 12 12M18 6 6 18" opacity=".55" />
    </>
  ),
};

export function SportIcon({
  name,
  label,
  className,
  ...props
}: SVGProps<SVGSVGElement> & { name: SportIconName; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...props}
    >
      {label ? <title>{label}</title> : null}
      {paths[name]}
    </svg>
  );
}
