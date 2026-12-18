ALTER TABLE public.contact_submissions ADD COLUMN IF NOT EXISTS certificate_photo_path text;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS certificate_photo_path text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('enquiry-certificate-photos', 'enquiry-certificate-photos', false, 5242880,
        ARRAY['image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Client updates go through the authenticated server actions. Payment and
-- certificate state must not be writable using the enquiry owner's JWT.
DROP POLICY IF EXISTS "users update own enquiries" ON public.contact_submissions;

CREATE OR REPLACE FUNCTION public.guard_client_enquiry_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user = 'authenticated' AND public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF current_user IN ('anon', 'authenticated') AND (
    NEW.payment_status NOT IN ('none', 'pending')
    OR NEW.status NOT IN ('submitted', 'payment_pending')
    OR NEW.payment_verified_at IS NOT NULL
    OR NEW.utr_number IS NOT NULL
    OR NEW.utr_submitted_at IS NOT NULL
    OR NEW.certificate_id IS NOT NULL
    OR NEW.certificate_sent_at IS NOT NULL
    OR NEW.certificate_email_verified
    OR NEW.certificate_photo_path IS NOT NULL
    OR (NEW.user_id IS NOT NULL AND NEW.user_id IS DISTINCT FROM auth.uid())
  ) THEN
    RAISE EXCEPTION 'Payment and certificate state are managed by Nexora' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_client_enquiry_insert ON public.contact_submissions;
CREATE TRIGGER guard_client_enquiry_insert
BEFORE INSERT ON public.contact_submissions
FOR EACH ROW EXECUTE FUNCTION public.guard_client_enquiry_insert();
