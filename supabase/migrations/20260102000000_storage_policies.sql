-- Storage: venue images bucket + upload policies.
-- Objects stored as venue-images/{venue_id}/{filename}. Only venue members may upload;
-- the bucket is public-read (image URLs are not sensitive), membership is validated server-side too.

INSERT INTO storage.buckets (id, name, public)
VALUES ('venue-images', 'venue-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.storage_venue_id_from_path(p_name TEXT)
RETURNS UUID
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_candidate TEXT;
BEGIN
  v_candidate := split_part(p_name, '/', 1);
  RETURN CASE WHEN v_candidate ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              THEN v_candidate::uuid END;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;

CREATE POLICY "Public can view venue images" ON storage.objects FOR SELECT
  USING (bucket_id = 'venue-images');

CREATE POLICY "Members can upload venue images" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'venue-images'
    AND public.has_venue_membership(public.storage_venue_id_from_path(name), auth.uid())
  );

CREATE POLICY "Members can update venue images" ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'venue-images'
    AND public.has_venue_membership(public.storage_venue_id_from_path(name), auth.uid())
  );

CREATE POLICY "Members can delete venue images" ON storage.objects FOR DELETE
  USING (
    bucket_id = 'venue-images'
    AND public.has_venue_membership(public.storage_venue_id_from_path(name), auth.uid())
  );
