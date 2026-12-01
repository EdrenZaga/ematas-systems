-- Lab 6 SQL Queries for Study-Time Estimator
-- Run each query in the Supabase SQL Editor and paste the results below each query.

-- ============================================================================
-- Query 1: Every row in assignments, newest first
-- ============================================================================
SELECT
  id,
  user_id,
  course_id,
  title,
  due_date,
  material_density,
  estimated_hours,
  status,
  created_at
FROM public.assignments
ORDER BY created_at DESC;

-- Paste Supabase results for Query 1 below:
/*
Query 1 (6 rows):
id | user_id | course_id | title | due_date | material_density | estimated_hours | status | created_at
240afe90-b38e-4e6a-8768-9b86d1ae8c9d | aa7cf096-28a9-4c12-aacb-78c2a2af3877 | 59e48877-3b6e-4c0f-bb1a-ab42ca3e852f | BMIS Lab 4 | 2026-12-10 | Medium | 1.72 | Active | 2026-12-01 23:05:40.959514+00
b67ceb42-12a3-4d1c-88c6-f7371d20d99e | aa7cf096-28a9-4c12-aacb-78c2a2af3877 | 59e48877-3b6e-4c0f-bb1a-ab42ca3e852f | Lab 6 Database ERD and RLS Policies | 2026-12-03 | Medium | 2.50 | Active | 2026-12-01 22:50:41.548401+00
98dbf97a-93e0-47e1-a29b-45d358134492 | aa7cf096-28a9-4c12-aacb-78c2a2af3877 | 384dd4de-5a83-4ddf-8632-ee306946fb58 | Graph Traversal Problem Set 4 | 2026-12-05 | High | 4.00 | Active | 2026-12-01 22:50:41.548401+00
0f1ab861-b781-4973-8883-ac2c540edbfe | aa7cf096-28a9-4c12-aacb-78c2a2af3877 | fe38dd66-8fd4-4d44-be01-f9206c3f5e41 | Cellular Respiration Lab Report | 2026-12-07 | Medium | 3.00 | Active | 2026-12-01 22:50:41.548401+00
a8fdf931-a5d8-492e-99e8-8d6645e80a14 | aa7cf096-28a9-4c12-aacb-78c2a2af3877 | 5a6ac5a0-d969-4a47-a441-6347f4fd4c05 | AI Privacy Case Study Essay | 2026-12-13 | Low | 2.00 | Active | 2026-12-01 22:50:41.548401+00
1395885d-a7df-43c5-b0ce-0c43811bf134 | aa7cf096-28a9-4c12-aacb-78c2a2af3877 | fb63ec8b-9df5-4c8f-a12c-225e4cc00565 | Vector Calculus Practice Exam | 2026-11-30 | High | 3.50 | Completed | 2026-12-01 22:50:41.548401+00
*/


-- ============================================================================
-- Query 2: Incomplete (Active) assignments using a WHERE clause
-- ============================================================================
SELECT
  id,
  title,
  due_date,
  material_density,
  estimated_hours,
  status
FROM public.assignments
WHERE status <> 'Completed'
ORDER BY due_date ASC;

-- Paste Supabase results for Query 2 below:
/*
Query 2 (5 rows):
id | title | due_date | material_density | estimated_hours | status
b67ceb42-12a3-4d1c-88c6-f7371d20d99e | Lab 6 Database ERD and RLS Policies | 2026-12-03 | Medium | 2.50 | Active
98dbf97a-93e0-47e1-a29b-45d358134492 | Graph Traversal Problem Set 4 | 2026-12-05 | High | 4.00 | Active
0f1ab861-b781-4973-8883-ac2c540edbfe | Cellular Respiration Lab Report | 2026-12-07 | Medium | 3.00 | Active
240afe90-b38e-4e6a-8768-9b86d1ae8c9d | BMIS Lab 4 | 2026-12-10 | Medium | 1.72 | Active
a8fdf931-a5d8-492e-99e8-8d6645e80a14 | AI Privacy Case Study Essay | 2026-12-13 | Low | 2.00 | Active
*/


-- ============================================================================
-- Query 3: Assignments joined with their course details (JOIN across two tables)
-- ============================================================================
SELECT
  c.code AS course_code,
  c.name AS course_name,
  c.term_season,
  c.term_year,
  a.title AS assignment_title,
  a.due_date,
  a.material_density,
  a.estimated_hours,
  a.status
FROM public.assignments AS a
INNER JOIN public.courses AS c
  ON a.course_id = c.id
ORDER BY a.due_date ASC;

-- Paste Supabase results for Query 3 below:
/*
Query 3 (6 rows):
course_code | course_name | term_season | term_year | assignment_title | due_date | material_density | estimated_hours | status
MATH 258 | Calculus III | Fall | 2026 | Vector Calculus Practice Exam | 2026-11-30 | High | 3.50 | Completed
BMIS 301 | Systems Analysis and Design | Fall | 2026 | Lab 6 Database ERD and RLS Policies | 2026-12-03 | Medium | 2.50 | Active
CPSC 224 | Data Structures and Algorithms | Fall | 2026 | Graph Traversal Problem Set 4 | 2026-12-05 | High | 4.00 | Active
BIOL 205 | Cell Biology and Genetics | Fall | 2026 | Cellular Respiration Lab Report | 2026-12-07 | Medium | 3.00 | Active
BMIS 301 | Systems Analysis and Design | Fall | 2026 | BMIS Lab 4 | 2026-12-10 | Medium | 1.72 | Active
PHIL 101 | Ethics and Technology | Fall | 2026 | AI Privacy Case Study Essay | 2026-12-13 | Low | 2.00 | Active
*/


-- ============================================================================
-- Query 4: Total estimated study hours and assignment count per course (GROUP BY)
-- ============================================================================
SELECT
  c.code AS course_code,
  c.name AS course_name,
  COUNT(a.id) AS assignment_count,
  COALESCE(SUM(a.estimated_hours), 0) AS total_estimated_hours
FROM public.courses AS c
LEFT JOIN public.assignments AS a
  ON a.course_id = c.id
GROUP BY c.id, c.code, c.name
ORDER BY total_estimated_hours DESC, c.code ASC;

-- Paste Supabase results for Query 4 below:
/*
Query 4 (5 rows):
course_code | course_name | assignment_count | total_estimated_hours
BMIS 301 | Systems Analysis and Design | 2 | 4.22
CPSC 224 | Data Structures and Algorithms | 1 | 4.00
MATH 258 | Calculus III | 1 | 3.50
BIOL 205 | Cell Biology and Genetics | 1 | 3.00
PHIL 101 | Ethics and Technology | 1 | 2.00
*/


-- ============================================================================
-- Query 5: "How many total hours of studying do I have due in the next 7 days?"
-- ============================================================================
SELECT
  COUNT(*) AS assignments_due_next_7_days,
  COALESCE(SUM(estimated_hours), 0) AS total_hours_due_next_7_days
FROM public.assignments
WHERE status = 'Active'
  AND due_date >= CURRENT_DATE
  AND due_date <= CURRENT_DATE + INTERVAL '7 days';

-- Paste Supabase results for Query 5 below:
/*
Query 5 (1 row):
assignments_due_next_7_days | total_hours_due_next_7_days
3 | 9.50
*/
