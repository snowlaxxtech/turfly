'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Compass,
  Copy,
  Eye,
  Loader2,
  LocateFixed,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import { FreeStreetMap } from '@/components/maps/FreeStreetMap';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/input';
import { isSlugValid } from '@/lib/slug';
import { safeRedirectPath } from '@/lib/url-safety';
import { extractCoordinatesFromMapsUrl, toTenDigitPhone } from '@/lib/onboarding/steps';
import { BUSINESS_TYPES, VENUE_CATEGORIES } from './constants';
import { Checkbox, FieldLabel, FormSection, Select } from './field-kit';
import type { OnboardingData, OnboardingPhoneStatus, OnboardingSlugState } from './types';

export interface IdentityLocationStepProps {
  data: OnboardingData;
  update: (group: string, patch: Record<string, any>) => void;
  updateSlug: (value: string) => void;
  phone: OnboardingPhoneStatus;
  onPhoneVerified?: (phone: string) => void;
  email: string;
  emailVerified?: boolean;
  venueId: string | null;
  slugState: OnboardingSlugState;
  reservedSlug: string;
  ownedSlug: string;
  reserve: () => Promise<void>;
  reserving: boolean;
  domain: string;
  previewUrl: string;
  copyPreview: () => Promise<void>;
  copied: boolean;
  retryCheck: () => void;
}

