-- ==========================================================
-- Fi Almadrasa Academy - Supabase Database Schema & RLS
-- Project: xggolwfcgggopkrqzprr
-- ==========================================================

-- 1. Enrollments Table (حجوزات الحصص التجريبية واستفسارات أولياء الأمور)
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

DROP POLICY IF EXISTS "Allow public insert on enrollments" ON public.enrollments;
CREATE POLICY "Allow public insert on enrollments"
  ON public.enrollments
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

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

-- ==========================================================
-- 2. Student Profiles Table (لوحة تسجيل الطلاب وتأكيد الدفع)
-- ==========================================================
CREATE TABLE IF NOT EXISTS public.student_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  student_full_name text NOT NULL DEFAULT '',
  parent_phone text NOT NULL DEFAULT '',
  track text NOT NULL DEFAULT 'قسم المنهج العربي',
  grade_stage text NOT NULL DEFAULT '',
  package_name text NOT NULL DEFAULT 'باقة المواد الأساسية',
  payment_status text NOT NULL DEFAULT 'pending',
  auth_provider text NOT NULL DEFAULT 'email',
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.student_profiles FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.student_profiles TO authenticated;

DROP POLICY IF EXISTS "Students read own profile" ON public.student_profiles;
CREATE POLICY "Students read own profile"
  ON public.student_profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR (auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

DROP POLICY IF EXISTS "Students insert own pending profile" ON public.student_profiles;
CREATE POLICY "Students insert own pending profile"
  ON public.student_profiles FOR INSERT TO authenticated
  WITH CHECK (
    (auth.uid() = id AND payment_status = 'pending' AND paid_at IS NULL)
    OR (auth.jwt() ->> 'email') = 'admin@fialmadrasa.com'
  );

DROP POLICY IF EXISTS "Students update own profile" ON public.student_profiles;
CREATE POLICY "Students update own profile"
  ON public.student_profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id OR (auth.jwt() ->> 'email') = 'admin@fialmadrasa.com')
  WITH CHECK (auth.uid() = id OR (auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

DROP POLICY IF EXISTS "Admin delete student profiles" ON public.student_profiles;
CREATE POLICY "Admin delete student profiles"
  ON public.student_profiles FOR DELETE TO authenticated
  USING ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

-- Prevent non-admin users from tampering with their own payment_status / paid_at
CREATE OR REPLACE FUNCTION public.protect_student_payment_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_email text;
BEGIN
  caller_email := COALESCE(current_setting('request.jwt.claims', true)::jsonb ->> 'email', '');
  IF caller_email <> 'admin@fialmadrasa.com' AND auth.uid() IS NOT NULL THEN
    NEW.payment_status := OLD.payment_status;
    NEW.paid_at := OLD.paid_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_student_payment_status ON public.student_profiles;
CREATE TRIGGER trg_protect_student_payment_status
  BEFORE UPDATE ON public.student_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_student_payment_status();

-- Auto-create student_profiles row on auth signup (Email or Google OAuth)
CREATE OR REPLACE FUNCTION public.handle_new_student_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.student_profiles (
    id,
    email,
    student_full_name,
    parent_phone,
    track,
    grade_stage,
    package_name,
    payment_status,
    auth_provider
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'student_full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'parent_phone', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'track', 'قسم المنهج العربي'),
    COALESCE(NEW.raw_user_meta_data ->> 'grade_stage', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'package_name', 'باقة المواد الأساسية'),
    'pending',
    COALESCE(NEW.raw_app_meta_data ->> 'provider', 'email')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_on_auth_user_created_student ON auth.users;
CREATE TRIGGER trg_on_auth_user_created_student
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_student_user();

-- ==========================================================
-- 3. Live Sessions Table (روابط الحصص المباشرة - للمدفوعين والأدمن فقط)
-- ==========================================================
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

REVOKE ALL ON TABLE public.live_sessions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.live_sessions TO authenticated;

DROP POLICY IF EXISTS "Allow public read active live_sessions" ON public.live_sessions;
DROP POLICY IF EXISTS "Paid students read active live_sessions" ON public.live_sessions;
CREATE POLICY "Paid students read active live_sessions"
  ON public.live_sessions
  FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() ->> 'email') = 'admin@fialmadrasa.com'
    OR (
      is_active = true
      AND EXISTS (
        SELECT 1 FROM public.student_profiles sp
        WHERE sp.id = auth.uid() AND sp.payment_status = 'paid'
      )
    )
  );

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

-- ==========================================================
-- 4. Course Videos Table (فيديوهات الكورسات - للمدفوعين والأدمن فقط)
-- ==========================================================
CREATE TABLE IF NOT EXISTS public.course_videos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  track_key text NOT NULL,
  package_tier text NOT NULL DEFAULT 'all',
  subject text NOT NULL,
  title text NOT NULL,
  teacher text NOT NULL,
  duration text NOT NULL DEFAULT '25 دقيقة',
  video_url text NOT NULL,
  description text NOT NULL DEFAULT '',
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.course_videos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.course_videos FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.course_videos TO authenticated;

DROP POLICY IF EXISTS "Paid students read active course_videos" ON public.course_videos;
CREATE POLICY "Paid students read active course_videos"
  ON public.course_videos
  FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() ->> 'email') = 'admin@fialmadrasa.com'
    OR (
      is_active = true
      AND EXISTS (
        SELECT 1 FROM public.student_profiles sp
        WHERE sp.id = auth.uid() AND sp.payment_status = 'paid'
      )
    )
  );

