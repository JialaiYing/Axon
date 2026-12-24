# Axon Project Reference

> A local-first-storage study productivity dashboard that requires a Supabase account to use. This file helps AI assistants understand the project structure without deep exploration.

## Project Overview

**Axon** is a distraction-free command center for students to manage their study productivity:
- Task/objective management (Kanban board)
- Calendar scheduling with drag-and-drop
- Pomodoro focus timers
- A 3D city that grows from finished work
- Analytics and goal tracking
- XP/rank gamification system

**Key principle:** Data is stored locally (`localStorage`) under the hood, but a Supabase account is **required** to use the app at all — `RequireAuth` (`src/components/auth/require-auth.tsx`) blocks every `(app)` route until a session exists. There is no offline-only/guest mode today.

**Current version:** v0.1.0

**Note:** Some parts of the README still describe an offline-optional app — that's outdated. Supabase auth is mandatory; see `docs/roadmap/current-state.md` for the corrected, currently-accurate picture of the whole app.

---

## Directory Structure

```
src/
├── app/                          # Next.js App Router
│   ├── layout.tsx               # Root layout + AppProviders
│   ├── page.tsx                 # Landing page (/)
│   └── (app)/                   # Route group with DashboardShell
│       ├── layout.tsx
│       ├── dashboard/page.tsx
│       ├── kanban/page.tsx
│       ├── calendar/page.tsx
│       ├── pomodoro/page.tsx
│       ├── analytics/page.tsx
│       └── settings/page.tsx
├── components/
│   ├── ui/                      # Radix-based primitives (Button, Card, Dialog, Panel, etc.)
│   ├── layout/                  # DashboardShell, sidebar, header, notifications
│   ├── auth/                    # AuthProvider, AuthForm, ProfileMenu
│   ├── sync/                    # SyncProvider for cloud sync
│   ├── providers/               # AppProviders (Auth + Sync stack)
│   ├── home/                    # Home (/dashboard): city, today's tasks, goals
│   ├── city/                    # CityView (3D), CityScene (flat fallback), engine/
│   ├── kanban/                  # Objective board, cards, dialogs
│   ├── calendar/                # Month/week/day views
│   ├── pomodoro/                # Focus: timer panel over the city, dialogs
│   ├── analytics/               # Charts on Progress (/analytics)
│   ├── rank/                    # Rank section on Progress
│   └── landing/                 # Marketing page sections
├── hooks/
│   ├── use-local-storage.ts     # Core persistence abstraction (pub/sub, cross-tab)
│   ├── use-objectives.ts        # Kanban + calendar objectives (key: axon:kanban:objectives)
│   ├── use-city.ts              # The city worked out from saved rewards
│   ├── use-city-look.ts         # Chosen city and light (device-local only)
│   ├── use-city-site.ts         # The building the running timer is putting up
│   ├── use-goals.ts             # Goals with history and metadata
│   ├── use-pomodoro-timers.ts   # Active timers (key: axon:pomodoro:timers)
│   ├── use-pomodoro-sessions.ts # Session history (key: axon:pomodoro:sessions)
│   ├── use-calendar-state.ts    # Calendar view prefs (device-local only)
│   ├── use-notifications.ts     # Browser notifications
│   ├── use-user-stats.ts        # Computed stats (XP, streaks, rank)
│   └── use-objectives.ts        # ← Core data hook (used by Kanban + Calendar)
├── lib/
│   ├── progress/                # XP system
│   │   ├── xp-rules.ts          # Deterministic XP rewards
│   │   ├── xp-curve.ts          # Level curve math
│   │   ├── ranks.ts             # Rank thresholds
│   │   ├── streak.ts            # Streak logic
│   │   ├── productivity.ts       # Productivity index
│   │   ├── store.ts             # Singleton XP store (key: axon:progress:v1)
│   │   └── today.ts             # Today's XP data
│   ├── sync/                    # Cloud sync engine
│   │   ├── collections.ts       # localStorage ↔ Supabase table mappings
│   │   ├── engine.ts            # Push/pull/merge logic (last-write-wins)
│   │   └── sync-provider.tsx    # React context with debounced push, periodic pull
│   ├── supabase/
│   │   └── client.ts            # Singleton browser client, isSupabaseConfigured()
│   ├── city/                    # City rules, rewards and saving (see docs/roadmap/city.md)
│   ├── calendar/
│   │   ├── ics.ts               # ICS export
│   │   └── calendar-utils.ts    # Date/time helpers
│   ├── kanban-utils.ts
│   ├── pomodoro-utils.ts
│   ├── goals-utils.ts
│   ├── time.ts                  # Duration, formatting
│   └── constants/
│       └── kanban-constants.ts  # Column order, default values
├── types/
│   └── index.ts                 # All domain types (Objective, PomodoroSession, Goal, etc.)
└── constants/
    └── navigation.ts            # Navigation config
```

