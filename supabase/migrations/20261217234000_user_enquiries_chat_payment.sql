-- Extend contact_submissions for authenticated user tracking, fee/QR/UTR payments, and certificate delivery
ALTER TABLE public.contact_submissions
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'submitted',
  ADD COLUMN IF NOT EXISTS fee_amount numeric(10, 2),
  ADD COLUMN IF NOT EXISTS upi_id text,
  ADD COLUMN IF NOT EXISTS payment_note text,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS utr_number text,
  ADD COLUMN IF NOT EXISTS utr_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_failure_reason text,
  ADD COLUMN IF NOT EXISTS certificate_email text,
  ADD COLUMN IF NOT EXISTS certificate_email_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS certificate_id uuid REFERENCES public.certificates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS certificate_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS contact_submissions_user_idx
  ON public.contact_submissions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS contact_submissions_status_idx
  ON public.contact_submissions (status, created_at DESC);

DROP TRIGGER IF EXISTS contact_submissions_touch ON public.contact_submissions;
CREATE TRIGGER contact_submissions_touch
  BEFORE UPDATE ON public.contact_submissions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

GRANT UPDATE ON public.contact_submissions TO authenticated;

-- User RLS policies for My Enquiries
DROP POLICY IF EXISTS "users read own enquiries" ON public.contact_submissions;
CREATE POLICY "users read own enquiries"
  ON public.contact_submissions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "users insert own enquiries" ON public.contact_submissions;
CREATE POLICY "users insert own enquiries"
  ON public.contact_submissions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR user_id IS NULL);

DROP POLICY IF EXISTS "users update own enquiries" ON public.contact_submissions;
CREATE POLICY "users update own enquiries"
  ON public.contact_submissions FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "admins manage enquiries" ON public.contact_submissions;
CREATE POLICY "admins manage enquiries"
  ON public.contact_submissions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Two-way chat messages linked to enquiries
CREATE TABLE IF NOT EXISTS public.enquiry_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.contact_submissions(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('user', 'admin')),
  sender_name text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS enquiry_messages_enquiry_idx
  ON public.enquiry_messages (enquiry_id, created_at ASC);

GRANT SELECT, INSERT ON public.enquiry_messages TO authenticated;
GRANT ALL ON public.enquiry_messages TO service_role;

ALTER TABLE public.enquiry_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users read own enquiry messages" ON public.enquiry_messages;
CREATE POLICY "users read own enquiry messages"
  ON public.enquiry_messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.contact_submissions e
      WHERE e.id = enquiry_id AND e.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "users send own enquiry messages" ON public.enquiry_messages;
CREATE POLICY "users send own enquiry messages"
  ON public.enquiry_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_role = 'user'
    AND EXISTS (
      SELECT 1 FROM public.contact_submissions e
      WHERE e.id = enquiry_id AND e.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "admins manage enquiry messages" ON public.enquiry_messages;
CREATE POLICY "admins manage enquiry messages"
  ON public.enquiry_messages FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
