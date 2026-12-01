# Lab 6: Row Level Security (RLS) Test

## Test Setup
- **Supabase Project / Date Tested:** `hfawzomlhsnagqqacwov` (2026-12-01)
- **User A:** `usera@test.com`
- **User B:** `userb@test.com`

---

## 1. User A Creates Data
Signed in as `usera@test.com` and created a course (`BMIS 101`) and an assignment (`BMIS Lab 4`) in the Study-Time Estimator UI.

- **Result:** The course and assignment saved to Supabase with User A's `user_id` and appeared in User A's workspace.

---

## 2. User B Isolation Check (`SELECT`) — RLS Enabled
Signed out of User A, signed in as `userb@test.com` with RLS enabled on all tables (`courses`, `assignments`, `study_sessions`).

- **Result:** User B saw an empty workspace (`Add your first assignment`) and could not view User A's course or assignment records.

---

## 3. Cross-User Write / Modify Check (`INSERT` / `UPDATE` / `DELETE`)
Verified with RLS policies (`auth.uid() = user_id`) enabled on `courses`, `assignments`, and `study_sessions`.

- **Result:** User B could not view, edit, or delete User A's records because User B's `auth.uid()` does not match User A's `user_id` on those rows.

---

## 4. Temporarily Disabling RLS (Proof of Database-Level Enforcement)
Temporarily disabled RLS on `public.assignments` via the Supabase SQL Editor, refreshed `http://localhost:3000` while signed in as `userb@test.com`, and then re-enabled RLS immediately.

- **Result (RLS Off):** User A's assignment (`BMIS Lab 4`) immediately appeared in User B's workspace.
- **Result (RLS Restored):** After re-enabling RLS on `public.assignments` and refreshing as `userb@test.com`, User A's rows disappeared again and User B returned to an isolated empty workspace.