---

## Core Architecture Patterns

### 1. Local-First Persistence Boundary

**`useLocalStorage`** (`src/hooks/use-local-storage.ts`) is the single persistence abstraction:
- Pub/sub for in-tab component sync
- `storage` event listener for cross-tab sync
- Imperative `writeLocalStorage` / `readLocalStorage` for module access
- Sync engine subscribes to `subscribeLocalStorageWrites` for debounced push

**Key stores:**
- `axon:kanban:objectives` — Core objective data (Kanban + Calendar)
- `axon:pomodoro:timers` — Active timer instances
- `axon:pomodoro:sessions` — Historical sessions
- `axon:goals` — Daily/weekly goal targets
- `axon:goals:history` — Closed-period goal data
- `axon:goals:meta` — Singleton: current period keys
- `axon:progress:v1` — Singleton: XP, level, rank, streaks, productivity
- `axon:city:buildings` — City rewards, append-only (see `docs/roadmap/city.md`)

### 2. Domain Hooks Pattern

One hook per domain sitting on `useLocalStorage`:
```typescript
// Example: use-objectives.ts
const [objectives, setObjectives] = useState<Objective[]>(() => 
  readLocalStorage('axon:kanban:objectives', [])
);

// Returns: {objectives, addObjective, updateObjective, deleteObjective, ...}
```

These hooks are the **API** for feature components. Business logic lives here, not in components.

### 3. Single Source of Truth

- **Objectives store serves both Kanban and Calendar** — `showOnKanban` flag filters visibility
- **Progress/XP reads from pomodoro sessions + objective completions** — computed deterministically
- **Goals auto-update from real session/completion data** — no mock data

### 4. Auth + Sync Provider Tree

```
<html data-theme="dark">
  <body>
    <AppProviders>               (src/components/providers/app-providers.tsx)
      <AuthProvider>             (Auth context: session, signIn, signUp, signOut)
        <SyncProvider>           (Cloud sync: push on writes, pull periodically)
          {children}
        </SyncProvider>
      </AuthProvider>
    </AppProviders>
  </body>
</html>
```

**Sync behavior:**
- Full sync on sign-in (pulls, then pushes)
- Debounced push (1.2s delay) after writes to synced keys
- Pull every 60s when tab is visible
- Full sync on reconnect
- Account switch clears local synced data before pull (prevents cross-account contamination)

**Device-local prefs (not synced):**
- Calendar view mode (month/week/day)
- Chosen city and light

### 5. Page Structure (Thin Pages, Fat Components)

Each page is a thin wrapper importing one feature component:
```typescript
// app/(app)/kanban/page.tsx
export default function KanbanPage() {
  return <KanbanBoard />;
}
```

Business logic lives in:
- Domain hooks (`use-objectives.ts`)
- Feature components (`KanbanBoard.tsx`)
- Utilities (`kanban-utils.ts`)

### 6. UI Conventions

- **Dark theme by default, light mode optional** — toggle lives in Settings (`useTheme`/`ThemeProvider`); the marketing homepage (`/`) always forces dark regardless of the stored preference
- **Glassmorphism + grain overlay** — backdrop-blur, grainy texture
- **Scaffolding:** `AppPage` wrapper → `PageHeader` + `Panel` cards
- **Accessible primitives:** Radix UI (Button, Dialog, Dropdown, etc.)
- **Animations:** Framer Motion, GSAP, Lenis scroll
- **Respects `prefers-reduced-motion`** in animations

---

## Features Quick Reference

