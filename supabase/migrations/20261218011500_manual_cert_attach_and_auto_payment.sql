-- Add Auto Payment toggle per Service & per Branch, and allow users to view
-- manually issued certificates attached to their own enquiries.

ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS auto_payment_enabled boolean NOT NULL DEFAULT false;

ALTER TABLE public.program_branches
  ADD COLUMN IF NOT EXISTS auto_payment_enabled boolean NOT NULL DEFAULT false;

DROP POLICY IF EXISTS "users read certificates linked to own enquiries" ON public.certificates;
CREATE POLICY "users read certificates linked to own enquiries"
  ON public.certificates FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.contact_submissions e
      WHERE e.certificate_id = id AND e.user_id = auth.uid()
    )
  );
