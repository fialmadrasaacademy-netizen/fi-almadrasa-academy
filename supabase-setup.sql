-- ==========================================================
-- Fi Almadrasa Academy - Supabase Database Schema & Seed
-- Project: xggolwfcgggopkrqzprr
-- ==========================================================

-- 1. Enrollments Table (حجوزات الحصص التجريبية والتسجيل)
CREATE TABLE IF NOT EXISTS public.enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_name text NOT NULL,
  student_name text NOT NULL,
  country text NOT NULL,
  track text NOT NULL,
  grade_stage text NOT NULL,
  package_name text NOT NULL,
  phone text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT INSERT ON TABLE public.enrollments TO anon, authenticated;

-- Allow public visitors to submit new enrollment requests (no public SELECT to protect student/parent privacy)
DROP POLICY IF EXISTS "Allow public insert on enrollments" ON public.enrollments;
CREATE POLICY "Allow public insert on enrollments"
  ON public.enrollments
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Allow ONLY the verified Admin user to view, update, and delete enrollments
GRANT SELECT, UPDATE, DELETE ON TABLE public.enrollments TO authenticated;

DROP POLICY IF EXISTS "Admin full read on enrollments" ON public.enrollments;
CREATE POLICY "Admin full read on enrollments"
  ON public.enrollments FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

DROP POLICY IF EXISTS "Admin update on enrollments" ON public.enrollments;
CREATE POLICY "Admin update on enrollments"
  ON public.enrollments FOR UPDATE TO authenticated
  USING ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com')
  WITH CHECK ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

DROP POLICY IF EXISTS "Admin delete on enrollments" ON public.enrollments;
CREATE POLICY "Admin delete on enrollments"
  ON public.enrollments FOR DELETE TO authenticated
  USING ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

-- 2. Live Sessions Table (بوابة روابط السيشنات المباشرة)
CREATE TABLE IF NOT EXISTS public.live_sessions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  track_key text NOT NULL,
  subject text NOT NULL,
  teacher text NOT NULL,
  session_time text NOT NULL,
  status text NOT NULL DEFAULT 'upcoming',
  room text NOT NULL,
  meeting_link text NOT NULL,
  passcode text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON TABLE public.live_sessions TO anon, authenticated;

DROP POLICY IF EXISTS "Allow public read active live_sessions" ON public.live_sessions;
CREATE POLICY "Allow public read active live_sessions"
  ON public.live_sessions
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- Allow ONLY the verified Admin user to manage all live_sessions
GRANT INSERT, UPDATE, DELETE ON TABLE public.live_sessions TO authenticated;

DROP POLICY IF EXISTS "Admin read all live_sessions" ON public.live_sessions;
CREATE POLICY "Admin read all live_sessions"
  ON public.live_sessions FOR SELECT TO authenticated
  USING ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

DROP POLICY IF EXISTS "Admin insert live_sessions" ON public.live_sessions;
CREATE POLICY "Admin insert live_sessions"
  ON public.live_sessions FOR INSERT TO authenticated
  WITH CHECK ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

DROP POLICY IF EXISTS "Admin update live_sessions" ON public.live_sessions;
CREATE POLICY "Admin update live_sessions"
  ON public.live_sessions FOR UPDATE TO authenticated
  USING ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com')
  WITH CHECK ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

DROP POLICY IF EXISTS "Admin delete live_sessions" ON public.live_sessions;
CREATE POLICY "Admin delete live_sessions"
  ON public.live_sessions FOR DELETE TO authenticated
  USING ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

