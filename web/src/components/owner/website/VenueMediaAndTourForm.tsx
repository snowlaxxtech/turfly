'use client';

import * as React from 'react';
import { useActionState } from 'react';
import {
  Camera,
  Check,
  Compass,
  ImagePlus,
  Loader2,
  MapPin,
  Star,
  Trash2,
} from 'lucide-react';
import { saveVenueMediaAndTour, type WebsiteActionState } from '@/app/owner/website-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ALLOWED_IMAGE_ACCEPT } from '@/lib/security/upload-client';
import { formatKb, uploadTurfImage } from '@/lib/storage/upload-turf-image';

interface VenueMediaAndTourFormProps {
  venueId: string;
  coverImage: string | null;
  galleryUrls: string[];
  panorama360Url: string | null;
  googleMapsEmbedUrl: string | null;
  googleMapsDirectionsUrl: string | null;
}

const MAX_GALLERY = 6;

export function VenueMediaAndTourForm({
  venueId,
  coverImage,
  galleryUrls,
  panorama360Url,
  googleMapsEmbedUrl,
  googleMapsDirectionsUrl,
}: VenueMediaAndTourFormProps) {
  const [state, action, pending] = useActionState(
    async (_: WebsiteActionState | null, formData: FormData) =>
      saveVenueMediaAndTour(null, formData),
    null,
  );

  const [cover, setCover] = React.useState(coverImage || '');
  const [gallery, setGallery] = React.useState<string[]>(galleryUrls);
  const [panoramaUrl, setPanoramaUrl] = React.useState(panorama360Url || '');
  const [mapEmbedUrl, setMapEmbedUrl] = React.useState(googleMapsEmbedUrl || '');
  const [directionsUrl, setDirectionsUrl] = React.useState(googleMapsDirectionsUrl || '');
  const [uploadingSlot, setUploadingSlot] = React.useState<string | null>(null);
  const [uploadNote, setUploadNote] = React.useState<string | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  async function handlePhotoUpload(
    files: FileList | null,
    kind: 'cover' | 'gallery' | 'panorama',
  ) {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploadNote(null);
    setUploadingSlot(kind);

    try {
      const list = Array.from(files);
      const maxToProcess = kind === 'gallery' ? Math.max(1, MAX_GALLERY - gallery.length) : 1;
      const selected = list.slice(0, maxToProcess);
      const addedUrls: string[] = [];
      let totalOrig = 0;
      let totalComp = 0;
      let storageLabel = 'R2 CDN';

      for (const file of selected) {
        const res = await uploadTurfImage(file, venueId, kind);
        addedUrls.push(res.publicUrl);
        totalOrig += res.originalBytes;
        totalComp += res.compressedBytes;
        storageLabel = res.storageMode === 'r2' ? 'Cloudflare R2' : 'BookTurfly Storage';
      }

      if (kind === 'cover' && addedUrls[0]) {
        setCover(addedUrls[0]);
        setGallery((prev) =>
          prev.includes(addedUrls[0]) ? prev : [addedUrls[0], ...prev].slice(0, MAX_GALLERY),
        );
      } else if (kind === 'gallery' && addedUrls.length > 0) {
        setGallery((prev) => {
          const merged = [...prev];
          for (const url of addedUrls) {
            if (!merged.includes(url)) merged.push(url);
          }
          return merged.slice(0, MAX_GALLERY);
        });
        if (!cover && addedUrls[0]) setCover(addedUrls[0]);
      } else if (kind === 'panorama' && addedUrls[0]) {
        setPanoramaUrl(addedUrls[0]);
      }

      setUploadNote(
        `Compressed ${formatKb(totalOrig)} -> ${formatKb(totalComp)} WebP and uploaded to ${storageLabel}. Click Save media to publish.`,
      );
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Upload failed. Check your connection and try again.',
      );
    } finally {
      setUploadingSlot(null);
    }
  }

  const removeGalleryUrl = (url: string) => {
    setGallery((prev) => {
      const next = prev.filter((item) => item !== url);
      if (cover === url) setCover(next[0] || '');
      return next;
    });
  };

  return (
    <form action={action} className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
            <Camera className="size-4 text-primary" aria-hidden />
            Photos, 360 Pitch Tour &amp; Google Maps
          </h2>
          <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">
            Auto WebP compression
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          Phone photos are resized and converted to ~120 KB WebP in your browser before uploading.
          Only CDN URLs are stored in your database, keeping your turf site fast on 4G.
        </p>
      </div>

      <input type="hidden" name="venue_id" value={venueId} />
      <input type="hidden" name="cover_image" value={cover} />
      <input type="hidden" name="gallery_urls_json" value={JSON.stringify(gallery)} />

      {/* Gallery Grid */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label>Turf photos ({gallery.length}/{MAX_GALLERY})</Label>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90">
              {uploadingSlot === 'gallery' ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <ImagePlus className="size-3.5" aria-hidden />
              )}
              {uploadingSlot === 'gallery' ? 'Compressing...' : 'Upload turf photos'}
              <input
                type="file"
                accept={ALLOWED_IMAGE_ACCEPT}
                multiple
                className="sr-only"
                disabled={Boolean(uploadingSlot) || gallery.length >= MAX_GALLERY}
                onChange={(e) => {
                  void handlePhotoUpload(e.target.files, 'gallery');
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {gallery.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {gallery.map((url, index) => {
              const isCover = cover === url || (!cover && index === 0);
              return (
                <div
                  key={url}
                  className="group relative overflow-hidden rounded-xl border border-border bg-muted/40"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`Turf photo ${index + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="flex items-center justify-between gap-1 bg-card/95 px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => setCover(url)}
                      className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-[10px] font-bold transition-colors ${
                        isCover
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Star className="size-3" aria-hidden />
                      {isCover ? 'Hero Cover' : 'Set cover'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeGalleryUrl(url)}
                      aria-label={`Remove photo ${index + 1}`}
                      className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-6 text-center">
            <p className="text-xs font-semibold text-foreground">No turf photos uploaded yet</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Upload 4 to 6 bright shots of your pitch, floodlights, dugouts, and parking.
            </p>
          </div>
        )}
      </div>

      {/* 360 Pitch Panorama */}
      <div className="space-y-2 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="panorama_360_url" className="flex items-center gap-1.5">
            <Compass className="size-3.5 text-primary" aria-hidden />
            360 Pitch View (WebP Panorama or Google Street View Embed)
          </Label>
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[11px] font-bold text-foreground hover:border-primary/50">
            {uploadingSlot === 'panorama' ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <Compass className="size-3.5 text-primary" aria-hidden />
            )}
            {uploadingSlot === 'panorama' ? 'Compressing 360...' : 'Upload 360 photo'}
            <input
              type="file"
              accept={ALLOWED_IMAGE_ACCEPT}
              className="sr-only"
              disabled={Boolean(uploadingSlot)}
              onChange={(e) => {
                void handlePhotoUpload(e.target.files, 'panorama');
                e.target.value = '';
              }}
            />
          </label>
        </div>
        <Input
          id="panorama_360_url"
          name="panorama_360_url"
          value={panoramaUrl}
          onChange={(e) => setPanoramaUrl(e.target.value)}
          placeholder="Upload a 360 panorama above, or paste a Google Street View embed URL / iframe"
          inputMode="url"
        />
        <p className="text-[10px] leading-4 text-muted-foreground">
          Only loads when a player taps the 360 View tab on your website, saving 4G data on initial load.
        </p>
      </div>

      {/* Google Maps Embed & Directions */}
      <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="google_maps_embed_url" className="flex items-center gap-1.5">
            <MapPin className="size-3.5 text-primary" aria-hidden />
            Google Maps Embed URL or iframe
          </Label>
          <Input
            id="google_maps_embed_url"
            name="google_maps_embed_url"
            value={mapEmbedUrl}
            onChange={(e) => setMapEmbedUrl(e.target.value)}
            placeholder="https://www.google.com/maps/embed?pb=... or paste iframe"
            className="mt-1.5"
          />
          <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
            Optional. If blank, BookTurfly builds a free map automatically from your turf coordinates or address.
          </p>
        </div>

        <div>
          <Label htmlFor="google_maps_directions_url" className="flex items-center gap-1.5">
            <MapPin className="size-3.5 text-primary" aria-hidden />
            Navigate to Turf (Google Maps Link)
          </Label>
          <Input
            id="google_maps_directions_url"
            name="google_maps_directions_url"
            value={directionsUrl}
            onChange={(e) => setDirectionsUrl(e.target.value)}
            placeholder="https://maps.app.goo.gl/... or https://maps.google.com/?q=..."
            inputMode="url"
            className="mt-1.5"
          />
          <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
            Used by the Navigate to Turf button and WhatsApp Match Invite links.
          </p>
        </div>
      </div>

      {uploadNote ? (
        <p className="flex items-start gap-1.5 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-[11px] font-semibold text-primary">
          <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {uploadNote}
        </p>
      ) : null}
      {uploadError ? (
        <p role="alert" className="text-[11px] font-semibold text-destructive">
          {uploadError}
        </p>
      ) : null}
      {state?.error ? (
        <p role="alert" className="text-[11px] font-semibold text-destructive">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p className="text-[11px] font-semibold text-primary">
          {state.detail || 'Saved media and tour settings.'}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button type="submit" disabled={pending || Boolean(uploadingSlot)} className="min-h-11">
          {pending ? 'Saving...' : 'Save media & 360 tour'}
        </Button>
      </div>
    </form>
  );
}
