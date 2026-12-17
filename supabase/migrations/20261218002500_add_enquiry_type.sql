-- Distinguish normal Project enquiries from Training & Certification enquiries
ALTER TABLE public.contact_submissions
  ADD COLUMN IF NOT EXISTS enquiry_type text NOT NULL DEFAULT 'project';
