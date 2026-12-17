-- Ensure anonymous visitors can read active services without invoking has_role()
DROP POLICY IF EXISTS "public read active services" ON public.services;
CREATE POLICY "public read active services"
  ON public.services FOR SELECT TO anon, authenticated
  USING (is_active = true);