-- Seed initial live sessions (safe to run once; clears and inserts if empty)
INSERT INTO public.live_sessions (track_key, subject, teacher, session_time, status, room, meeting_link, passcode, sort_order)
SELECT * FROM (VALUES
  ('arabic_track', 'لغة عربية (قواعد نحو وتعبير) - قسم عربي', 'أ. أحمد الشافعي', '04:30 م (بتوقيت مكة / 03:30 م مصر)', 'live', 'قاعة الأمل - عربي', 'https://zoom.us/j/1234567890?pwd=demo', '2026', 1),
  ('arabic_track', 'رياضيات باللغة العربية (المنهج المصري)', 'أ. محمود صلاح', '05:45 م (بتوقيت مكة)', 'upcoming', 'قاعة الرياضيات 1', 'https://zoom.us/j/9876543210?pwd=demo', '2026', 2),
  ('arabic_track', 'دراسات اجتماعية (تاريخ وجغرافيا مصر)', 'أ. خالد جلال', '07:00 م (بتوقيت مكة)', 'upcoming', 'قاعة مصر الحضارة', 'https://teams.microsoft.com/l/meetup-join/demo', '2026', 3),

  ('languages_track', 'Math (المنهج المصري لغات - Primary & Prep)', 'Mr. Mohamed Sherif', '04:30 م (بتوقيت مكة)', 'live', 'Math Lab Hall (Zoom)', 'https://zoom.us/j/333444555?pwd=demo', 'LANG2026', 1),
  ('languages_track', 'Science (تجارب وشرح مصور لغات)', 'Dr. Marwa Hosny', '06:00 م (بتوقيت مكة)', 'upcoming', 'Science Lab (Zoom)', 'https://zoom.us/j/555666777?pwd=demo', 'LANG2026', 2),
  ('languages_track', 'Connect Plus & Advanced English', 'Ms. Sarah Adel', '07:30 م (بتوقيت مكة)', 'upcoming', 'English Studio', 'https://meet.google.com/demo-eng', 'LANG2026', 3),

  ('international_track', 'مواد الهوية لطلاب International (عربي + دراسات + دين)', 'أ. حسام الدين عبد الرحيم', '05:00 م (بتوقيت مكة / 02:00 ظهراً لندن)', 'live', 'قاعة الهوية الدولية (Zoom)', 'https://zoom.us/j/777000111?pwd=demo', 'INTL2026', 1),
  ('international_track', 'IGCSE / Cambridge Arabic & Support', 'Dr. Tarek Youssef', '06:30 م (بتوقيت مكة)', 'upcoming', 'IGCSE Center (Zoom)', 'https://zoom.us/j/888111222?pwd=demo', 'INTL2026', 2),
  ('international_track', 'American Diploma Arabic & Egyptian History Equivalency', 'أ. نادية سالم', '08:00 م (بتوقيت مكة / 12:00 ظهراً نيويورك)', 'upcoming', 'American Stream Room', 'https://meet.google.com/demo-intl', 'INTL2026', 3),

  ('quran_track', 'حلقة تحفيظ وتجويد القرآن الكريم (المستوى الأول)', 'الشيخ إبراهيم عبد الله (معلم أزهري مجاز)', '04:00 م (بتوقيت مكة)', 'upcoming', 'قاعة الإيمان القرآنية', 'https://meet.google.com/demo-quran1', 'QURAN', 1),
  ('quran_track', 'حلقة تصحيح التلاوة وأحكام التجويد (المستوى المتقدم)', 'الشيخة فاطمة الزهراء', '06:00 م (بتوقيت مكة)', 'upcoming', 'قاعة النور', 'https://meet.google.com/demo-quran2', 'QURAN', 2),

  ('vip_investor', 'ورشة «المستثمر الصغير»: فن إدارة المصروف والفرق بين (Need & Want)', 'كوتش رامي سليم (خبير الثقافة المالية للأطفال)', 'السبت 05:00 م (توقيت مكة)', 'upcoming', 'قاعة رواد الأعمال الصغار VIP', 'https://zoom.us/j/999888777?pwd=vip', 'INVESTOR', 1),
  ('vip_investor', 'تحدي المشاريع الصغيرة المنزلية للأولاد والبنات', 'كوتش رامي سليم', 'الثلاثاء 06:30 م (توقيت مكة)', 'upcoming', 'قاعة الابتكار والريادة', 'https://zoom.us/j/999888777?pwd=vip', 'INVESTOR', 2)
) AS v(track_key, subject, teacher, session_time, status, room, meeting_link, passcode, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.live_sessions LIMIT 1);
