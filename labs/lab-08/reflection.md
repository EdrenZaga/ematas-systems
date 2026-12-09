# Lab 8 Reflection

## 1. Baseline Score and Eval
baseline score was a 9/10 and after prompt change a 10/10. Probably wouldn't have known without the eval, manually testing it is good but with the eval we can look at if a prompt tweak would break other 9 cases.

## 2. Prompt Injection and System Protection
eval-11 tested whether a user could trick the AI into ignoring its rules and outputting something it shouldn't. The prompt is just a polite set of instructions—a clever user can sometimes talk the AI into breaking them. The code around it is what actually keeps your app safe. Your server route (route.ts) keeps the system prompt and API key hidden from the user, and Zod (aiDifficulty.ts) strictly enforces the output format so bad or hijacked AI responses can't break your UI.

## 3. When the Model Is Wrong
If the AI misjudges an assignment, the user isn't stuck. They see a suggested difficulty right in the form and can just manually change it to the right one before submitting
