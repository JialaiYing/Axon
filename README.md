# Axon

A **study productivity dashboard** for students who struggle with distraction and consistency — with **required Supabase auth + sync**, dark/light themes, Focus Mode, and gamified unlockable backgrounds.

> **Live Demo:** _Not yet deployed._ Once hosted (e.g. on Vercel), add the link here: `https://your-deployment-url.vercel.app`

---

## Key Features

* **Home:** A 3D city that grows from finished work, today's tasks, and goals. 14 cities to pick from.
* **Board:** Tasks with drag-and-drop, priorities, recycle bin, recurrence and dependencies.
* **Calendar:** Month/week/day scheduling + agenda panel.
* **Focus:** A timer with breaks. The building you're earning goes up as it runs.
* **Progress:** Rank, XP and charts of your focus time and tasks.
* **Auth (required):** Dedicated [`/login`](src/app/login) page. Create an account (email or Google via Supabase) to use the dashboard — guest / anonymous access is not available.
* **Themes:** Dark and light modes in Settings.
* **Legal:** [`/terms`](src/app/terms) and [`/privacy`](src/app/privacy).
* **Security:** Rate-limited auth APIs, input sanitization, RLS on cloud tables, CSP + security response headers — see [`docs/security-audit.md`](docs/security-audit.md).

---

## Tech Stack

- **Next.js 15** (App Router) · **React 18** · **TypeScript**
- **Tailwind CSS v4** · Radix UI · Framer Motion · GSAP / Lenis
- **Supabase** (required auth + sync) · **Recharts** · **dnd-kit**
- **Three.js** for the city

---

## Getting Started

### Prerequisites

- Node.js `v18.17+` and npm `v9+`
- A Supabase project (auth + sync are required to use the dashboard)

### Install

```bash
git clone https://github.com/<your-username>/axon.git
cd axon
npm install
```

### Environment variables

Copy [`.env.example`](.env.example) to `.env.local` and fill in your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
NEXT_PUBLIC_SITE_URL=https://your-deployment-url.vercel.app
SUPABASE_SERVICE_ROLE_KEY=  # server-only; enables Settings → Delete account
```

- The **anon key is public by design** (browser clients). Never put the **service role** key in `NEXT_PUBLIC_*` or commit `.env.local` (gitignored).
- Without the public Supabase vars, sign-in is unavailable and the dashboard redirects to `/login`.
- Schema + RLS: [`supabase/schema.sql`](supabase/schema.sql) and [`docs/supabase-setup.md`](docs/supabase-setup.md).
- Before a public deploy: [`docs/deploy-checklist.md`](docs/deploy-checklist.md).

### Run

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). Use **Sign up** / **Login** → `/login`, then open the dashboard after authenticating.

---

## Core workflows

1. **Sign up / login** — create an account with a display name for greetings (required before using the app).
2. **Home** — tick off a task and watch it go up in your city.
3. **Board and Calendar** — plan tasks and give them a time.
4. **Focus** — pick a task and start the timer.
5. **Settings** — theme, palettes, timer lengths, privacy.

---

## Architecture

- `src/app` — routes (`/`, `/login`, `/terms`, `/privacy`, `(app)/*`, `api/auth/*`)
- `src/components` — UI, layout, landing, features, auth
- `src/hooks` — domain hooks on `use-local-storage`
- `src/lib/security` — rate limit + sanitize helpers
- `src/lib/palettes` — unlockable dark palette catalog
- `docs/security-audit.md` — latest security review

App routes under `(app)` are gated by `RequireAuth` — unauthenticated visitors are redirected to `/login`.

---

## Project status

- [x] Core study features (Board, Calendar, Focus, Progress, Goals, XP)
- [x] Focus Mode + session summary
- [x] A 3D city that grows from finished work (`docs/roadmap/city.md`)
- [x] Required Supabase auth/sync with RLS
- [x] Login page, dark/light theme, personal goals, unlockable backgrounds
- [x] Terms, Privacy, security hardening (rate limits, sanitization, audit doc)

### Exploring next

- [ ] Data import/export (JSON backup)
- [ ] Edge/KV-backed rate limiting for multi-region deploys
- [ ] Account deletion self-serve flow

---

## Contributing

Issues and PRs welcome. Read [`docs/security-audit.md`](docs/security-audit.md) before changing auth or sync paths.
