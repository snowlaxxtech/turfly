'use client';

import * as React from 'react';
import { FreeStreetMap } from '@/components/maps/FreeStreetMap';

export default function VenueMapPreview({
  lat,
  lng,
  label,
}: {
  lat: number;
  lng: number;
  label: string;
}) {
  const markers = React.useMemo(
    () => [
      {
        id: label,
        lat,
        lng,
        title: label,
      },
    ],
    [lat, lng, label]
  );

  return (
    <FreeStreetMap
      markers={markers}
      center={[lat, lng]}
      zoom={15}
      ariaLabel={`Map preview for ${label}`}
    />
  );
}
