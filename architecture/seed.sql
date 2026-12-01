-- Seed Data for Study-Time Estimator (5 rows per table)
-- Prerequisite: Sign up at least one user in Supabase Authentication so auth.users is non-empty,
-- or replace v_user_id with a specific UUID from auth.users.

DO $$
DECLARE
  v_user_id uuid;

  c_bmis uuid := gen_random_uuid();
  c_cpsc uuid := gen_random_uuid();
  c_biol uuid := gen_random_uuid();
  c_phil uuid := gen_random_uuid();
  c_math uuid := gen_random_uuid();

  a_erd uuid := gen_random_uuid();
  a_algo uuid := gen_random_uuid();
  a_bio uuid := gen_random_uuid();
  a_ethics uuid := gen_random_uuid();
  a_calc uuid := gen_random_uuid();
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No user found in auth.users. Create a test user in Supabase Auth first.';
  END IF;

  -- 5 Courses
  INSERT INTO public.courses (id, user_id, name, code, term_season, term_year) VALUES
    (c_bmis, v_user_id, 'Systems Analysis and Design', 'BMIS 301', 'Fall', 2026),
    (c_cpsc, v_user_id, 'Data Structures and Algorithms', 'CPSC 224', 'Fall', 2026),
    (c_biol, v_user_id, 'Cell Biology and Genetics', 'BIOL 205', 'Fall', 2026),
    (c_phil, v_user_id, 'Ethics and Technology', 'PHIL 101', 'Fall', 2026),
    (c_math, v_user_id, 'Calculus III', 'MATH 258', 'Fall', 2026);

  -- 5 Assignments (dates relative to CURRENT_DATE so 7-day queries always return sample rows)
  INSERT INTO public.assignments (
    id, user_id, course_id, title, due_date, material_density, estimated_hours, status
  ) VALUES
    (a_erd, v_user_id, c_bmis, 'Lab 6 Database ERD and RLS Policies', CURRENT_DATE + 2, 'Medium', 2.50, 'Active'),
    (a_algo, v_user_id, c_cpsc, 'Graph Traversal Problem Set 4', CURRENT_DATE + 4, 'High', 4.00, 'Active'),
    (a_bio, v_user_id, c_biol, 'Cellular Respiration Lab Report', CURRENT_DATE + 6, 'Medium', 3.00, 'Active'),
    (a_ethics, v_user_id, c_phil, 'AI Privacy Case Study Essay', CURRENT_DATE + 12, 'Low', 2.00, 'Active'),
    (a_calc, v_user_id, c_math, 'Vector Calculus Practice Exam', CURRENT_DATE - 1, 'High', 3.50, 'Completed');

  -- 5 Study Sessions
  INSERT INTO public.study_sessions (
    user_id, assignment_id, planned_date, duration_minutes, completed
  ) VALUES
    (v_user_id, a_erd, CURRENT_DATE, 50, true),
    (v_user_id, a_erd, CURRENT_DATE + 1, 60, false),
    (v_user_id, a_algo, CURRENT_DATE + 1, 90, false),
    (v_user_id, a_bio, CURRENT_DATE + 3, 75, false),
    (v_user_id, a_calc, CURRENT_DATE - 2, 180, true);
END $$;
