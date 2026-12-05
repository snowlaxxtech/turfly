-- Enforce the venue image bucket contract at the storage layer.
-- The upload route already validates magic bytes, size and membership; these
-- bucket limits are defence in depth for any future signed-upload flow.
-- Existing RLS policies on storage.objects are intentionally left untouched.

UPDATE storage.buckets
SET
  file_size_limit = 8388608,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[]
WHERE id = 'venue-images';
