-- Study-Time Estimator Database Schema (Supabase Postgres)
-- Matches the normalized ERD in architecture/erd.md

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Courses owned by each signed-in student
CREATE TABLE IF NOT EXISTS public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  term_season text NOT NULL,
  term_year integer NOT NULL CHECK (term_year >= 2000 AND term_year <= 2100),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Assignments belonging to a course and owned by a user
CREATE TABLE IF NOT EXISTS public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  due_date date NOT NULL,
  material_density text NOT NULL CHECK (material_density IN ('Low', 'Medium', 'High')),
  estimated_hours numeric(6, 2) NOT NULL CHECK (estimated_hours > 0),
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Planned or completed study sessions belonging to an assignment
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  planned_date date NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Helpful indexes for ownership and foreign-key lookups
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses (user_id);
CREATE INDEX IF NOT EXISTS idx_assignments_user_id ON public.assignments (user_id);
CREATE INDEX IF NOT EXISTS idx_assignments_course_id ON public.assignments (course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_due_date ON public.assignments (due_date);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_id ON public.study_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_assignment_id ON public.study_sessions (assignment_id);
