# APEX

An AI fitness tracker: snap a meal and get calories and macros, log by voice, and get coached on your
form. AI runs on Mistral and Google Gemini through one shared server-side gateway.

**Status:** Stage 4 (landing page) on top of Stage 3 (AI layer). On top of sign-in, the AI gateway and checks (Stage 1) and core
tracking (Stage 2: targets, food and activity logs, dashboard, water, weight, sleep and mood,
export and account deletion), APEX now has:

- **Food Snap:** photograph a plate and get every dish with portion, calories and macros. A second
  model double-checks unsure readings. Photos are never stored.
- **Voice logging:** say what you ate and did, in English, Hindi or Hinglish. Only the text is sent.
- **Barcode scanning:** photograph a barcode or type its numbers; label data comes from
  Open Food Facts.
- **AI Coach** (`/app/coach`): a streamed chat that knows today's numbers. When it suggests logging
  food, activity or water, the suggestion is a card that saves only when you approve it. It
  remembers lasting facts, which you can see and delete.

Every AI suggestion opens a review screen first; nothing is saved without a tap.

**Landing page (Stage 4):** the home page is a scroll story around a 3D particle athlete
(three.js and React Three Fiber, generated in code, no model files). As you scroll it morphs into
a plate, sound bars, chat bubbles, a heat-mapped body and a squat skeleton, one per feature. A
flat poster drawn on the server shows first and stays for people who prefer reduced motion or whose
device cannot run WebGL. It also shows the real dashboard pieces filled with example data, privacy notes, an
FAQ, a generated share image, `sitemap.xml` and `robots.txt`.

## Stack

- Next.js 16 (App Router, Cache Components) with TypeScript
- Tailwind CSS 4 and shadcn/ui, themed in `src/app/globals.css`
- Supabase: Postgres with row level security, and Auth (email, magic link, Google)
- Mistral and Gemini through the Vercel AI SDK, behind one gateway in `src/lib/ai`
- Vitest for unit tests, GitHub Actions for CI, Vercel for hosting

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in your own keys
npm run dev
```

Open http://localhost:3000.

### One-time Supabase setup

1. Run `supabase/migrations/20261108000000_init.sql` in the Supabase SQL Editor, then
   `supabase/migrations/20261108000100_grants.sql` (newer projects need the explicit grants).
   Then run `supabase/migrations/20261108000200_daily_metrics.sql` (Stage 2: water, weight, sleep and
   mood). Until it is run, the Body page shows a setup notice and everything else keeps working.
   Then run `supabase/migrations/20261204000300_coach.sql` (Stage 3: coach chat and memories).
   Until it is run, the coach answers but does not remember anything.
2. Run `npm run test:rls` to prove users cannot see each other's data.
3. For Google sign-in, enable the Google provider in Supabase (Authentication, Providers) and add
   `http://localhost:3000/auth/callback` and your deployed URL to the redirect allow list.

## Scripts

| Command                | What it does                                |
| ---------------------- | ------------------------------------------- |
| `npm run dev`          | Start the dev server                        |
| `npm run build`        | Production build                            |
| `npm run lint`         | Lint with ESLint                            |
| `npm run typecheck`    | Type-check with TypeScript                  |
| `npm run format`       | Format with Prettier                        |
| `npm run format:check` | Check formatting                            |
| `npm test`             | Unit tests (Vitest)                         |
| `npm run test:rls`     | Security test against your Supabase project |
| `npm run test:ai`      | Live accuracy check against the real models |

## Project layout

```
src/app/            routes: (auth) pages, /app, /app/coach, /api/coach, /dev/ai, /style-guide
src/components/     ui/ (shadcn, APEX-styled), auth/, food/ (AI logging), coach/, landing/ (home page)
src/lib/            food-snap/ photos, voice/ spoken logs, barcode/ products, coach/ chat logic,
                    landing/ particle shapes and scroll story
src/lib/auth/       sign-in helpers, validation, current-user lookup
src/lib/ai/         the AI gateway: routing, fallback, daily limits, usage log
src/lib/supabase/   server, admin and proxy clients
src/proxy.ts        refreshes the session and guards /app and /dev
supabase/           database migrations
scripts/            test-rls.mjs
design/             reference mockup (apex-mockup.html), not part of the app
```

## The AI gateway

Every AI call goes through `getGateway()` from `src/lib/ai`. Each task (`chat`, `plan`,
`food-vision`, `food-verify`, `food-text`, `insight-report`, `quick`) has a route of one Mistral and
one Gemini model. If the first model fails, the next one answers (for streamed chat, only if it
fails before saying anything). Calls are capped per user per 24 hours, with tighter caps for photos
(20), voice logs (50) and coach messages (50), and logged in the `ai_usage` table. Change models with
the `AI_MODEL_*` variables and limits with the `AI_DAILY_*` variables in `.env.example`.

Open `/dev/ai` (signed in, local or with `ENABLE_DEV_PAGES=true`) to check that both providers answer.

## Environment variables

See `.env.example`. Secrets live in `.env.local`, which is git-ignored. The Supabase service key and the
AI keys are server-only and must never be used in browser code.