DROP POLICY IF EXISTS "Admin insert course_videos" ON public.course_videos;
CREATE POLICY "Admin insert course_videos"
  ON public.course_videos FOR INSERT TO authenticated
  WITH CHECK ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

DROP POLICY IF EXISTS "Admin update course_videos" ON public.course_videos;
CREATE POLICY "Admin update course_videos"
  ON public.course_videos FOR UPDATE TO authenticated
  USING ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com')
  WITH CHECK ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

DROP POLICY IF EXISTS "Admin delete course_videos" ON public.course_videos;
CREATE POLICY "Admin delete course_videos"
  ON public.course_videos FOR DELETE TO authenticated
  USING ((auth.jwt() ->> 'email') = 'admin@fialmadrasa.com');

-- Clean out any legacy international_track seed rows if present
DELETE FROM public.live_sessions WHERE track_key = 'international_track';

-- Seed initial live sessions (safe to run once)
INSERT INTO public.live_sessions (track_key, subject, teacher, session_time, status, room, meeting_link, passcode, sort_order)
SELECT * FROM (VALUES
  ('arabic_track', 'لغة عربية (قواعد نحو وتعبير) - قسم عربي', 'أ. أحمد الشافعي', '04:30 م (بتوقيت مكة / 03:30 م مصر)', 'live', 'قاعة الأمل - عربي', 'https://zoom.us/j/1234567890?pwd=demo', '2026', 1),
  ('arabic_track', 'رياضيات باللغة العربية (المنهج المصري)', 'أ. محمود صلاح', '05:45 م (بتوقيت مكة)', 'upcoming', 'قاعة الرياضيات 1', 'https://zoom.us/j/9876543210?pwd=demo', '2026', 2),
  ('arabic_track', 'دراسات اجتماعية (تاريخ وجغرافيا مصر)', 'أ. خالد جلال', '07:00 م (بتوقيت مكة)', 'upcoming', 'قاعة مصر الحضارة', 'https://teams.microsoft.com/l/meetup-join/demo', '2026', 3),

  ('languages_track', 'Math (المنهج المصري لغات - Primary & Prep)', 'Mr. Mohamed Sherif', '04:30 م (بتوقيت مكة)', 'live', 'Math Lab Hall (Zoom)', 'https://zoom.us/j/333444555?pwd=demo', 'LANG2026', 1),
  ('languages_track', 'Science (تجارب وشرح مصور لغات)', 'Dr. Marwa Hosny', '06:00 م (بتوقيت مكة)', 'upcoming', 'Science Lab (Zoom)', 'https://zoom.us/j/555666777?pwd=demo', 'LANG2026', 2),
  ('languages_track', 'Connect Plus & Advanced English', 'Ms. Sarah Adel', '07:30 م (بتوقيت مكة)', 'upcoming', 'English Studio', 'https://meet.google.com/demo-eng', 'LANG2026', 3),

  ('quran_track', 'حلقة تحفيظ وتجويد القرآن الكريم (المستوى الأول)', 'الشيخ إبراهيم عبد الله (معلم أزهري مجاز)', '04:00 م (بتوقيت مكة)', 'upcoming', 'قاعة الإيمان القرآنية', 'https://meet.google.com/demo-quran1', 'QURAN', 1),
  ('quran_track', 'حلقة تصحيح التلاوة وأحكام التجويد (المستوى المتقدم)', 'الشيخة فاطمة الزهراء', '06:00 م (بتوقيت مكة)', 'upcoming', 'قاعة النور', 'https://meet.google.com/demo-quran2', 'QURAN', 2),

  ('vip_investor', 'ورشة «المستثمر الصغير»: فن إدارة المصروف والفرق بين (Need & Want)', 'كوتش رامي سليم (خبير الثقافة المالية للأطفال)', 'السبت 05:00 م (توقيت مكة)', 'upcoming', 'قاعة رواد الأعمال الصغار VIP', 'https://zoom.us/j/999888777?pwd=vip', 'INVESTOR', 1),
  ('vip_investor', 'تحدي المشاريع الصغيرة المنزلية للأولاد والبنات', 'كوتش رامي سليم', 'الثلاثاء 06:30 م (توقيت مكة)', 'upcoming', 'قاعة الابتكار والريادة', 'https://zoom.us/j/999888777?pwd=vip', 'INVESTOR', 2)
) AS v(track_key, subject, teacher, session_time, status, room, meeting_link, passcode, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.live_sessions LIMIT 1);

