CREATE TABLE IF NOT EXISTS public.certificate_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  fields jsonb NOT NULL CHECK (jsonb_typeof(fields) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS certificate_templates_name_key
  ON public.certificate_templates (lower(btrim(name)));

ALTER TABLE public.certificate_templates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.certificate_templates FROM anon, authenticated;
GRANT SELECT, INSERT ON public.certificate_templates TO authenticated;
GRANT ALL ON public.certificate_templates TO service_role;

DROP POLICY IF EXISTS "admins read certificate templates" ON public.certificate_templates;
CREATE POLICY "admins read certificate templates"
  ON public.certificate_templates FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin')));

DROP POLICY IF EXISTS "admins save certificate templates" ON public.certificate_templates;
CREATE POLICY "admins save certificate templates"
  ON public.certificate_templates FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin')));
