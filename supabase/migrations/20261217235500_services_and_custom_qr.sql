-- Add custom QR image URL/data-URI support to enquiries and create dynamic services + custom QR catalog

ALTER TABLE public.contact_submissions
  ADD COLUMN IF NOT EXISTS custom_qr_url text;

CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  solves text NOT NULL DEFAULT '',
  deliverables text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  use_cases text[] NOT NULL DEFAULT '{}',
  default_fee_amount numeric(10, 2),
  upi_id text,
  custom_qr_url text,
  payment_note text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS services_active_order_idx
  ON public.services (is_active, sort_order ASC, created_at ASC);

DROP TRIGGER IF EXISTS services_touch ON public.services;
CREATE TRIGGER services_touch
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

GRANT SELECT ON public.services TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT ALL ON public.services TO service_role;

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public read active services" ON public.services;
CREATE POLICY "public read active services"
  ON public.services FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "admins manage services" ON public.services;
CREATE POLICY "admins manage services"
  ON public.services FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.services (slug, title, summary, solves, deliverables, tags, use_cases, sort_order)
VALUES
  (
    'custom-software',
    'Custom Software Development',
    'Purpose-built systems that fit your operating model instead of forcing your teams into generic tooling.',
    'Spreadsheet sprawl, disconnected internal tools and manual handoffs that quietly cap how fast the business can grow.',
    ARRAY['Discovery workshop and solution blueprint', 'Production application with role-based access', 'Automated test suite and deployment pipeline', 'Technical documentation and handover'],
    ARRAY['TypeScript', 'Node.js', 'PostgreSQL', 'Domain modelling'],
    ARRAY['Order-to-cash platform for a distribution business', 'Internal underwriting workbench for a lending team'],
    1
  ),
  (
    'web-mobile',
    'Web & Mobile Applications',
    'Fast, accessible customer-facing products across web and mobile, engineered for real-world network conditions.',
    'Slow, dated digital touchpoints that lose customers before they reach the thing they came for.',
    ARRAY['Design system and component library', 'Responsive web application', 'Cross-platform mobile build', 'Analytics and performance budget'],
    ARRAY['React', 'React Native', 'PWA', 'Core Web Vitals'],
    ARRAY['Customer self-service portal', 'Field-agent mobile companion app'],
    2
  ),
  (
    'automation',
    'Business Automation',
    'Workflow automation that removes repetitive work without removing human judgement where it matters.',
    'High-volume manual processes: approvals, reconciliation, document handling and reporting.',
    ARRAY['Process mapping and automation candidates', 'Workflow engine configuration', 'Exception handling and audit trail', 'Adoption playbook for your team'],
    ARRAY['Workflow engines', 'Document AI', 'Integrations', 'RPA'],
    ARRAY['Automated invoice matching', 'Multi-stage approval routing'],
    3
  ),
  (
    'cloud',
    'Cloud & Infrastructure',
    'Reliable, cost-aware cloud foundations with observability built in from day one.',
    'Unpredictable hosting costs, fragile deployments and infrastructure nobody wants to touch.',
    ARRAY['Infrastructure as code', 'CI/CD pipelines with rollback', 'Monitoring, alerting and runbooks', 'Cost optimisation review'],
    ARRAY['AWS', 'Containers', 'Terraform', 'Observability'],
    ARRAY['Zero-downtime migration to managed services', 'Multi-environment delivery pipeline'],
    4
  ),
  (
    'design',
    'UI/UX & Product Design',
    'Research-led interface design that makes complex operational software feel obvious.',
    'Low adoption, heavy training overhead and support tickets caused by confusing interfaces.',
    ARRAY['User research and journey maps', 'Interactive prototypes', 'Accessible design system', 'Usability test findings'],
    ARRAY['Design systems', 'WCAG 2.2', 'Prototyping', 'Research'],
    ARRAY['Operations console redesign', 'Onboarding flow rework'],
    5
  ),
  (
    'transformation',
    'Digital Transformation',
    'A sequenced roadmap that ties technology change to measurable business outcomes.',
    'Ambitious modernisation goals with no credible path from current state to target state.',
    ARRAY['Current-state assessment', 'Target architecture and roadmap', 'Business case and KPI framework', 'Quarterly delivery governance'],
    ARRAY['Architecture', 'Change management', 'KPIs', 'Roadmapping'],
    ARRAY['Legacy ERP surround strategy', 'Digital operating model design'],
    6
  ),
  (
    'integration',
    'API & System Integration',
    'Clean contracts between your systems so data stops being re-keyed between departments.',
    'Point-to-point integrations that break silently and leave teams reconciling by hand.',
    ARRAY['Integration architecture', 'Versioned API contracts', 'Retry, idempotency and reconciliation logic', 'Integration monitoring dashboard'],
    ARRAY['REST', 'Webhooks', 'Event streams', 'ETL'],
    ARRAY['ERP to CRM synchronisation', 'Payment gateway and ledger integration'],
    7
  ),
  (
    'support',
    'Maintenance & Technical Support',
    'Ongoing engineering ownership with defined response times and a transparent backlog.',
    'Systems that go unmaintained after launch until something breaks in production.',
    ARRAY['SLA-backed support desk', 'Security patching and dependency upgrades', 'Monthly reliability reporting', 'Continuous improvement backlog'],
    ARRAY['SLA', 'Patching', 'Monitoring', 'Incident response'],
    ARRAY['Managed support for a live customer portal', 'Post-launch stabilisation programme'],
    8
  ),
  (
    'startup-support',
    'Startup & Entrepreneurial Guide, Training & Support',
    'Structured venture guidance, founder training workshops, and dedicated execution support from idea through scale.',
    'Founders burning time and budget on unclear architecture choices or lacking hands-on technical mentorship.',
    ARRAY['Venture & technical architecture review', 'Founder & team hands-on workshops', 'MVP launch & deployment roadmap', 'Ongoing execution advisory'],
    ARRAY['Mentorship', 'Workshops', 'MVP', 'Advisory'],
    ARRAY['Zero-to-one MVP scoping & mentoring', 'Founder engineering readiness training'],
    9
  )
ON CONFLICT (slug) DO NOTHING;