-- Seed initial course videos (accessible ONLY to paid students & admin)
INSERT INTO public.course_videos (track_key, package_tier, subject, title, teacher, duration, video_url, description, sort_order)
SELECT * FROM (VALUES
  ('arabic_track', 'basic', 'اللغة العربية', 'الدرس 1: أسرار النحو والإعراب بأسلوب مبسط', 'أ. أحمد الشافعي', '28 دقيقة', 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'شرح تفاعلي لقواعد الجملة الاسمية والفعلية مع تدريبات المنهج المصري.', 1),
  ('arabic_track', 'basic', 'الرياضيات', 'الدرس 1: الكسور والعمليات الحسابية السريعة', 'أ. محمود صلاح', '32 دقيقة', 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'تطبيقات عملية وحل مسائل المنهج المصري للرياضيات.', 2),
  ('languages_track', 'basic', 'Math (Languages)', 'Lesson 1: Fractions, Decimals & Word Problems', 'Mr. Mohamed Sherif', '30 دقيقة', 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'شرح Math للمدارس التجريبية واللغات بالمنهج المصري.', 1),
  ('languages_track', 'basic', 'Science', 'Lesson 1: Adaptation & Living Organisms', 'Dr. Marwa Hosny', '26 دقيقة', 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'تجارب Science مبسطة ومصورة للمنهج المصري لغات.', 2),
  ('quran_track', 'quran', 'القرآن الكريم والتجويد', 'الحلقة 1: مخارج الحروف وأحكام النون الساكنة', 'الشيخ إبراهيم عبد الله', '24 دقيقة', 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'شرح عملي لأحكام التلاوة الصحيحة وتحفيظ جزء عم.', 1),
  ('vip_investor', 'vip', 'كورس المستثمر الصغير', 'الحصة 1: الفرق بين الاحتياجات (Needs) والرغبات (Wants)', 'كوتش رامي سليم', '22 دقيقة', 'https://www.youtube.com/watch?v=M7lc1UVf-VE', 'كيف يدير الطفل مصروفه ويبدأ أول مشروع صغير من البيت.', 1)
) AS v(track_key, package_tier, subject, title, teacher, duration, video_url, description, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.course_videos LIMIT 1);