| Feature | Path | Key Files | Store Key |
|---------|------|-----------|-----------|
| **Home** | `/dashboard` | `home-page.tsx`, `city-hero.tsx`, `today-list.tsx`, `goals-panel.tsx` | `axon:city:buildings`, `axon:goals`, `axon:goals:history`, `axon:goals:meta` |
| **Board** | `/kanban` | `kanban-board.tsx`, `kanban-card.tsx`, `objective-dialog.tsx` | `axon:kanban:objectives` |
| **Calendar** | `/calendar` | `calendar-page.tsx`, `calendar-header.tsx` | `axon:kanban:objectives` (filtered) |
| **Focus** | `/pomodoro` | `focus-city.tsx`, `timer-panel.tsx`, `timer-fullscreen.tsx` | `axon:pomodoro:timers`, `axon:pomodoro:sessions` |
| **Progress** | `/analytics` | `rank-section.tsx`, `analytics-overview.tsx` | Computed from sessions + objectives |
| **Settings** | `/settings` | `settings/page.tsx` | Cloud sync status, notification prefs |

### Kanban Objectives

Structure:
```typescript
interface Objective {
  id: string;
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in-progress' | 'done';
  dueDate?: string;
  completedAt?: string;
  recurring?: 'daily' | 'weekly' | 'monthly';
  subtasks: Subtask[];
  attachments: Attachment[];
  dependencies: string[];
  showOnKanban: boolean;
  createdAt: string;
  updatedAt: string;
}
```

**Features:**
- Drag-and-drop columns (dnd-kit)
- Subtasks with checkbox tracking
- Attachments (links, files via Supabase Storage)
- Dependencies between objectives
- Recurrence rules (daily/weekly/monthly)
- Recycle bin (7-day soft delete, 30-day permanent)
- Confetti animation on completion
- Priority sorting

### Pomodoro

One timer at a time, for a task or on its own. The building it will earn goes up in the city behind it.

Structures:
```typescript
interface PomodoroTimerInstance {
  id: string;
  objectiveId?: string;
  duration: number;
  remaining: number;
  isRunning: boolean;
}

interface PomodoroSession {
  id: string;
  objectiveId?: string;
  duration: number;
  completedAt: string;
}
```

**Features:**
- Clock over the 3D city, with a full screen mode
- Session history
- Cross-page notifications
- Finish dialogs with notes

### City

Every finished focus session, task or event saves one row, which becomes a building. `cityAt(rows, now)` works out what stands. The 3D view is `src/components/city/engine/` (plain JavaScript, types in `view.d.ts`). On screen, objectives are called **tasks**. Rules, storage and progress: `docs/roadmap/city.md`. Try it without signing in at `/city-preview` (development only).

### XP & Progression System

Deterministic rules in `src/lib/progress/`:
- **Reward rules:** Complete objective = XP, focus session = XP, streak bonus
- **Level curve:** Exponential or custom
- **Ranks:** Unlocked at thresholds (Bronze → Silver → Gold → Diamond)
- **Streaks:** Daily/weekly consecutiveness tracking
- **Productivity index:** Computed from session completion rate

Singleton store: `axon:progress:v1`

---

## Database & Cloud Sync (Required)

### Supabase Schema

- **`profiles`** — User metadata + `onboarding_seen` JSONB
- **Entity tables:** `objectives`, `pomodoro_sessions`, `pomodoro_timers`, `goals`, `goal_history`, `notifications`, `city_buildings`
  - Composite PK: `(user_id, id)` — browser generates IDs, not globally unique
  - Last-write-wins via `updatedAt` timestamp
- **Singleton tables:** `progress`, `goals_meta` — one row per user

### Sync Engine

**`src/lib/sync/engine.ts`** implements:
1. **Push** — Debounced (1.2s) writes to Supabase after local mutations
2. **Pull** — Periodic (60s) full table pull when tab visible
3. **Merge** — Last-write-wins by `updatedAt`; new local IDs merged with server data. XP keeps the higher totals (`mergeProgress`)

**`collections.ts`** maps:
- `axon:kanban:objectives` ↔ `objectives` table
- `axon:pomodoro:sessions` ↔ `pomodoro_sessions` table
- etc.

### Auth

Supported methods:
- Email/password (sign-up, sign-in)
- Google OAuth (redirects to `/dashboard`)

Client: `src/lib/supabase/client.ts` — Singleton `createBrowserClient()`

`isSupabaseConfigured()` checks for both env vars. Since `RequireAuth` gates every dashboard route, the app is **not usable** beyond the marketing/login pages without Supabase configured and a signed-in session — there is no offline-only fallback today.

---

## Environment Setup

### Supabase Integration (Required)

Create `.env.local` (gitignored):
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

