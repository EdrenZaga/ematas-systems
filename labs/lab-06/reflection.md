# Lab 6 Reflection

## 1. What did normalization change in your design, and what problem would it have caused later?
Normalization caught that storing `term` as a single text column (like "Fall 2026") broke 1NF because it combined two separate values. Splitting it into `term_season` and `term_year` fixes that so I can filter by year or sort terms chronologically instead of alphabetically, which would have mixed up semesters and years later. I also kept `user_id` on `assignments` and `study_sessions` even though it creates a 3NF transitive dependency, because Supabase RLS needs to check row ownership directly on each table.

## 2. What could user B see with RLS off? Why does hiding a button in the interface not protect data?
When I temporarily disabled RLS on the `assignments` table and refreshed as `userb@test.com`, User A's assignments showed up in User B's workspace. Hiding a button or record in the UI does not protect data because the browser still talks to Supabase directly—anyone can open DevTools, grab the endpoint and publishable key, and send their own API requests to read or modify rows. Access control has to be enforced at the database level with RLS.

## 3. Which file holds your secret keys, and how do you know it is not on GitHub?
My Supabase credentials (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`) are stored in `app/.env.local`, and my database password is saved outside the repo. I know `app/.env.local` is not on GitHub because it is listed in `app/.gitignore` (verified with `git check-ignore` and `git status`), and I checked the `app/` folder on github.com after pushing to confirm `.env.local` is not there.
