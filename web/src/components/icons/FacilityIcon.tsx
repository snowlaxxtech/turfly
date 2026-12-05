import type { SVGProps } from 'react';

export type FacilityIconName =
  | 'parking'
  | 'showers'
  | 'floodlights'
  | 'changing'
  | 'drinking-water'
  | 'first-aid';

const labels: Record<FacilityIconName, string> = {
  parking: 'Parking',
  showers: 'Showers',
  floodlights: 'Floodlights',
  changing: 'Changing room',
  'drinking-water': 'Drinking water',
  'first-aid': 'First aid',
};

const paths: Record<FacilityIconName, React.ReactNode> = {
  parking: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M9.5 17V7h3.2a3 3 0 0 1 0 6H9.5" />
    </>
  ),
  showers: (
    <>
      <path d="M5 20V8a4 4 0 0 1 8 0v2" />
      <path d="M13 10h6M18 10v3M16 13v2M20 13v2M12 13v2" />
    </>
  ),
  floodlights: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M12 13v7M8 20h8M5 5 3 3M19 5l2-2M5 10H2M19 10h3" />
    </>
  ),
  changing: (
    <>
      <path d="m8 9-4 3v8h16v-8l-4-3" />
      <path d="M8 9V6a4 4 0 0 1 8 0v3M3 12h18M12 12v8" />
    </>
  ),
  'drinking-water': (
    <>
      <path d="M7 3h10l-1 17H8L7 3Z" />
      <path d="M7.4 8h9.2M10 13h4" />
    </>
  ),
  'first-aid': (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M9 5V3h6v2M12 9v6M9 12h6" />
    </>
  ),
};

export function FacilityIcon({
  name,
  label,
  className,
  ...props
}: SVGProps<SVGSVGElement> & { name: FacilityIconName; label?: string }) {
  const accessibleLabel = label ?? labels[name];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role="img"
      aria-label={accessibleLabel}
      {...props}
    >
      <title>{accessibleLabel}</title>
      {paths[name]}
    </svg>
  );
}
