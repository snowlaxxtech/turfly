'use client';

import React, { useState } from 'react';
import NextImage from 'next/image';
import { Trash2, UploadCloud } from 'lucide-react';
import { saveGalleryImages } from '@/app/owner/venue-actions';
import { ALLOWED_IMAGE_ACCEPT } from '@/lib/security/upload-client';

const cls = 'w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm';

export default function PhotoManager({ venueId, venue }: { venueId: string; venue: { cover_image: string; gallery_images: string[]; slug: string } }) {
  const [gallery, setGallery] = useState<string[]>(venue.gallery_images || []);
  const [cover, setCover] = useState(venue.cover_image || '');
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');

  async function save(nextGallery: string[], nextCover: string) {
    setSaving(true);
    const fd = new FormData();
    fd.set('venue_id', venueId);
    fd.set('gallery', JSON.stringify(nextGallery));
    fd.set('cover', nextCover);
    const res = await saveGalleryImages(null, fd);
    setSaving(false);
    setNotice(res?.ok ? 'Saved' : res?.error || 'Save failed  -  try again');
  }

  function addUrl() {
    if (!/^https?:\/\//.test(url)) {
      setNotice('Use a full https:// image URL');
      return;
    }
    const next = [...gallery, url];
    setGallery(next);
    setUrl('');
    void save(next, cover);
  }

  function removeAt(i: number) {
    const next = gallery.filter((_, idx) => idx !== i);
    setGallery(next);
    void save(next, cover);
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setNotice('');
    const added: string[] = [];
    try {
      for (const file of Array.from(files)) {
        if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) {
          setNotice(`${file.name}: use JPEG, PNG, WebP or AVIF.`);
          continue;
        }
        if (file.size > 8 * 1024 * 1024) { setNotice(`${file.name}: max 8 MB.`); continue; }
        const fd = new FormData();
        fd.set('venue_id', venueId);
        fd.set('kind', 'gallery');
        fd.set('file', file);
        const response = await fetch('/api/owner/uploads', { method: 'POST', body: fd });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.url) {
          setNotice(result?.error || 'Upload failed.');
          continue;
        }
        added.push(result.url);
      }
      if (added.length) {
        const next = [...gallery, ...added].slice(0, 12);
        setGallery(next);
        await save(next, cover);
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
        <h2 className="font-black font-display text-sm text-foreground">Cover image</h2>
        {cover && <NextImage src={cover} alt="Cover preview" width={640} height={320} unoptimized className="h-40 w-full rounded-lg object-cover" />}
        <input placeholder="https:// cover image URL" className={cls} value={cover} onChange={(e) => setCover(e.target.value)} />
        <button
          onClick={() => save(gallery, cover)}
          disabled={saving || cover === venue.cover_image}
          className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-black disabled:opacity-50 flex items-center gap-2"
        >
          {saving && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
          Save cover
        </button>
      </div>

      <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
        <h2 className="font-black font-display text-sm text-foreground">Gallery ({gallery.length})</h2>
        {gallery.map((src, i) => (
          <div key={i} className="flex items-center gap-3">
            <NextImage src={src} alt={`Gallery image ${i + 1}`} width={192} height={112} unoptimized className="h-14 w-24 rounded-lg object-cover" />
            <span className="text-[10px] text-muted-foreground truncate flex-1 font-mono">{src}</span>
            <button onClick={() => removeAt(i)} aria-label="Remove photo" className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"><Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
        {gallery.length === 0 && <p className="text-xs text-muted-foreground">No gallery photos yet.</p>}

        <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-[#162420]">
          <input placeholder="https:// image URL" className={cls} value={url} onChange={(e) => setUrl(e.target.value)} />
          <button onClick={addUrl} className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-black shrink-0">Add</button>
        </div>

        <label className="flex items-center gap-2 p-3 rounded-xl border border-dashed border-border text-[11px] text-muted-foreground cursor-not-allowed" title="Storage uploads turn on after Supabase configuration">
          <UploadCloud className="w-4 h-4" />
          {uploading ? 'Uploading...' : 'Upload photos (image, max 8 MB each)'}
          <input type="file" hidden accept={ALLOWED_IMAGE_ACCEPT} multiple onChange={(e) => upload(e.target.files)} disabled={uploading} />
        </label>
      </div>

      {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
    </div>
  );
}
