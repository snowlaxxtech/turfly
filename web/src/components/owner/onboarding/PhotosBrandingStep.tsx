'use client';

import * as React from 'react';
import { ChevronDown, ImagePlus, Loader2, RotateCcw, UploadCloud, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { ALLOWED_IMAGE_ACCEPT } from '@/lib/security/upload-client';
import { isSafePublicImageUrl } from '@/lib/url-safety';
import { cn } from '@/lib/utils';
import { AMENITIES } from './constants';
import { FieldLabel, FilePickerButton, FormSection } from './field-kit';
import type { OnboardingData } from './types';

export interface PhotosBrandingStepProps {
  data: OnboardingData;
  setData: React.Dispatch<React.SetStateAction<OnboardingData>>;
  update: (group: string, patch: Record<string, any>) => void;
  uploadCover: (file: File) => Promise<void>;
  uploadLogo: (file: File) => Promise<void>;
  uploadGallery: (files: File[]) => Promise<void>;
  uploading: string;
}

export function PhotosBrandingStep({
  data,
  setData,
  update,
  uploadCover,
  uploadLogo,
  uploadGallery,
  uploading,
}: PhotosBrandingStepProps) {
  const assets = data.assets || {};
  const branding = data.branding || {};
  const socials = branding.socials || {};
  const safeCover =
    typeof assets.cover_image === 'string' && isSafePublicImageUrl(assets.cover_image) ? assets.cover_image : '';
  const safeLogo = typeof assets.logo_url === 'string' && isSafePublicImageUrl(assets.logo_url) ? assets.logo_url : '';
  const galleryImages = Array.isArray(assets.gallery_images) ? assets.gallery_images : [];
  const amenities = Array.isArray(assets.amenities) ? assets.amenities : [];
  const [showOptionalExtras, setShowOptionalExtras] = React.useState(false);

  const setSocial = (key: string, value: string) => {
    update('branding', { socials: { ...socials, [key]: value } });
  };

  return (
    <div className="space-y-4">
      <FormSection
        id="presentation-photos"
        eyebrow="Required photo"
        title="Add your main turf photo"
        description="Upload 1 real cover photo of your ground to continue. Logo, gallery, amenities, SEO and social links are optional and can be skipped for now."
      >
        <div>
          <FieldLabel htmlFor="assets_cover_image" required>
            Cover or hero image
          </FieldLabel>
          {safeCover ? (
            <div className="mt-2 overflow-hidden rounded-xl border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={safeCover} alt="Cover preview" className="h-40 w-full object-cover" />
            </div>
          ) : (
            <div className="mt-2 grid h-32 place-items-center rounded-xl border border-dashed border-border bg-muted/40 px-3 text-center text-[11px] text-muted-foreground">
              Upload a real photo of your turf. The cover is required before submission.
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <FilePickerButton
              accept={ALLOWED_IMAGE_ACCEPT}
              onFiles={(files) => {
                if (files[0]) void uploadCover(files[0]);
              }}
              busy={uploading === 'cover'}
              className="bg-primary text-primary-foreground"
            >
              {uploading === 'cover' ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <UploadCloud className="size-3.5" aria-hidden />}
              Upload cover
            </FilePickerButton>
            <Input
              id="assets_cover_image"
              value={assets.cover_image || ''}
              onChange={(event) => update('assets', { cover_image: event.target.value })}
              placeholder="or paste an approved https:// image URL"
              className="h-11 max-w-xs text-[11px]"
            />
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Use BookTurfly uploads or an approved HTTPS image host. SVG and HTML are rejected.
          </p>
        </div>

        <div className="mt-4 rounded-xl border border-border/80 bg-background/60 p-3.5">
          <button
            type="button"
            onClick={() => setShowOptionalExtras((v) => !v)}
            aria-expanded={showOptionalExtras}
            className="flex min-h-11 w-full items-center justify-between gap-2 text-left"
          >
            <div>
              <p className="text-xs font-bold text-foreground">Optional upgrades (Skip for now - add anytime later)</p>
              <p className="text-[11px] text-muted-foreground">Logo, gallery photos, amenities, custom accent colour, SEO and social links</p>
            </div>
            <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', showOptionalExtras && 'rotate-180')} />
          </button>
        </div>
      </FormSection>

      {showOptionalExtras ? (
        <>
          <FormSection
            id="presentation-optional-media"
            eyebrow="Optional"
            title="Logo, gallery and amenities"
            description="These make your page stand out, or you can add them anytime from your dashboard."
          >
            <div>
          <FieldLabel htmlFor="assets_logo_url">Logo (optional)</FieldLabel>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {safeLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={safeLogo}
                alt="Logo preview"
                className="size-12 rounded-xl border border-border bg-white object-contain p-1"
              />
            ) : (
              <div className="grid size-12 place-items-center rounded-xl border border-dashed border-border text-muted-foreground">
                <ImagePlus className="size-4" aria-hidden />
              </div>
            )}
            <FilePickerButton
              accept={ALLOWED_IMAGE_ACCEPT}
              onFiles={(files) => {
                if (files[0]) void uploadLogo(files[0]);
              }}
              busy={uploading === 'logo'}
              className="border border-border text-foreground"
            >
              {uploading === 'logo' ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <UploadCloud className="size-3.5" aria-hidden />}
              Upload logo
            </FilePickerButton>
            <Input
              id="assets_logo_url"
              value={assets.logo_url || ''}
              onChange={(event) => update('assets', { logo_url: event.target.value })}
              placeholder="or paste https://"
              className="h-11 max-w-xs text-[11px]"
            />
          </div>
        </div>

        <div id="assets_gallery_images" tabIndex={-1} className="mt-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <FieldLabel hint="Up to 12">Gallery</FieldLabel>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {galleryImages.map((src: string, index: number) => (
              <div key={`${src}-${index}`} className="group relative aspect-square overflow-hidden rounded-lg border border-border">
                {isSafePublicImageUrl(src) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt={`Gallery ${index + 1}`} className="size-full object-cover" />
                ) : (
                  <div className="grid size-full place-items-center bg-muted p-1 text-center text-[9px] text-muted-foreground">
                    Unsupported image URL
                  </div>
                )}
                <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1">
                  {isSafePublicImageUrl(src) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          assets: { ...prev.assets, cover_image: src },
                        }))
                      }
                      className="min-h-11 rounded-md bg-black/70 px-2 py-1 text-[9px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      Use as cover
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        assets: {
                          ...prev.assets,
                          gallery_images: prev.assets.gallery_images.filter(
                            (_: string, imageIndex: number) => imageIndex !== index,
                          ),
                        },
                      }))
                    }
                    className="grid size-11 place-items-center rounded-md bg-black/70 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    aria-label={`Remove gallery image ${index + 1}`}
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </div>
              </div>
            ))}
            {galleryImages.length >= 12 ? (
              <div className="grid aspect-square min-h-24 place-items-center rounded-lg border border-dashed border-border p-2 text-center text-[10px] text-muted-foreground">
                Gallery full (12/12)
              </div>
            ) : (
              <FilePickerButton
                accept={ALLOWED_IMAGE_ACCEPT}
                multiple
                onFiles={(files) => void uploadGallery(files)}
                busy={uploading === 'gallery'}
                className="grid aspect-square min-h-24 place-items-center rounded-lg border border-dashed border-border text-muted-foreground hover:border-primary"
              >
                {uploading === 'gallery' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
                <span className="sr-only">Add gallery photos</span>
              </FilePickerButton>
            )}
          </div>
        </div>

        <div id="assets_amenities" tabIndex={-1} className="mt-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <FieldLabel>Amenities</FieldLabel>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {AMENITIES.map(([key, label]) => {
              const on = amenities.some((amenity: any) => amenity.key === key);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    const next = on
                      ? amenities.filter((amenity: any) => amenity.key !== key)
                      : [...amenities, { key, label, available: true }];
                    update('assets', { amenities: next });
                  }}
                  className={cn(
                    'min-h-11 rounded-full border px-3 py-2 text-[10px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    on
                      ? 'border-primary/40 bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:border-primary/40',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </FormSection>

      <FormSection
        id="presentation-branding"
        eyebrow="Your identity"
        title="Accent colour"
        description="Pick a brand accent for buttons and badges. SEO title and description are auto-generated from your turf name, sports, and locality."
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {[
            { hex: '#16A34A', label: 'Turf Green' },
            { hex: '#059669', label: 'Emerald' },
            { hex: '#0284C7', label: 'Sky' },
            { hex: '#2563EB', label: 'Cobalt' },
            { hex: '#7C3AED', label: 'Violet' },
            { hex: '#D97706', label: 'Amber' },
            { hex: '#E11D48', label: 'Crimson' },
            { hex: '#0F172A', label: 'Matchday Navy' },
          ].map((swatch) => {
            const active = (branding.accent || '').toLowerCase() === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.hex}
                type="button"
                aria-label={swatch.label}
                aria-pressed={active}
                title={swatch.label}
                onClick={() => update('branding', { accent: swatch.hex })}
                className={cn(
                  'grid size-11 place-items-center rounded-full border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active ? 'border-foreground ring-2 ring-primary' : 'border-border'
                )}
              >
                <span className="size-7 rounded-full" style={{ backgroundColor: swatch.hex }} />
              </button>
            );
          })}
          <label
            htmlFor="branding_accent"
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-background px-3 text-xs font-semibold text-foreground hover:border-primary/40"
          >
            <input
              id="branding_accent"
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(branding.accent || '') ? branding.accent : '#16A34A'}
              onChange={(event) => update('branding', { accent: event.target.value })}
              className="size-6 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            Custom
          </label>
          <button
            type="button"
            onClick={() => update('branding', { accent: '' })}
            className="min-h-11 px-2 text-[10px] font-bold text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="mr-1 inline size-3" aria-hidden /> Reset
          </button>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          SEO title &amp; meta description are automatically generated when you save.
        </p>
      </FormSection>

      <FormSection
        id="presentation-social"
        eyebrow="Contact links"
        title="Social profiles and website"
        description="Optional public links. Use full https:// URLs for the venue, not personal profiles you do not control."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['instagram', 'Instagram', 'https://instagram.com/yourvenue'],
            ['facebook', 'Facebook', 'https://facebook.com/yourvenue'],
            ['youtube', 'YouTube', 'https://youtube.com/@yourvenue'],
            ['x', 'X', 'https://x.com/yourvenue'],
          ].map(([key, label, placeholder]) => (
            <div key={key}>
              <FieldLabel htmlFor={`branding_social_${key}`} hint="https://">
                {label}
              </FieldLabel>
              <Input
                id={`branding_social_${key}`}
                value={socials[key] || ''}
                onChange={(event) => setSocial(key, event.target.value)}
                placeholder={placeholder}
                inputMode="url"
              />
            </div>
          ))}
        </div>
        <p className="mt-3 rounded-xl bg-muted/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
          Links are checked again on the server. Unsafe protocols and unrelated hosts are rejected.
        </p>
      </FormSection>
        </>
      ) : null}
    </div>
  );
}
