# Lab 7: Preview Deploys & Rollback

## Production URL
https://ematas-systems.vercel.app/

## Preview Deploy URL (`test-preview-deploy`)
https://ematas-systems-git-test-preview-deploy-edrenzaga.vercel.app/

## What Change I Tested
Added ` (Preview Test)` to the UI header in `app/src/components/StudyWorkspace.tsx` on branch `test-preview-deploy`, verified it on the Vercel preview URL, then merged PR #1 into `main`.

## Vercel Instant Rollback Steps & Verification
In Vercel Deployments, rolled back production from `e7c8e65` (Merge pull request #1) to `771de57` (Lab 7: fix test for green CI check) using Instant Rollback and confirmed the production header reverted to `Study-Time Estimator`.
