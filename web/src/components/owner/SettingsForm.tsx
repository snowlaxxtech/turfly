'use client';

import React, { useActionState, useState } from 'react';
import { updateVenueSettings } from '@/app/owner/venue-actions';
import { extractCoordinatesFromMapsUrl } from '@/lib/onboarding/steps';
import { resolveMapsHref } from '@/lib/maps';
import { Loader2, MapPin } from 'lucide-react';

const cls =
  'w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35';

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[10px] font-black uppercase text-muted-foreground block">{label}</span>
      {children}
      {hint ? <span className="block text-[10px] text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="p-5 rounded-2xl bg-card border border-border space-y-3">
      <h2 className="font-black font-display text-foreground text-sm">{title}</h2>
      {children}
    </section>
  );
}

export default function SettingsForm({ venueId, venue }: { venueId: string; venue: any }) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => updateVenueSettings(null, fd), null as any);
  const [lat, setLat] = useState(venue.lat != null ? String(venue.lat) : '');
  const [lng, setLng] = useState(venue.lng != null ? String(venue.lng) : '');
  const [googleMapsUrl, setGoogleMapsUrl] = useState(venue.google_maps_url || '');
  const [directionsUrl, setDirectionsUrl] = useState(venue.directions_url || '');
  const [googlePlaceId, setGooglePlaceId] = useState(venue.google_place_id || '');
  const [mapsLink, setMapsLink] = useState('');
  const [mapsNotice, setMapsNotice] = useState<string | null>(null);

  const latNumber = Number(lat);
  const lngNumber = Number(lng);
  const hasCoordinates =
    lat.trim() !== '' &&
    lng.trim() !== '' &&
    Number.isFinite(latNumber) &&
    Number.isFinite(lngNumber) &&
    latNumber >= -90 &&
    latNumber <= 90 &&
    lngNumber >= -180 &&
    lngNumber <= 180;
  const hasLocation = Boolean(directionsUrl || googleMapsUrl || googlePlaceId || hasCoordinates);
  const mapsHref = hasLocation
    ? resolveMapsHref({
        directions_url: directionsUrl,
        google_maps_url: googleMapsUrl,
        google_place_id: googlePlaceId,
        lat,
        lng,
        name: venue.name,
        address: venue.address,
        city: venue.city,
      })
    : null;

  const fillCoordinates = () => {
    const parsed = extractCoordinatesFromMapsUrl(mapsLink);
    if (!parsed) {
      setMapsNotice('No coordinates found in that link. Paste a full Google Maps link or enter them below.');
      return;
    }
    setLat(String(parsed.lat));
    setLng(String(parsed.lng));
    setMapsNotice(`Coordinates filled: ${parsed.lat}, ${parsed.lng}`);
  };

  const gstRatePercent = venue.gst_rate_bps != null ? String(Number(venue.gst_rate_bps) / 100) : '18';

  return (
    <form action={action as any} className="space-y-4">
      <input type="hidden" name="venue_id" value={venueId} />
      {state?.error && <p className="text-xs text-rose-600 font-semibold">{state.error}</p>}
      {state?.ok && <p className="text-xs text-emerald-600 font-bold">Settings saved</p>}

      <Section title="Venue details">
        <Field label="Name">
          <input type="text" name="name" defaultValue={venue.name || ''} maxLength={120} className={cls} />
        </Field>
        <Field label="Tagline">
          <input type="text" name="tagline" defaultValue={venue.tagline || ''} maxLength={200} className={cls} />
        </Field>
        <Field label="About">
          <textarea name="about" defaultValue={venue.about || ''} rows={4} maxLength={3000} className={cls} />
        </Field>
        <Field label="Cover image URL" hint="Upload through BookTurfly storage or use an approved image host.">
          <input type="text" name="cover_image" defaultValue={venue.cover_image || ''} className={cls} />
        </Field>
      </Section>

      <Section title="Location">
        <Field label="Street address">
          <input type="text" name="address" defaultValue={venue.address || ''} maxLength={200} className={cls} />
        </Field>
        <Field label="Landmark">
          <input type="text" name="landmark" defaultValue={venue.landmark || ''} maxLength={120} className={cls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Locality">
            <input type="text" name="locality" defaultValue={venue.locality || ''} maxLength={80} className={cls} />
          </Field>
          <Field label="City">
            <input type="text" name="city" defaultValue={venue.city || ''} maxLength={80} className={cls} />
          </Field>
          <Field label="State">
            <input type="text" name="state" defaultValue={venue.state || ''} maxLength={80} className={cls} />
          </Field>
          <Field label="PIN code">
            <input
              type="text"
              name="pincode"
              defaultValue={venue.pincode || ''}
              inputMode="numeric"
              maxLength={6}
              className={cls}
            />
          </Field>
        </div>
        <Field label="Google Place ID" hint="Optional. Used for accurate directions when available.">
          <input
            type="text"
            name="google_place_id"
            defaultValue={venue.google_place_id || ''}
            maxLength={200}
            className={cls}
            onChange={(event) => setGooglePlaceId(event.target.value)}
          />
        </Field>
        <Field label="Google Maps URL">
          <input
            type="text"
            name="google_maps_url"
            defaultValue={venue.google_maps_url || ''}
            className={cls}
            onChange={(event) => setGoogleMapsUrl(event.target.value)}
          />
        </Field>
        <Field label="Directions URL" hint="Optional. A direct link opened by the directions button.">
          <input
            type="text"
            name="directions_url"
            defaultValue={venue.directions_url || ''}
            className={cls}
            onChange={(event) => setDirectionsUrl(event.target.value)}
          />
        </Field>
        <Field label="Parking instructions">
          <textarea
            name="parking_instructions"
            defaultValue={venue.parking_instructions || ''}
            rows={3}
            maxLength={240}
            className={cls}
          />
        </Field>

        <div className="rounded-xl border border-dashed border-border p-3 space-y-2">
          <Field label="Use coordinates from a Google Maps link" hint="Paste a full maps link that includes coordinates.">
            <input
              type="text"
              value={mapsLink}
              onChange={(event) => setMapsLink(event.target.value)}
              placeholder="https://www.google.com/maps/..."
              className={cls}
            />
          </Field>
          <button
            type="button"
            onClick={fillCoordinates}
            className="min-h-[44px] px-4 rounded-xl border border-border bg-background text-xs font-bold text-foreground inline-flex items-center gap-2"
          >
            <MapPin className="w-3.5 h-3.5" /> Use coordinates
          </button>
          {mapsNotice ? <p className="text-[11px] text-muted-foreground">{mapsNotice}</p> : null}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Latitude">
            <input
              type="number"
              name="lat"
              value={lat}
              onChange={(event) => setLat(event.target.value)}
              step="any"
              min={-90}
              max={90}
              className={cls}
            />
          </Field>
          <Field label="Longitude">
            <input
              type="number"
              name="lng"
              value={lng}
              onChange={(event) => setLng(event.target.value)}
              step="any"
              min={-180}
              max={180}
              className={cls}
            />
          </Field>
        </div>

        {mapsHref ? (
          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 text-xs font-bold text-primary underline underline-offset-4"
          >
            <MapPin className="w-3.5 h-3.5" /> Open in Google Maps
          </a>
        ) : null}
      </Section>

      <Section title="Contact">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Public phone (+91)">
            <input type="tel" name="public_phone" defaultValue={venue.public_phone || ''} className={cls} />
          </Field>
          <Field label="Public email">
            <input type="email" name="public_email" defaultValue={venue.public_email || ''} className={cls} />
          </Field>
        </div>
      </Section>

      <Section title="Booking policies">
        <Field label="Rain policy">
          <textarea name="rain_policy" defaultValue={venue.rain_policy || ''} rows={3} maxLength={500} className={cls} />
        </Field>
        <Field label="WhatsApp greeting ({venue} placeholder)">
          <input
            type="text"
            name="whatsapp_greeting"
            defaultValue={venue.whatsapp_greeting || ''}
            maxLength={300}
            className={cls}
          />
        </Field>
      </Section>

      <Section title="Tax (GST)">
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          GST details are recorded for your accounting. BookTurfly does not file GST returns for you.
        </p>
        <Field label="GSTIN" hint="Optional. 15 characters, letters and numbers.">
          <input
            type="text"
            name="gstin"
            defaultValue={venue.gstin || ''}
            maxLength={15}
            className={`${cls} uppercase`}
            autoCapitalize="characters"
          />
        </Field>
        <label className="flex items-center gap-2 min-h-[44px]">
          <input
            type="checkbox"
            name="gst_enabled"
            defaultChecked={Boolean(venue.gst_enabled)}
            className="h-5 w-5 rounded border-border text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
          />
          <span className="text-xs font-semibold text-foreground">Record GST on this venue</span>
        </label>
        <Field label="GST rate (%)" hint="Default 18 percent.">
          <input
            type="number"
            name="gst_rate_percent"
            defaultValue={gstRatePercent}
            step="0.01"
            min={0}
            max={100}
            className={cls}
          />
        </Field>
      </Section>

      <button
        type="submit"
        disabled={pending}
        className="min-h-[44px] px-5 rounded-xl bg-primary text-white text-xs font-black inline-flex items-center gap-2 disabled:opacity-50"
      >
        {pending && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save settings
      </button>
    </form>
  );
}
