'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Camera,
  Check,
  Compass,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  MapPin,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { SportMultiSelector } from '@/components/owner/SportMultiSelector';
import { ALLOWED_IMAGE_ACCEPT } from '@/lib/security/upload-client';
import { formatKb, uploadTurfImage } from '@/lib/storage/upload-turf-image';
import { createPrebuiltTurfAction, type PrebuiltVenueActionState } from './actions';

const MAX_GALLERY = 6;

function makeDraftUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-000000000001';
}

export default function PrebuiltTurfPage() {
  const [state, action, pending] = React.useActionState<PrebuiltVenueActionState | null, FormData>(
    createPrebuiltTurfAction,
    null
  );
  const [copied, setCopied] = React.useState(false);
  const [draftVenueId, setDraftVenueId] = React.useState<string>('');
  const [sports, setSports] = React.useState<string[]>(['box-cricket']);
  const [coverImage, setCoverImage] = React.useState('');
  const [galleryUrls, setGalleryUrls] = React.useState<string[]>([]);
  const [urlInput, setUrlInput] = React.useState('');
  const [panoramaUrl, setPanoramaUrl] = React.useState('');
  const [uploadingSlot, setUploadingSlot] = React.useState<'gallery' | 'panorama' | null>(null);
  const [uploadNote, setUploadNote] = React.useState<string | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setDraftVenueId(makeDraftUuid());
  }, []);

  React.useEffect(() => {
    if (state?.ok) {
      setDraftVenueId(makeDraftUuid());
    }
  }, [state?.ok]);

  async function copyUrl() {
    if (!state?.claimUrl) return;
    try {
      await navigator.clipboard.writeText(state.claimUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  async function handlePhotoUpload(files: FileList | null, kind: 'gallery' | 'panorama') {
    if (!files || files.length === 0 || !draftVenueId) return;
    setUploadError(null);
    setUploadNote(null);
    setUploadingSlot(kind);

    try {
      const list = Array.from(files);
      const maxToProcess = kind === 'gallery' ? Math.max(1, MAX_GALLERY - galleryUrls.length) : 1;
      const selected = list.slice(0, maxToProcess);
      const addedUrls: string[] = [];
      let totalOrig = 0;
      let totalComp = 0;
      let storageLabel = 'Cloudflare R2';

      for (const file of selected) {
        const res = await uploadTurfImage(file, draftVenueId, kind);
        addedUrls.push(res.publicUrl);
        totalOrig += res.originalBytes;
        totalComp += res.compressedBytes;
        storageLabel = res.storageMode === 'r2' ? 'Cloudflare R2' : 'BookTurfly Storage';
      }

      if (kind === 'gallery' && addedUrls.length > 0) {
        setGalleryUrls((prev) => {
          const merged = [...prev];
          for (const url of addedUrls) {
            if (!merged.includes(url)) merged.push(url);
          }
          return merged.slice(0, MAX_GALLERY);
        });
        if (!coverImage && addedUrls[0]) setCoverImage(addedUrls[0]);
      } else if (kind === 'panorama' && addedUrls[0]) {
        setPanoramaUrl(addedUrls[0]);
      }

      setUploadNote(
        `Compressed ${formatKb(totalOrig)} -> ${formatKb(totalComp)} WebP on ${storageLabel}.`
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Photo upload failed. Try again.');
    } finally {
      setUploadingSlot(null);
    }
  }

  const addPhotoUrl = () => {
    const cleaned = urlInput.trim();
    if (!/^https:\/\//i.test(cleaned)) {
      setUploadError('Enter a valid https:// image URL.');
      return;
    }
    setUploadError(null);
    setGalleryUrls((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned].slice(0, MAX_GALLERY)));
    if (!coverImage) setCoverImage(cleaned);
    setUrlInput('');
  };

  const removePhoto = (url: string) => {
    setGalleryUrls((prev) => {
      const next = prev.filter((item) => item !== url);
      if (coverImage === url) setCoverImage(next[0] || '');
      return next;
    });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link
            href="/platform-admin/venues"
            className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back to Venues
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground">
            Create Pre-Built Turf &amp; Claim Link
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Spin up a live unclaimed turf website with courts, hours, photos, 360° pitch view, and pricing, then send the owner a 1-click claim URL.
          </p>
        </div>
      </div>

      {state?.ok && state.claimUrl ? (
        <div className="space-y-3 rounded-2xl border border-primary/35 bg-primary/[0.06] p-5">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <Sparkles className="size-4" aria-hidden /> Pre-Built Turf Live &amp; Ready to Claim
          </p>
          <p className="text-xs text-muted-foreground">
            Send this 7-day single-use ownership transfer link to the turf owner{state.emailSent ? ' (invitation email sent)' : ''}:
          </p>
          <code className="block break-all rounded-xl border border-border bg-card px-3 py-2.5 font-mono text-xs text-foreground">
            {state.claimUrl}
          </code>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copyUrl}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? 'Copied Claim Link' : 'Copy Claim Link'}
            </button>
            {state.slug ? (
              <a
                href={`/t/${state.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-xs font-bold text-foreground"
              >
                <ExternalLink className="size-3.5" /> Preview Turf Site
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <form action={action} className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <input type="hidden" name="venue_id" value={draftVenueId} />
        <input type="hidden" name="sports_json" value={JSON.stringify(sports)} />
        <input type="hidden" name="sport" value={sports[0] || 'box-cricket'} />
        <input type="hidden" name="cover_image" value={coverImage} />
        <input type="hidden" name="gallery_urls_json" value={JSON.stringify(galleryUrls)} />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Turf Name *</span>
            <input name="name" required placeholder="e.g. Greenlane Arena" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Subdomain Slug *</span>
            <input name="slug" required placeholder="e.g. greenlane-arena" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 font-mono text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">City *</span>
            <input name="city" required placeholder="e.g. Thane" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Locality / Area</span>
            <input name="locality" placeholder="e.g. Ghodbunder Road" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Owner WhatsApp Phone</span>
            <input name="phone" placeholder="+919876543210" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-foreground">Owner Email (auto-sends invite)</span>
            <input name="invited_email" type="email" placeholder="owner@turf.in" className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-foreground">Courts</span>
              <input name="court_count" type="number" min={1} max={6} defaultValue={2} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-foreground">Rate (₹/hr)</span>
              <input name="price_rupees" type="number" min={200} step={100} defaultValue={1000} className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
            </label>
          </div>
          <label className="block">
            <span className="flex items-center gap-1 text-xs font-semibold text-foreground">
              <MapPin className="size-3.5 text-primary" aria-hidden /> Google Maps Link (optional)
            </span>
            <input name="google_maps_url" type="url" placeholder="https://maps.app.goo.gl/..." className="mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
          </label>
        </div>

        <div className="space-y-2 border-t border-border pt-4">
          <span className="block text-xs font-semibold text-foreground">Sports / Facilities Offered *</span>
          <SportMultiSelector
            selectedSports={sports}
            onToggleSport={(slug) =>
              setSports((prev) => {
                const exists = prev.includes(slug);
                if (exists && prev.length <= 1) return prev;
                return exists ? prev.filter((item) => item !== slug) : [...prev, slug];
              })
            }
            onAddCustomSport={(slug) =>
              setSports((prev) => (prev.includes(slug) ? prev : [...prev, slug]))
            }
            pillHeightClass="min-h-10 py-1.5"
          />
        </div>

        {/* Turf Photos Upload & URL Fallback */}
        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Camera className="size-3.5 text-primary" aria-hidden />
                Turf Photos ({galleryUrls.length}/{MAX_GALLERY})
              </span>
              <p className="text-[11px] text-muted-foreground">
                Compressed automatically in browser to ~120 KB WebP on Cloudflare R2.
              </p>
            </div>
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90">
              {uploadingSlot === 'gallery' ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <ImagePlus className="size-3.5" aria-hidden />
              )}
              {uploadingSlot === 'gallery' ? 'Compressing...' : 'Upload photos'}
              <input
                type="file"
                accept={ALLOWED_IMAGE_ACCEPT}
                multiple
                className="sr-only"
                disabled={Boolean(uploadingSlot) || !draftVenueId || galleryUrls.length >= MAX_GALLERY}
                onChange={(e) => {
                  void handlePhotoUpload(e.target.files, 'gallery');
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {galleryUrls.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {galleryUrls.map((url, index) => {
                const isCover = coverImage === url || (!coverImage && index === 0);
                return (
                  <div key={url} className="overflow-hidden rounded-xl border border-border bg-muted/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Prebuilt turf photo ${index + 1}`}
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-1 bg-card px-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => setCoverImage(url)}
                        className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-[10px] font-bold ${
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
                        onClick={() => removePhoto(url)}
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
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Or paste https:// photo URL (e.g. https://media.bookturfly.in/...)"
              className="h-11 flex-1 rounded-xl border border-input bg-background px-3 text-xs"
            />
            <button
              type="button"
              onClick={addPhotoUrl}
              className="min-h-11 shrink-0 rounded-xl border border-border bg-background px-4 text-xs font-bold text-foreground hover:border-primary/50"
            >
              Add URL
            </button>
          </div>
        </div>

        {/* 360° Panorama Upload + Embed */}
        <div className="space-y-2 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Compass className="size-3.5 text-primary" aria-hidden />
              360° Pitch View (Optional)
            </span>
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[11px] font-bold text-foreground hover:border-primary/50">
              {uploadingSlot === 'panorama' ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <Compass className="size-3.5 text-primary" aria-hidden />
              )}
              {uploadingSlot === 'panorama' ? 'Compressing 360°...' : 'Upload 360° photo'}
              <input
                type="file"
                accept={ALLOWED_IMAGE_ACCEPT}
                className="sr-only"
                disabled={Boolean(uploadingSlot) || !draftVenueId}
                onChange={(e) => {
                  void handlePhotoUpload(e.target.files, 'panorama');
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <input
            name="panorama_360_url"
            value={panoramaUrl}
            onChange={(e) => setPanoramaUrl(e.target.value)}
            placeholder="Upload 2:1 equirectangular 360° JPG/PNG/WebP above, or paste Google Street View embed URL"
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-xs"
          />
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            <strong>Format:</strong> 2:1 equirectangular panorama (JPG, PNG, WebP, or AVIF, compressed to &le;500 KB WebP automatically), or a Google Street View iframe/embed URL. Shoot standing in the center of the turf using Android Photo Sphere, Panorama360 app, or an Insta360/Ricoh camera.
          </p>

          {uploadNote ? <p className="text-xs font-semibold text-primary">{uploadNote}</p> : null}
          {uploadError ? <p className="text-xs font-semibold text-destructive">{uploadError}</p> : null}
        </div>

        {state?.error ? (
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            {state.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending || Boolean(uploadingSlot)}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          Create Pre-Built Turf &amp; Generate Claim Link
        </button>
      </form>
    </div>
  );
}
