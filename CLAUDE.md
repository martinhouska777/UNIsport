# UNIsport — Project Rules (permanent, non-negotiable)

A white-label university fitness PWA. These rules apply to EVERYTHING in this repo.

## 1. Colors come from CSS variables ONLY
- Never hardcode a hex color inside a component (no `#A51C30`, no `bg-[#...]`, no
  Tailwind palette colors like `bg-red-500` for brand surfaces).
- All color comes from design tokens exposed as CSS variables and Tailwind utilities
  (`bg-background`, `bg-surface`, `bg-surface-2`, `border-border`, `text-text`,
  `text-muted`, `bg-primary`, `text-primary-contrast`, `bg-accent`, `text-success`,
  `text-warn`, `text-danger`).
- Exception: per-entity *content* colors (e.g. a house's identity colors) may live in
  DATA files and be applied via inline style — never hardcoded inside a component.
- This is the core of the white-label system. It is non-negotiable.

## 2. Two zones
- **Zone 1 (pre-login):** neutral brand only. NO university colors here.
  One exception (owner, 2026-10-08): a team invite (`/join/<code>`) and the sign-in
  reached from it (`/login?next=/join/<code>`) wear that team's Varsity look and
  rowing mark — the link already says whose team it is (`components/join/TeamDoor.tsx`).
  The invite link's preview picture does too (`public/og-team.png`, 2026-10-11).
- **Zone 2 (post-login):** a single university's theme, loaded at RUNTIME from data.
- Themes live as DATA (see `lib/themes.ts`). Adding a new school later = adding a data
  entry, NOT writing new code or new components.

## 3. Commit after every working step
- After each working step, make a git commit with a clear message so any step can be
  rolled back. Tell the product owner each time a commit is made.
- GitHub remote IS connected: https://github.com/martinhouska777/UNIsport (branch `main`).
  Push after each step so Vercel auto-deploys.

## 3b. Apply every database change yourself (owner, 2026-12-04)
- A new or changed `db/*.sql` file is run on the live database in the same pass as the code,
  never handed to the owner to run: `DATABASE_URL` from `.env.local` with the `pg` package
  (install it in the scratchpad if `node_modules` lacks it), then check the tables, policies
  and functions are there. The owner: "YOU RUN IT", "ALWAYS APPLY THE DATABASES FROM NOW".

## 4. Build in small slices
- After each slice: STOP, explain in plain English what was built and how to look at
  it in the browser, and WAIT for the owner's review before continuing.
- Narrowed 2026-09-27: once the owner has given the direction for a list of changes, do the
  whole list, then report. Stop before a new feature or a new look (`NO-SLOP.md` 19).

## 5. Do not add features that weren't asked for
- The product owner does not read code and reviews by using the running app.
- Explain things in plain English. Keep each step small enough to review.

## 6. Stack (for reference)
- Next.js (App Router, v16) + React 19. Run locally with `npm run dev` (port 3000).
- Tailwind CSS v4, driven by CSS variables via `@theme inline` in `app/globals.css`.
- PWA via Next.js built-in manifest + a service worker (the classic `next-pwa` plugin
  is not compatible with Next 16 / Turbopack, so we use the supported built-in path;
  the user-facing result — an installable app — is the same).
- Database (Supabase) and real login come LATER. Not wired up yet.

## 7. Project map (current state)
- **Data is the source of truth.** All option lists / content live in `lib/*.ts`, never
  hardcoded in components:
  - `lib/themes.ts` — university themes (Harvard = dark, crimson `--primary`, gold `--accent`).
  - `lib/gyms.ts` — gyms (3 main + 12 houses) with equipment, ratings, per-house colors.
  - `lib/onboarding.ts` — every onboarding option list + the `OnboardingProfile` type, plus
    `freshmanClassYear` (the SINGLE value that decides Yard dorms vs the 12 houses).
- **Routes** (`app/`):
  - `/` — Zone 1 landing + temporary demo login.
  - `/onboarding` — 9-step flow (after login, before tabs). Logic in
    `components/onboarding/OnboardingFlow.tsx`; shared chrome in `OnboardingShell.tsx`;
    reusable `SearchableDropdown.tsx` + `controls.tsx`.
  - `app/(app)/` — Zone 2 tab shell with bottom nav: `gyms` (list), `gyms/[slug]`
    (profile), `match`, `messages`, `profile` (all but gyms are placeholders).
- **Temporary fakes** (until Supabase): login + onboarding state in
  `components/AppState.tsx` (localStorage). Replay onboarding from the Profile tab.
- **`db/schema.sql`** — planned tables, NOT connected.
- **The iPhone app** (2026-11-08): `ios/` is a Capacitor shell that opens the live
  getunisport.com/match (`capacitor.config.ts`), so a push to `main` updates it too.
  Icon and launch screen come from `node mockups/logo/_icons.mjs --ios`. Built on a
  Mac or a cloud Mac only; after changing `capacitor.config.ts` run `npx cap sync ios`.
- **Varsity groups and leaderboards** (2026-12-04): a coach or captain makes groups in
  Console, Settings, Groups (`components/varsity/groups/GroupsSetup.tsx`, one row per team
  in `varsity_groups`); athletes open Profile, Leaderboards (People | Groups, week or month,
  distance or time). A new session pushes the rest of your group (`group_log`). Teammates read
  each other's logs. All of it is in `db/varsity_groups_2026-12-04.sql` (applied 2026-12-04).
- **Each team has its own plan** (2026-12-04): plan blocks, sessions, lineups, race results,
  results, days out, crew videos and telemetry carry `team_id`, which the database fills from the
  signed-in person's team (`varsity_my_team()`); day keys are unique per team, you read only your
  team's rows and only your team's coach writes (`db/varsity_team_scope_2026-12-04.sql`, applied
  2026-12-04). An upsert on those tables conflicts on `team_id,day_key`, never `day_key` alone.
- **Erg tests off the team's sheets** (2026-12-08): a session the team has results on is a board
  on the Team tab even when it isn't switched to Team board, and a water session whose results
  all came off an erg monitor is an erg board (`lib/varsity/teamBoard.ts`). Someone not on the
  team yet has their sheet rows under a stand-in id starting `ae6c0000-`; joining, or setting that
  name, moves them onto the account (`varsity_claim_sheet_results`,
  `db/varsity_erg_tests_2026-12-08.sql`, applied 2026-12-08).
- After a UI change, verify in a browser (the owner reviews visually), and keep the
  `text-base`/16px rule on inputs so phones don't auto-zoom.

## 8. How the owner hands over new work
- **New design** → drop the mockup file(s) anywhere under `/mockups`, then say so in chat.
  Mockups are for layout/spacing/hierarchy ONLY; their hardcoded colors are never copied —
  everything maps to theme variables (rule 1).
- **New permanent rule** → add it to THIS file (`CLAUDE.md`).
- **A correction to how something looks, reads or behaves** → a line in `NO-SLOP.md`, the
  same day, in the same commit as the fix (rule 10).
- **A one-off task** → just describe it in chat.

## 9. No explaining text, no dots between words (owner, 2026-10-11)
- No line under a button, title or field saying what it does, what just happened
  or how to use the screen. Confirmations are a word and a tick ("✓ Uploaded").
  Empty screens say only what is empty ("No favourites yet.").
- No captions repeating what is on screen ("3 selected", "of 26", "Top 12").
- Never join words with a middle dot "·". Never write "squad", say "team".
  Instead of a dot: a comma between words ("Adams, 2027"), a plain space for a
  day or a type and its part ("Tue AM", "Erg UT2"), and `GAP` from `lib/gap.ts`
  (a wider space) between figures ("18:42  5,000 m"), where a comma would read
  as part of the number.
- Kept: a warning before something is deleted for good, an error you can act on.
- The full rule is global: `C:\Users\marti\.claude\CLAUDE.md`.

## 10. The "AI slop" list: loaded below, add to it every time
- `NO-SLOP.md` is everything the owner has seen, called out and had changed (2026-10-11,
  built from every chat since 12 Sep). It loads with this file. Don't build any of it again.
- Every correction the owner gives about how something looks, reads or behaves goes into it
  the same day, in the same commit as the fix: the rule, the owner's words, the date.

@NO-SLOP.md

<!-- The note below is from the Next.js scaffolder and is worth keeping. -->
@AGENTS.md
