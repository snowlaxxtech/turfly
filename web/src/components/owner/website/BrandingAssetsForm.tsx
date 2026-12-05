'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { ImagePlus } from 'lucide-react';
import { saveBrandingAssets, type WebsiteActionState } from '@/app/owner/website-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useImageUpload } from './use-image-upload';

interface BrandingAssetsFormProps {
  venueId: string;
  logoUrl: string | null;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
}

function AssetField({
  id,
  label,
  hint,
  value,
  onChange,
  onUpload,
  uploading,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  onUpload: (file: File) => void;
  uploading: boolean;
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-1.5 flex gap-2">
        <Input
          id={id}
          name={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://"
          inputMode="url"
        />
        <label
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:border-primary/45 hover:text-primary focus-within:ring-2 focus-within:ring-ring"
          aria-label={`Upload ${label.toLowerCase()}`}
        >
          <ImagePlus className="size-4" aria-hidden />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="sr-only"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload(file);
              event.target.value = '';
            }}
          />
        </label>
      </div>
      <div className="mt-2 flex items-center gap-3">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt=""
            className="size-10 shrink-0 rounded-lg border border-border object-cover"
          />
        ) : (
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-dashed border-border text-[10px] text-muted-foreground">
            None
          </span>
        )}
        <p className="text-[10px] leading-4 text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

export function BrandingAssetsForm({
  venueId,
  logoUrl,
  logoLightUrl,
  logoDarkUrl,
  faviconUrl,
}: BrandingAssetsFormProps) {
  const [state, action, pending] = useActionState(
    async (_: WebsiteActionState | null, formData: FormData) => saveBrandingAssets(null, formData),
    null,
  );
  const { upload, uploading, error: uploadError } = useImageUpload(venueId);
  const [logo, setLogo] = React.useState(logoUrl || '');
  const [light, setLight] = React.useState(logoLightUrl || '');
  const [dark, setDark] = React.useState(logoDarkUrl || '');
  const [favicon, setFavicon] = React.useState(faviconUrl || '');
  const busy = uploading || pending;

  const handleUpload = async (file: File, apply: (url: string) => void) => {
    const url = await upload(file);
    if (url) apply(url);
  };

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div>
        <h2 className="font-display text-sm font-bold text-foreground">Brand assets</h2>
        <p className="mt-1 text-[10px] text-muted-foreground">
          Logos appear in the site header, hero and footer. The favicon is used by the browser tab.
          Upload a JPEG, PNG, WebP or AVIF under 8 MB, or paste a full http or https link.
        </p>
      </div>
      <input type="hidden" name="venue_id" value={venueId} />

      <div className="grid gap-3 sm:grid-cols-2">
        <AssetField
          id="logo_url"
          label="Logo URL"
          hint="Default logo. Used when no light or dark logo is set."
          value={logo}
          onChange={setLogo}
          onUpload={(file) => handleUpload(file, setLogo)}
          uploading={busy}
        />
        <AssetField
          id="logo_light_url"
          label="Light logo URL"
          hint="Used on light backgrounds. Falls back to the default logo."
          value={light}
          onChange={setLight}
          onUpload={(file) => handleUpload(file, setLight)}
          uploading={busy}
        />
        <AssetField
          id="logo_dark_url"
          label="Dark logo URL"
          hint="Used on dark backgrounds. Falls back to the default logo."
          value={dark}
          onChange={setDark}
          onUpload={(file) => handleUpload(file, setDark)}
          uploading={busy}
        />
        <AssetField
          id="favicon_url"
          label="Favicon URL"
          hint="Small square image. PNG or WebP works best."
          value={favicon}
          onChange={setFavicon}
          onUpload={(file) => handleUpload(file, setFavicon)}
          uploading={busy}
        />
      </div>

      {uploadError ? <p className="text-[11px] font-semibold text-destructive">{uploadError}</p> : null}
      {state?.error ? <p className="text-[11px] font-semibold text-destructive">{state.error}</p> : null}
      {state?.ok ? <p className="text-[11px] font-bold text-primary">Brand assets saved</p> : null}
      <Button type="submit" size="sm" loading={busy}>
        Save brand assets
      </Button>
    </form>
  );
}
