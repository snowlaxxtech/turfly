'use client';

import * as React from 'react';
import {
  uploadTurfImage,
  type UploadImageKind,
  type UploadedTurfImageResult,
} from '@/lib/storage/upload-turf-image';

export function useImageUpload(venueId: string) {
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [lastResult, setLastResult] = React.useState<UploadedTurfImageResult | null>(null);

  const upload = React.useCallback(
    async (file: File, kind: UploadImageKind = 'logo'): Promise<string | null> => {
      setError(null);
      setUploading(true);
      try {
        const result = await uploadTurfImage(file, venueId, kind);
        setLastResult(result);
        return result.publicUrl;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'The image could not be uploaded. Check your connection and try again.',
        );
        return null;
      } finally {
        setUploading(false);
      }
    },
    [venueId],
  );

  return {
    upload,
    uploading,
    error,
    lastResult,
    clearError: () => setError(null),
  };
}
