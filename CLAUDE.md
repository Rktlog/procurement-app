# CLAUDE.md

Rocket Logistics ops app for Seaga, 2PRE and Metro Baby. React + Vite on Vercel, Supabase behind it.

**Read `docs/GUIDE.md` before changing anything.** It covers how the app is built, each company's rules, and how a change goes live. (Same text as the Doc "Rocket Logistics app: build and change guide": https://claude.ai/artifact/7bLmf4yAbJsBmdBfUJ2Dzf. If they differ, ask which is newer.)

## Rules
- Work on a new branch from fresh `main` and open a pull request. Never push to `main`. Never merge your own pull request.
- Never write to DEAR/Cin7. Reads only, unless a person asks for a specific write.
- Never put a secret, key or password in code, a pull request or a doc. The public key in `src/supabaseClient.js` is meant to be public.
- Each company has its own rules (menu, shipping source, store). Check `src/app/navigation.js` and the `businesses` table before changing anything shared. Do not break the other companies.
- Hidden screens (`hidden: true` in `navigation.js`) stay hidden unless asked.
- Plain English in the UI. No em dashes.
- Check the change builds (`npm run build`) and say plainly what you could not test in a browser.

## Supabase
Edge functions and SQL are not in this repo. Copies live in the private repo `Rktlog/rocket-supabase`. Any function or SQL change must be committed there in the same step as it is deployed. Release order: SQL, then functions, then merge the app change here.
