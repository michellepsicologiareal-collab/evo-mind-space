DROP POLICY IF EXISTS "Authenticated users can read tutoriais" ON storage.objects;
CREATE POLICY "Approved users can read tutoriais"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'tutoriais'
  AND (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.is_approved = true)
    OR (select public.has_role((select auth.uid()), 'admin'))
  )
);