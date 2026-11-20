CREATE POLICY "Media uploader or authorized staff read" ON public.media_assets
AS PERMISSIVE FOR SELECT TO authenticated
USING (uploaded_by = auth.uid() OR public.is_admin_user(auth.uid()));
COMMENT ON POLICY "Media uploader or authorized staff read" ON public.media_assets IS
'Private uploader/staff SELECT entry point; existing restrictive versioned metadata rules remain mandatory. No anonymous read or write/storage/public-delivery changes.';
