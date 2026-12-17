-- Admin-managed Courses, per-Branch fee/QR catalog, and Global Payment Settings
-- for Startup & Entrepreneurial Guide, Training & Support

ALTER TABLE public.contact_submissions
  ADD COLUMN IF NOT EXISTS course_name text,
  ADD COLUMN IF NOT EXISTS branch_name text;

CREATE TABLE IF NOT EXISTS public.payment_settings (
  id text PRIMARY KEY DEFAULT 'default',
  default_fee_amount numeric(10, 2),
  upi_id text,
  custom_qr_url text,
  payment_note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS payment_settings_touch ON public.payment_settings;
CREATE TRIGGER payment_settings_touch
  BEFORE UPDATE ON public.payment_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

GRANT SELECT ON public.payment_settings TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.payment_settings TO authenticated;
GRANT ALL ON public.payment_settings TO service_role;

ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins manage payment settings" ON public.payment_settings;
CREATE POLICY "admins manage payment settings"
  ON public.payment_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.payment_settings (id, default_fee_amount, payment_note)
VALUES ('default', 300, 'Nexora Program Fee')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.program_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.program_branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.program_courses(id) ON DELETE CASCADE,
  name text NOT NULL,
  fee_amount numeric(10, 2),
  upi_id text,
  custom_qr_url text,
  payment_note text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, name)
);

CREATE INDEX IF NOT EXISTS program_courses_active_idx
  ON public.program_courses (is_active, sort_order ASC, name ASC);

CREATE INDEX IF NOT EXISTS program_branches_course_idx
  ON public.program_branches (course_id, is_active, sort_order ASC, name ASC);

DROP TRIGGER IF EXISTS program_courses_touch ON public.program_courses;
CREATE TRIGGER program_courses_touch
  BEFORE UPDATE ON public.program_courses
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS program_branches_touch ON public.program_branches;
CREATE TRIGGER program_branches_touch
  BEFORE UPDATE ON public.program_branches
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

GRANT SELECT ON public.program_courses, public.program_branches TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.program_courses, public.program_branches TO authenticated;
GRANT ALL ON public.program_courses, public.program_branches TO service_role;

ALTER TABLE public.program_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.program_branches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public read active courses" ON public.program_courses;
CREATE POLICY "public read active courses"
  ON public.program_courses FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "admins manage courses" ON public.program_courses;
CREATE POLICY "admins manage courses"
  ON public.program_courses FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "public read active branches" ON public.program_branches;
CREATE POLICY "public read active branches"
  ON public.program_branches FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "admins manage branches" ON public.program_branches;
CREATE POLICY "admins manage branches"
  ON public.program_branches FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.program_courses (name, sort_order)
VALUES
  ('B.Tech', 1),
  ('B.E.', 2),
  ('B.Sc', 3),
  ('BCA', 4),
  ('MCA', 5),
  ('M.Tech', 6),
  ('MBA', 7),
  ('Diploma', 8),
  ('Others', 9)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.program_branches (course_id, name, fee_amount, sort_order)
SELECT c.id, v.branch_name, v.fee_amount, v.sort_order
FROM public.program_courses c
JOIN (
  VALUES
    ('B.Tech', 'Computer Science & Engineering', 300, 1),
    ('B.Tech', 'Artificial Intelligence & Machine Learning', 350, 2),
    ('B.Tech', 'Data Science & Engineering', 350, 3),
    ('B.Tech', 'Information Technology', 300, 4),
    ('B.Tech', 'Cyber Security & Blockchain', 350, 5),
    ('B.Tech', 'Electronics & Communication Engineering', 450, 6),
    ('B.Tech', 'Electrical Engineering', 500, 7),
    ('B.Tech', 'Mechanical Engineering', 500, 8),
    ('B.Tech', 'Civil Engineering', 500, 9),
    ('B.Tech', 'Robotics & Automation', 450, 10),
    ('B.Tech', 'Biotechnology & Biomedical', 450, 11),
    ('B.Tech', 'Aerospace Engineering', 450, 12),
    ('B.Tech', 'Chemical Engineering', 450, 13),
    ('B.Tech', 'Others', 300, 14),

    ('B.E.', 'Computer Science & Engineering', 300, 1),
    ('B.E.', 'Artificial Intelligence & Data Science', 350, 2),
    ('B.E.', 'Information Technology', 300, 3),
    ('B.E.', 'Electronics & Telecommunication', 450, 4),
    ('B.E.', 'Electrical Engineering', 500, 5),
    ('B.E.', 'Mechanical Engineering', 500, 6),
    ('B.E.', 'Civil Engineering', 500, 7),
    ('B.E.', 'Others', 300, 8),

    ('B.Sc', 'Computer Science', 250, 1),
    ('B.Sc', 'Information Technology', 250, 2),
    ('B.Sc', 'Data Science & Analytics', 300, 3),
    ('B.Sc', 'Mathematics & Computing', 250, 4),
    ('B.Sc', 'Physics & Electronics', 300, 5),
    ('B.Sc', 'Biotechnology', 300, 6),
    ('B.Sc', 'Others', 250, 7),

    ('BCA', 'Computer Applications', 250, 1),
    ('BCA', 'Artificial Intelligence & Cloud', 300, 2),
    ('BCA', 'Cyber Security', 300, 3),
    ('BCA', 'Web & Full-Stack Engineering', 250, 4),
    ('BCA', 'Others', 250, 5),

    ('MCA', 'Software Systems', 350, 1),
    ('MCA', 'AI & Cloud Architecture', 400, 2),
    ('MCA', 'Cyber Security', 400, 3),
    ('MCA', 'Others', 350, 4),

    ('M.Tech', 'Computer Science & Engineering', 400, 1),
    ('M.Tech', 'Artificial Intelligence & Data Science', 450, 2),
    ('M.Tech', 'VLSI & Embedded Systems', 500, 3),
    ('M.Tech', 'Power Systems & Electrical', 500, 4),
    ('M.Tech', 'Structural & Civil Engineering', 500, 5),
    ('M.Tech', 'Others', 400, 6),

    ('MBA', 'Entrepreneurship & Venture Strategy', 500, 1),
    ('MBA', 'Technology & Product Management', 500, 2),
    ('MBA', 'Business Analytics', 450, 3),
    ('MBA', 'Finance & Operations', 450, 4),
    ('MBA', 'Others', 450, 5),

    ('Diploma', 'Computer Science & Engineering', 200, 1),
    ('Diploma', 'Electrical Engineering', 300, 2),
    ('Diploma', 'Mechanical Engineering', 300, 3),
    ('Diploma', 'Civil Engineering', 300, 4),
    ('Diploma', 'Others', 200, 5),

    ('Others', 'Startup & Entrepreneurial Track', 300, 1),
    ('Others', 'Working Professional / Founder', 500, 2),
    ('Others', 'Others', 300, 3)
) AS v(course_name, branch_name, fee_amount, sort_order)
  ON c.name = v.course_name
ON CONFLICT (course_id, name) DO NOTHING;