export function IdentityLocationStep({
  data,
  update,
  updateSlug,
  phone,
  onPhoneVerified,
  email,
  emailVerified,
  venueId,
  slugState,
  reservedSlug,
  ownedSlug,
  reserve,
  reserving,
  domain,
  previewUrl,
  copyPreview,
  copied,
  retryCheck,
}: IdentityLocationStepProps) {
  const [showOptionalBusiness, setShowOptionalBusiness] = React.useState(false);
  const [showOptionalVenue, setShowOptionalVenue] = React.useState(false);
  const [showOptionalLocation, setShowOptionalLocation] = React.useState(false);
  const [showPinPicker, setShowPinPicker] = React.useState(false);
  const [gpsStatus, setGpsStatus] = React.useState<string>('');
  const parsedCoordinates = extractCoordinatesFromMapsUrl(data.venue.google_maps_url);
  const numericLat = Number(data.venue.lat);
  const numericLng = Number(data.venue.lng);
  const hasVenueCoords =
    Number.isFinite(numericLat) &&
    Number.isFinite(numericLng) &&
    numericLat >= -90 &&
    numericLat <= 90 &&
    numericLng >= -180 &&
    numericLng <= 180 &&
    !(numericLat === 0 && numericLng === 0);

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS is unavailable on this browser. Click on the free map to drop your pin.');
      setShowPinPicker(true);
      return;
    }
    setGpsStatus('Locating turf gate...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        update('venue', { lat, lng, map_confirmed: true });
        setShowPinPicker(true);
        setGpsStatus(`Pinned GPS: ${lat}, ${lng}`);
      },
      () => {
        setGpsStatus('Location permission denied. Tap anywhere on the OpenFreeMap below to drop your pin.');
        setShowPinPicker(true);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };
  const slug = typeof data.slug === 'string' ? data.slug : '';
  const slugValid = isSlugValid(slug);
  const isReserved = Boolean(reservedSlug) && reservedSlug === slug;
  const isOwnedSlug = Boolean(ownedSlug) && ownedSlug === slug;
  const reserveDisabled =
    reserving || !slugValid || slugState.checking || (slugState.available === false && !isOwnedSlug) || isReserved;
  const reserveReason = !slugValid
    ? 'Enter a valid address first.'
    : reserving
      ? 'Creating the draft venue and reserving the address...'
      : slugState.checking
        ? 'Checking availability...'
        : isReserved || isOwnedSlug
          ? 'This address is already reserved for your venue.'
          : slugState.available === false
            ? 'Choose an available address first.'
            : 'Reserve this address to continue.';

  return (
    <div className="space-y-4">
      <FormSection
        id="identity-business"
        eyebrow="Step 1A · Required basics"
        title="Your name & business"
        description="Just two quick fields to set up your owner profile. Optional legal/extra details can be skipped for now."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="owner_name" required>
              Your full name
            </FieldLabel>
            <Input
              id="owner_name"
              value={data.business.owner_name || ''}
              onChange={(event) => update('business', { owner_name: event.target.value })}
              placeholder="Ravi Shankar"
              autoComplete="name"
            />
          </div>
          <div>
            <FieldLabel htmlFor="business_name" required>
              Business or turf brand name
            </FieldLabel>
            <Input
              id="business_name"
              value={data.business.business_name || ''}
              onChange={(event) => update('business', { business_name: event.target.value })}
              placeholder="Green Arena Group"
              autoComplete="organization"
            />
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="owner_contact_phone" hint="10-digit WhatsApp / contact number">
              Mobile number
            </FieldLabel>
            <Input
              id="owner_contact_phone"
              type="tel"
              inputMode="numeric"
              maxLength={14}
              value={data.venue.public_phone || phone.phone || ''}
              onChange={(event) => {
                const cleaned = toTenDigitPhone(event.target.value);
                update('venue', { public_phone: cleaned || event.target.value });
                onPhoneVerified?.(cleaned || event.target.value);
              }}
              placeholder="9876543210"
              autoComplete="tel"
            />
          </div>
          <div>
            <FieldLabel hint={emailVerified === false ? 'Required before submission' : 'From your login'}>
              Login email
            </FieldLabel>
            <div className="flex h-11 items-center justify-between gap-2 rounded-xl border border-input bg-muted px-3 text-sm">
              <span className="min-w-0 truncate">{email || 'No email on this account'}</span>
              <Badge variant={emailVerified === false ? 'warn' : 'default'}>
                {emailVerified === false ? 'verify' : 'on file'}
              </Badge>
            </div>
            {emailVerified === false ? (
              <Link
                href="/owner/verify-email"
                id="verify-email"
                className="mt-1 inline-flex min-h-11 items-center text-[10px] font-bold text-primary hover:underline"
              >
                Verify email now
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-border/80 bg-background/60 p-3">
          <button
            type="button"
            onClick={() => setShowOptionalBusiness((v) => !v)}
            aria-expanded={showOptionalBusiness}
            className="flex min-h-10 w-full items-center justify-between gap-2 text-left text-xs font-bold text-foreground"
          >
            <span>Optional business details (Skip for now - add later)</span>
            <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${showOptionalBusiness ? 'rotate-180' : ''}`} />
          </button>
          {showOptionalBusiness ? (
            <div className="mt-3 grid gap-3 border-t border-border pt-3 sm:grid-cols-3">
              <div>
                <FieldLabel htmlFor="business_legal_name">Legal business name</FieldLabel>
                <Input
                  id="business_legal_name"
                  value={data.business.legal_name || ''}
                  onChange={(event) => update('business', { legal_name: event.target.value })}
                  placeholder="Green Arena Sports LLP"
                />
              </div>
              <div>
                <FieldLabel htmlFor="business_type">Business type</FieldLabel>
                <Select
                  id="business_type"
                  value={data.business.business_type || 'proprietorship'}
                  onChange={(event) => update('business', { business_type: event.target.value })}
                >
                  {BUSINESS_TYPES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="business_contact_phone" hint="10 digits">
                  Business phone
                </FieldLabel>
                <Input
                  id="business_contact_phone"
                  value={data.business.contact_phone || ''}
                  onChange={(event) => update('business', { contact_phone: toTenDigitPhone(event.target.value) })}
                  placeholder="98765 43210"
                  inputMode="tel"
                  autoComplete="tel-national"
                />
              </div>
            </div>
          ) : null}
        </div>
      </FormSection>

      <FormSection
        id="identity-venue"
        eyebrow="Step 1B · Your turf"
        title="Venue name & category"
        description="The public name players see when booking. You can add description and extra contact details later."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="venue_name" required>
              Public venue name
            </FieldLabel>
            <Input
              id="venue_name"
              value={data.venue.venue_name || ''}
              onChange={(event) => update('venue', { venue_name: event.target.value })}
              placeholder="Green Arena Vasai"
            />
          </div>
          <div>
            <FieldLabel htmlFor="venue_category" required>
              Venue category
            </FieldLabel>
            <Select
              id="venue_category"
              value={data.venue.category || 'multiple'}
              onChange={(event) => update('venue', { category: event.target.value })}
            >
              {VENUE_CATEGORIES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-border/80 bg-background/60 p-3">
          <button
            type="button"
            onClick={() => setShowOptionalVenue((v) => !v)}
            aria-expanded={showOptionalVenue}
            className="flex min-h-10 w-full items-center justify-between gap-2 text-left text-xs font-bold text-foreground"
          >
            <span>Optional venue description &amp; contact (Skip for now - add later)</span>
            <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${showOptionalVenue ? 'rotate-180' : ''}`} />
          </button>
          {showOptionalVenue ? (
            <div className="mt-3 space-y-3 border-t border-border pt-3">
              <div>
                <FieldLabel htmlFor="venue_description" hint="Up to 800 characters">
                  Short description
                </FieldLabel>
                <Textarea
                  id="venue_description"
                  value={data.venue.description || ''}
                  onChange={(event) => update('venue', { description: event.target.value })}
                  placeholder="Floodlit 5-a-side turf with parking, changing rooms and match balls."
                  maxLength={800}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="venue_established_year">Established year</FieldLabel>
                  <Input
                    id="venue_established_year"
                    type="number"
                    min={1900}
                    max={new Date().getFullYear()}
                    value={data.venue.established_year ?? ''}
                    onChange={(event) =>
                      update('venue', { established_year: event.target.value ? Number(event.target.value) : undefined })
                    }
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="venue_landmark">Landmark or directions note</FieldLabel>
                  <Input
                    id="venue_landmark"
                    value={data.venue.landmark || ''}
                    onChange={(event) => update('venue', { landmark: event.target.value })}
                    placeholder="Near Phoenix Marketcity"
                  />
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </FormSection>

      <FormSection
        id="identity-location"
        eyebrow="Step 1C · Where players go"
        title="Location & map link"
        description="Fill your address and paste your Google Maps link so players reach the right gate."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FieldLabel htmlFor="venue_address_line" required>
              Street address
            </FieldLabel>
            <Input
              id="venue_address_line"
              value={data.venue.address_line || ''}
              onChange={(event) => update('venue', { address_line: event.target.value })}
              placeholder="Plot 42, Bypass Road"
              autoComplete="street-address"
            />
          </div>
          <div>
            <FieldLabel htmlFor="venue_locality" required>
              Locality or area
            </FieldLabel>
            <Input
              id="venue_locality"
              value={data.venue.locality || ''}
              onChange={(event) => update('venue', { locality: event.target.value })}
              placeholder="Vasai West"
            />
          </div>
          <div>
            <FieldLabel htmlFor="venue_city" required>
              City
            </FieldLabel>
            <Input
              id="venue_city"
              value={data.venue.city || ''}
              onChange={(event) => update('venue', { city: event.target.value })}
              placeholder="Mumbai"
              autoComplete="address-level2"
            />
          </div>
          <div>
            <FieldLabel htmlFor="venue_state" required>
              State
            </FieldLabel>
            <Input
              id="venue_state"
              value={data.venue.state || ''}
              onChange={(event) => update('venue', { state: event.target.value })}
              placeholder="Maharashtra"
              autoComplete="address-level1"
            />
          </div>
          <div>
            <FieldLabel htmlFor="venue_pincode" required hint="Exact 6 digits">
              PIN code
            </FieldLabel>
            <Input
              id="venue_pincode"
              value={data.venue.pincode || ''}
              onChange={(event) => update('venue', { pincode: event.target.value.replace(/\D/g, '').slice(0, 6) })}
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="401202"
              inputMode="numeric"
              autoComplete="postal-code"
            />
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-border bg-background p-4">
          <div className="flex items-center gap-2">
            <MapPin className="size-4 text-primary" aria-hidden />
            <p className="font-display text-sm font-bold text-foreground">Google Maps link</p>
          </div>
          <div className="mt-3">
            <FieldLabel htmlFor="venue_google_maps_url" hint="Paste share link from Google Maps">
              Google Maps link
            </FieldLabel>
            <Input
              id="venue_google_maps_url"
              value={data.venue.google_maps_url || ''}
              onChange={(event) => {
                const rawUrl = event.target.value;
                const coords = extractCoordinatesFromMapsUrl(rawUrl);
                const pinMatch = rawUrl.match(/\b([1-9][0-9]{5})\b/);
                const patch: Record<string, any> = {
                  google_maps_url: rawUrl,
                  map_confirmed: false,
                };
                if (coords) {
                  patch.lat = coords.lat;
                  patch.lng = coords.lng;
                }
                if (pinMatch && !data.venue.pincode) {
                  patch.pincode = pinMatch[1];
                }
                update('venue', patch);
              }}
              placeholder="https://maps.app.goo.gl/..."
              inputMode="url"
            />
          </div>
          {parsedCoordinates ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11"
                onClick={() =>
                  update('venue', {
                    lat: parsedCoordinates.lat,
                    lng: parsedCoordinates.lng,
                    map_confirmed: false,
                  })
                }
              >
                Use coordinates from link
              </Button>
              <span className="text-[11px] font-semibold text-muted-foreground">
                Found {parsedCoordinates.lat}, {parsedCoordinates.lng}
              </span>
            </div>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Checkbox
              id="venue_map_confirmed"
              checked={Boolean(data.venue.map_confirmed)}
              onChange={(checked) => update('venue', { map_confirmed: checked })}
            >
              I confirm this map link points to my venue entrance.
            </Checkbox>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 gap-1.5"
                onClick={handleUseCurrentGps}
              >
                <LocateFixed className="size-3.5 text-primary" aria-hidden />
                Use my GPS
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 gap-1.5"
                onClick={() => setShowPinPicker((v) => !v)}
              >
                <Compass className="size-3.5 text-primary" aria-hidden />
                {showPinPicker || hasVenueCoords ? 'Hide pin map' : 'Pin on OpenFreeMap'}
              </Button>
            </div>
          </div>

          {gpsStatus ? (
            <p className="mt-2 text-[11px] font-medium text-muted-foreground">{gpsStatus}</p>
          ) : null}

          {showPinPicker || hasVenueCoords ? (
            <div className="mt-3 overflow-hidden rounded-xl border border-border bg-muted/40">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 text-[11px]">
                <span className="font-semibold text-foreground">
                  {hasVenueCoords
                    ? `Gate pin: ${numericLat.toFixed(5)}, ${numericLng.toFixed(5)} (drag or click to adjust)`
                    : 'Tap anywhere on OpenFreeMap to drop your venue gate pin'}
                </span>
                <span className="font-medium text-muted-foreground">OpenFreeMap · ₹0</span>
              </div>
              <div className="h-60 w-full">
                <FreeStreetMap
                  markers={
                    hasVenueCoords
                      ? [
                          {
                            id: 'venue-pin',
                            lat: numericLat,
                            lng: numericLng,
                            title: data.venue.name || 'Your turf gate',
                          },
                        ]
                      : []
                  }
                  center={hasVenueCoords ? [numericLat, numericLng] : [19.076, 72.8777]}
                  zoom={hasVenueCoords ? 16 : 11}
                  interactivePin
                  onPinMove={({ lat, lng }) => {
                    update('venue', { lat, lng, map_confirmed: true });
                    setGpsStatus(`Updated gate pin: ${lat}, ${lng}`);
                  }}
                  ariaLabel="Interactive OpenFreeMap gate pin selector"
                />
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-4 rounded-xl border border-border/80 bg-background/60 p-3">
          <button
            type="button"
            onClick={() => setShowOptionalLocation((v) => !v)}
            aria-expanded={showOptionalLocation}
            className="flex min-h-10 w-full items-center justify-between gap-2 text-left text-xs font-bold text-foreground"
          >
            <span>Optional landmark, coordinates &amp; Google Business Profile (Skip for now)</span>
            <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${showOptionalLocation ? 'rotate-180' : ''}`} />
          </button>
          {showOptionalLocation ? (
            <div className="mt-3 space-y-3 border-t border-border pt-3">
              <div>
                <FieldLabel htmlFor="venue_landmark">Landmark or directions note</FieldLabel>
                <Input
                  id="venue_landmark"
                  value={data.venue.landmark || ''}
                  onChange={(event) => update('venue', { landmark: event.target.value })}
                  placeholder="Near Phoenix Marketcity"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="venue_lat" hint="Decimal degrees">
                    Latitude
                  </FieldLabel>
                  <Input
                    id="venue_lat"
                    value={data.venue.lat ?? ''}
                    onChange={(event) => update('venue', { lat: event.target.value, map_confirmed: false })}
                    placeholder="19.2183"
                    inputMode="decimal"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="venue_lng" hint="Decimal degrees">
                    Longitude
                  </FieldLabel>
                  <Input
                    id="venue_lng"
                    value={data.venue.lng ?? ''}
                    onChange={(event) => update('venue', { lng: event.target.value, map_confirmed: false })}
                    placeholder="72.9781"
                    inputMode="decimal"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="venue_google_business_status">Google Business Profile</FieldLabel>
                  <Select
                    id="venue_google_business_status"
                    value={data.venue.google_business_status || 'not_sure'}
                    onChange={(event) => update('venue', { google_business_status: event.target.value })}
                  >
                    <option value="yes_verified">Yes, verified</option>
                    <option value="yes_unverified">Yes, not verified</option>
                    <option value="no">No</option>
                    <option value="not_sure">Not sure</option>
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="venue_google_business_url" hint="https://">
                    Google Business Profile URL
                  </FieldLabel>
                  <Input
                    id="venue_google_business_url"
                    value={data.venue.google_business_url || ''}
                    onChange={(event) => update('venue', { google_business_url: event.target.value })}
                    placeholder="https://g.page/..."
                    inputMode="url"
                  />
                </div>
              </div>
              <div>
                <FieldLabel htmlFor="venue_google_review_url" hint="Optional">
                  Google review link
                </FieldLabel>
                <Input
                  id="venue_google_review_url"
                  value={data.venue.google_review_url || ''}
                  onChange={(event) => update('venue', { google_review_url: event.target.value })}
                  placeholder="https://g.page/r/.../review"
                  inputMode="url"
                />
                {venueId ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    <Link href={`/owner/venues/${venueId}/review-requests`} className="font-bold text-primary underline">
                      Open review request settings
                    </Link>
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </FormSection>

      <FormSection
        id="identity-slug"
        eyebrow="Your booking address"
        title="Choose the website address"
        description="This becomes your shareable BookTurfly page. Availability is checked before you reserve it."
      >
        <FieldLabel htmlFor="venue_slug" required>
          Your website address
        </FieldLabel>
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2 rounded-xl border-2 border-primary/30 bg-background px-3 py-2 focus-within:border-primary">
          <span className="text-xs font-bold text-muted-foreground">https://</span>
          <input
            id="venue_slug"
            value={slug}
            onChange={(event) => updateSlug(event.target.value)}
            placeholder="green-arena"
            aria-label="Subdomain"
            aria-describedby="slug-status"
            aria-invalid={slugState.available === false || undefined}
            className="h-11 min-w-0 flex-1 rounded-lg border-0 bg-transparent font-display text-lg font-bold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/50 focus-visible:ring-0"
          />
          <span className="max-w-full break-all text-sm font-bold text-foreground">.{domain}</span>
        </div>
        <div id="slug-status" aria-live="polite" className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          {slugState.checking ? (
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Loader2 className="size-3 animate-spin" aria-hidden /> Checking availability...
            </span>
          ) : slugState.error ? (
            <span className="inline-flex flex-wrap items-center gap-1 font-bold text-destructive">
              <AlertCircle className="size-3.5" aria-hidden /> {slugState.error}
              <button type="button" onClick={retryCheck} className="underline">
                Retry
              </button>
            </span>
          ) : isReserved || isOwnedSlug ? (
            <span className="inline-flex items-center gap-1 font-bold text-primary">
              <ShieldCheck className="size-3.5" aria-hidden /> Reserved for this venue
            </span>
          ) : slugState.available === true ? (
            <span className="inline-flex items-center gap-1 font-bold text-primary">
              <CheckCircle2 className="size-3.5" aria-hidden /> Available
            </span>
          ) : slugState.available === false ? (
            <span className="inline-flex items-center gap-1 font-bold text-destructive">
              <X className="size-3.5" aria-hidden /> Taken or reserved
            </span>
          ) : (
            <span className="text-muted-foreground">Use lowercase letters, numbers and single hyphens.</span>
          )}
        </div>
        <p className="mt-2 break-all text-[10px] text-muted-foreground">{previewUrl}</p>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            className="h-11"
            onClick={reserve}
            loading={reserving}
            disabled={reserveDisabled}
            title={reserveReason}
            aria-describedby="reserve-reason"
          >
            {reserving ? 'Reserving...' : isReserved ? 'Address reserved' : isOwnedSlug ? 'Re-reserve this address' : 'Reserve this address'}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={copyPreview}
            disabled={!slugValid}
            title={!slugValid ? 'Enter a valid website address first.' : 'Copy the full website URL'}
          >
            <Copy aria-hidden /> {copied ? 'Copied' : 'Copy link'}
          </Button>
          {slugValid ? (
            <ButtonLink
              href={safeRedirectPath(`/t/${slug}`)}
              target="_blank"
              rel="noopener noreferrer"
              variant="outline"
              className="h-11"
            >
              <Eye aria-hidden /> Preview
            </ButtonLink>
          ) : null}
        </div>
        <p id="reserve-reason" className="mt-2 text-[10px] font-semibold text-muted-foreground">
          {reserveReason}
        </p>

        {slugState.available === false && !isReserved && !isOwnedSlug ? (
          <div className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
              That website address is already in use. Try one of these:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(slugState.suggestions || []).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => updateSlug(suggestion)}
                  className="min-h-11 rounded-lg border border-border bg-card px-3 py-2 text-[11px] font-bold hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {suggestion}.{domain}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <ul className="mt-3 space-y-1 text-[11px] leading-relaxed text-muted-foreground">
          <li>Keep it short and memorable. It appears on WhatsApp, Instagram and your QR kit.</li>
          <li>Reserved system names such as admin, api, www and auth cannot be used.</li>
          <li>
            The address is reserved for 24 hours while you finish setup. Published links cannot be silently changed; contact
            support to request a change.
          </li>
        </ul>
      </FormSection>
    </div>
  );
}

