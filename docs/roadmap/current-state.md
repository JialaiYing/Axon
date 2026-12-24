# Axon — Current State

**Snapshot date:** December 24, 2026
**Purpose:** Factual description of the app as it exists right now — no plans, no opinions. If something here contradicts `CLAUDE.md`, `README.md`, or any other doc, **this file wins**; it was written by re-reading the actual source, not carried forward from older docs.

---

## 1. What Axon is, today

A single-user study productivity web app: Kanban-style objective board, calendar, Pomodoro-style focus timers, goals, analytics, an XP/rank progression system, and a 3D city that grows from finished work. Runs as a Next.js app with `localStorage` as the primary data store and Supabase for auth + cross-device sync.

**Not yet deployed publicly.** Version `0.1.0`. No live URL exists yet (per `README.md`).

## 2. Tech stack

- Next.js 15.5 (App Router), React 18, TypeScript 5.6
- Tailwind CSS v4, Radix UI primitives, CVA, clsx/tailwind-merge
- Framer Motion, GSAP, Lenis (scroll)
- Three.js (the city), OGL (landing button)
- @dnd-kit (drag-and-drop for Kanban + Calendar)
- React Hook Form + Zod
- Recharts
- Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- lucide-react icons

Path alias: `@/*` → `./src/*`.

## 3. Routes

**App routes (6, all behind auth):** `/dashboard` (Home), `/kanban` (Board), `/calendar`, `/pomodoro` (Focus), `/analytics` (Progress), `/settings`. Old links to `/goals`, `/rank` and `/flashcards` redirect.

**Marketing/legal (5, public):** `/` (landing, always dark regardless of stored theme), `/login`, `/faq`, `/privacy`, `/terms`.

## 4. Auth & persistence model — corrected

**Supabase auth is mandatory, not optional.** `src/components/auth/require-auth.tsx` wraps every `(app)` route and does this unconditionally:

```11:28:src/components/auth/require-auth.tsx
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading, configured } = useAuth();
  ...
    if (!configured || !user) {
      setAllowed(false);
      const next = encodeURIComponent(pathname || "/dashboard");
      router.replace(`/login?next=${next}`);
      return;
    }
```

If Supabase env vars are missing (`configured === false`) **or** the visitor isn't signed in, they are redirected to `/login` — there is no offline-only/guest mode today. This was introduced in commit `cc60fad "acc now required to use dashboard"`. Older docs (`CLAUDE.md`, parts of `README.md`) describing "offline by default, optional sync" describe a state the app no longer has.

Once signed in, data still lives primarily in `localStorage` (via `useLocalStorage`, `src/hooks/use-local-storage.ts`), with a debounced push (1.2s) to Supabase and a periodic pull (60s) reconciled last-write-wins on `updatedAt` (`src/lib/sync/engine.ts`). Full sync pulls before it pushes, and a push skips anything the server has a newer copy of. XP is the exception: both copies are combined and the higher totals kept (`src/lib/progress/state.ts`).

Automated tests (`npm test`, Vitest) cover sync, focus session logging, task XP, today's list, streaks and the city (`src/lib/city/` and `src/components/city/`). Nothing else has tests yet.

**Store keys (localStorage):**
- `axon:kanban:objectives` — Kanban + Calendar objectives
- `axon:city:buildings`, one row per reward, never edited
- `axon:pomodoro:timers`, `axon:pomodoro:sessions`
- `axon:goals`, `axon:goals:history`, `axon:goals:meta`
- `axon:progress:v1` — XP/level/rank/longest streak. The current streak is worked out from sessions (`src/lib/progress/streak.ts`), and allows 2 rest days in any 7
- Device-local, not synced: calendar view mode, chosen city and light (`axon:city:look`), buildings already shown (`axon:city:shown`).

## 5. Design system

Two visual scopes sharing one token set, switched via `html[data-scope]`:

- **Marketing** (`/`, `/login`, `/faq`, `/privacy`, `/terms`): Instrument Sans (UI/body), Sansation (display), Fragment Mono (data). Radii 8–20px, pill = full.
- **Dashboard** (`(app)/*`): Inter (UI + display), JetBrains Mono (data). Radii flattened to 3–8px, pill = 3px. Sharper, denser, Linear-adjacent.

Color system: near-black neutral scale (not blue-tinted), single steel-blue accent (`#5b8def` dark / `#4a7fd4` light), semantic success/warning/danger tokens. Full token table lives in `src/app/globals.css` — treat that file as the source of truth for exact hex values, not this doc.

Dark is default; light mode is a Settings toggle for the `(app)` shell only — the landing page always forces dark.

## 6. Feature inventory (as built today)

| Domain | What exists now |
|---|---|
| **Home** | The 3D city, with greeting, streak, focus minutes, rank, city picker, full screen and Start focus on it. Below: one list of today's tasks (ticking one finishes it and builds it) and goals. |
| **Board** | Page titled "Board" in header and nav (route remains `/kanban`). Three columns (To Go Queue / In Progress / Finished). Cards support subtasks, attachments, dependencies, recurrence (daily/weekly/monthly), a free-text "subject" field (suggestions only), and a **subject-owned left accent** via `colorForSubject()` (same mapping as Calendar + Analytics; no per-objective color picker). Priority (low/medium/high/urgent) shown as a colored dot. 7-day soft-delete recycle bin. |
| **Calendar** | Month/week/day views, Agenda + Unscheduled side rail, drag-and-drop scheduling (drop always lands at 9:00, no pointer-time snapping), ICS export. No external calendar sync (Google/Outlook) exists. |
| **Focus** | One timer at a time, in front of the city. The building it will earn goes up as it runs. Work and break lengths come from Settings (25/5/15, long break every 4). When time runs out the panel offers a break, skipping it, or stopping. Starting a session elsewhere replaces the timer. Full screen available. |
| **Progress** | Rank first (level, XP, palettes, all ranks), then focus and task charts: trend, completion, streak heatmap, and more behind a toggle. |
| **Goals** | On Home. 3 tasks today and 15 this week, counted from real work, plus personal goals counted by hand. Past periods are still saved but not shown. |
| **Rank rules** | 10 named ranks × 3 tiers each (Novice → Polymath), 30 levels total. XP from: completing an objective (priority-weighted 25/50/85/130, up to +25% early-completion bonus, up to +50% streak bonus), a focus session (`max(8, minutes × 1.2)`), and a flat +15/day activity bonus. Cosmetic unlocks: dark-only app palettes — starters at L1 (Axon, Tokyo Night, Nord); gated Everforest L3 / Gruvbox L7 / Rosé Pine L13. Unlock ≠ auto-equip; equip in Settings → Appearance. Specs: `theme-palettes.md`. |
| **Settings** | Single-file page: Profile, Appearance (light/dark + unlocked dark palette picker), Data & privacy (sync status, delete account), Focus Mode toggle, Notifications, Homepage link. Explanatory body copy under blocks cut to essentials (M1). |

## 7. Security & deploy posture

Already documented and current — see `docs/security-audit.md` (rate limiting, sanitization, RLS, CSP/security headers — last updated July 21, 2026) and `docs/deploy-checklist.md` (what must happen before a real production deploy) and `docs/supabase-setup.md` (schema + RLS setup walkthrough). Nothing in this roadmap folder changes those; they're kept as-is.

## 8. Git history context

The project has been through many internal polish passes (dark/light theme sweeps, aesthetics passes, the mandatory-auth change, security hardening) but **has never been deployed to a public URL**. This matters for how the plan in `product-requirements.md` should be read — see `opinions.md`.