**Without these vars:** Sign-in is unavailable and every dashboard route redirects to `/login` indefinitely — the app is not usable beyond the marketing pages.

**With these vars:** Sign-in and cloud sync work as intended.

Full setup guide: `docs/supabase-setup.md`

---

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Framework** | Next.js 15.5 (App Router), React 18, TypeScript 5.6 |
| **Styling** | Tailwind CSS v4, Radix UI, CVA, clsx/tailwind-merge |
| **Animation** | Framer Motion, GSAP, Lenis, Motion |
| **3D/Visual** | Three.js (city), OGL |
| **Drag-drop** | @dnd-kit (Kanban + Calendar) |
| **Forms** | React Hook Form, Zod, @hookform/resolvers |
| **Charts** | Recharts |
| **Backend** | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) |
| **Persistence** | Browser localStorage + Supabase (Supabase account required to access the app) |
| **Fonts** | Instrument Sans (sans/UI), Sansation (display/headlines), Fragment Mono (data/mono) via `next/font/google` |

**No AI APIs, no server-side business logic** — all XP, analytics, recommendations computed client-side deterministically.

---

## Development

### NPM Scripts

```bash
npm run dev        # Start dev server (http://localhost:3000)
npm run build      # Production build
npm run start      # Run production server
npm run lint       # ESLint check
npm test           # Vitest (src/**/*.test.ts, .test.tsx)
npm run demo:cinematic  # Generate demo video/gif (Playwright + ffmpeg) — not currently linked from README
```

### TypeScript Path Aliases

`tsconfig.json` defines `@/*` → `./src/*` for clean imports:
```typescript
import { useObjectives } from '@/hooks/use-objectives';
import { Button } from '@/components/ui/button';
```

### Routing

6 main routes (defined in `src/constants/navigation.ts`):
- Home (`/dashboard`), Board (`/kanban`), Calendar, Focus (`/pomodoro`), Progress (`/analytics`), Settings
- `/goals`, `/rank` and `/flashcards` redirect (`next.config.mjs`)

Landing page (`/`) is separate from `(app)` shell.

---

## Common Tasks & File Locations

| Task | Files to Edit |
|------|---------------|
| Add new page/route | `src/app/(app)/{feature}/page.tsx` + feature component in `src/components/{feature}/` |
| Add domain data/hooks | `src/hooks/use-{domain}.ts` + update `src/types/index.ts` |
| Add UI component | Create in `src/components/ui/` using Radix + Tailwind |
| Modify XP rules | `src/lib/progress/xp-rules.ts`, `xp-curve.ts`, etc. |
| Update Supabase schema | `supabase/schema.sql`, re-deploy to Supabase project |
| Add sync for new table | `src/lib/sync/collections.ts` (map key ↔ table) + `engine.ts` |
| Update navigation | `src/constants/navigation.ts` |
| Modify auth flow | `src/components/auth/auth-provider.tsx`, `auth-form.tsx`, `src/app/login/` |

---

## Important Notes

1. **README is partly outdated** — some sections describe an offline-optional app. Code now requires a signed-in Supabase account for every dashboard route.
2. **Auth is required, not opt-in** — `RequireAuth` blocks all `(app)` routes without a Supabase session; local-first storage still underlies data once inside the app, but there is no offline-only/guest mode.
3. **No mock data** — Analytics, goals, and dashboards read from real objectives and sessions.
4. **Dark by default, light mode in Settings** — the `(app)` dashboard supports both via `data-theme`; the `/` homepage is always dark.
5. **Composite user IDs** — Objectives use `(user_id, id)` composite keys in Supabase; browser generates IDs.
6. **Device-local prefs** — Calendar view and the chosen city stay device-local (not synced).
7. **Last-write-wins sync** — Conflict resolution uses `updatedAt` timestamp; later write wins.
8. **No graceful degradation today** — missing Supabase env vars make the dashboard completely inaccessible (perpetual redirect to `/login`); there is no offline-only mode currently.

---

## When You Need to Explore Further

- **Feature UI/UX:** Check component in `src/components/{feature}/`
- **Data flow:** Trace through the domain hook (`use-*.ts`) → component usage
- **Database/sync logic:** `src/lib/sync/` and `supabase/schema.sql`
- **XP calculations:** `src/lib/progress/`
- **Utilities & constants:** `src/lib/{domain}-utils.ts`, `src/constants/`
- **Type definitions:** `src/types/index.ts`
