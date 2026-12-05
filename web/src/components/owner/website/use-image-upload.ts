'use client';

import * as React from 'react';
import { MAX_IMAGE_UPLOAD_BYTES } from '@/lib/security/upload-client';

export function useImageUpload(venueId: string) {
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const upload = React.useCallback(
    async (file: File): Promise<string | null> => {
      setError(null);
      if (!file.type.startsWith('image/')) {
        setError('Choose a JPEG, PNG, WebP or AVIF image.');
        return null;
      }
      if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
        setError('That image is larger than 8 MB. Use a smaller file.');
        return null;
      }

      setUploading(true);
      try {
        const body = new FormData();
        body.set('venue_id', venueId);
        body.set('kind', 'logo');
        body.set('file', file);
        const response = await fetch('/api/owner/uploads', { method: 'POST', body });
        if (!response.ok) {
          setError('The image could not be uploaded. Check the file type and try again.');
          return null;
        }
        const data = (await response.json()) as { url?: unknown };
        if (typeof data.url !== 'string' || !/^https?:\/\//i.test(data.url)) {
          setError('The upload did not return a usable URL. Try again.');
          return null;
        }
        return data.url;
      } catch {
        setError('The image could not be uploaded. Check your connection and try again.');
        return null;
      } finally {
        setUploading(false);
      }
    },
    [venueId],
  );

  return { upload, uploading, error, clearError: () => setError(null) };
}
