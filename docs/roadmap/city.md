# City roadmap

## Context

Axon's rewards today are XP, ranks and color palettes: numbers and settings, nothing you watch grow. The city gives every finished piece of work something visible. Finish something, watch a building go up. Stay away too long and the city slowly shrinks.

An earlier draft of this idea was dropped (`opinions.md`, `product-requirements.md` §4) because of art cost and because a new visual alone doesn't motivate. This version answers both: everything is drawn in code, and there is something to lose. **This roadmap, approved by the owner, replaces that decision.** Rank, XP and palettes stay.

## How to use this file (for agents)

1. Read "Rules" and "How it's stored" before coding. Work on the first unfinished phase only.
2. Tick a box (`[x]`) in the same change that finishes it, and only after it has been checked. Partly done stays unticked, with a short note.
3. When a phase is done, update the status table with the date and commit, plus anything the next agent should know.
4. If a rule changes, change it here in the same commit.
5. Never tick a **(Owner)** box yourself. Those need the project owner.

| Phase | Status | Finished | Notes |
|---|---|---|---|
| 0. Make the foundations safe | Done | 2026-12-23, `163e76c` | See "Notes for later phases" under Phase 0 |
| 1. City rules | Done | 2026-12-23, `8b999b1` | See "Notes for later phases" under Phase 1 |
| 2. Drawing the city | Done | 2026-12-23, `43d64b2` | See "Notes for later phases" under Phase 2 |
| 3. Saving and earning | Done | 2026-12-23, `eabacb4` | The owner signed in and 21 rows were saved to Supabase. A real second device hasn't been confirmed. See "Notes for later phases" under Phase 3 |
| 4. City on Home | Partly done | | The 3D city is the top of Home instead of a separate `/city` page. Choosing buildings by keyboard is left |
| 5. Watching it build | Partly done | | Works on Home and behind the timer. The corner view for other pages is left |
| 6. Plan it, then build it | Not started | | |
| 7. Going dark and rebuilding | Partly done | | Empty lots and the messages about dark or lost buildings are in |
| 8. Pick your building | Not started | | |
| 9. Polish and launch | Partly done | | Landing page and docs are updated |

## Rules

Decided by the owner: the starter city, live building, streaks speeding things up, faster rebuilding, and the isometric look. On 2026-12-23, after reviewing research on motivation, the owner added rest days, the comeback bonus and lights out before any loss, and chose planning ahead of building choice. The exact numbers are starting points, kept together in one file so they're easy to tune.

**Starting out**
- Every account has 4 small starter buildings. They can never be lost.

**Earning**

| Finished | Building |
|---|---|
| Focus session (full work interval) | 1 floor per 10 minutes, rounded down, from 2 to 12 floors |
| Board task | 2 / 3 / 4 / 5 floors for low / medium / high / urgent |
| Calendar-only event | 2 floors, when marked done |

- Each thing pays once. Un-finishing and re-finishing a task gives nothing extra.
- Breaks earn nothing. A focus session stopped early (at least a minute in) adds and restores nothing, but counts as an active day, so the city stays as it is.
- The first 8 rewards in a day are buildings. After that, each adds a floor to that day's last building, so splitting work into tiny tasks doesn't pay.
- Color comes from the subject, using `colorForSubject()`.

**Streaks** (the app's one streak, `computeStreak`: days with focus time)
- Up to 2 rest days in any 7 keep the streak going, used automatically. They don't add to it. A third day off ends it.
- 3+ days: +1 floor on every new building. 7+ days: +2. 14+ days: +3.
- Every 7th day of a streak also adds a landmark building, 10 floors, with no streak bonus. Landmarks sit outside the daily limit, and don't count as activity or restore anything.

**Time away**
- A day counts as active if anything in the earning table was finished, or a focus session was stopped early. Opening the app isn't enough.
- 3 full days away change nothing. After the 4th, the city goes dark. Nothing has fallen yet.
- After 10 full days, one building falls per day, newest first.
- Today only counts once it's over. Last active on a Monday: the lights go out as Saturday begins, and the first building falls as Saturday of the next week begins.

**Coming back**
- Any active day turns the lights on and stops the loss.
- The first reward after the lights went out restores 3 lost buildings. If fewer were lost, each one left over adds a floor to the new building.
- Every other reward restores 1, until all are back. The last to fall returns first, to its old place.

## How it's stored

- **One saved row per reward, never edited or deleted.** Rows go in a new synced list, `axon:city:buildings`, in a new table, `city_buildings`. Rows hold: `id`, `source`, `subject`, `floors`, `streakBonus`, `earnedAt`, `localDay`, `updatedAt`.
- **Fixed ids:** `focus:<sessionId>`, `task:<objectiveId>`, `event:<objectiveId>`, `streak:<localDay>`, `partial:<localDay>`, `start`. The same reward from two devices becomes one building.
- **Old flashcard rows still count.** Flashcards were removed on 2026-12-24, but rows saved as `flashcards:<localDay>` keep their building. Dropping them would shift every later building.
- **Why not work it out from existing tasks?** Finished tasks are permanently deleted after a while in the recycle bin, which would take their buildings with them.
- **Losses are calculated, never saved.** One pure function, `cityAt(rows, now)`, replays the rows and returns standing buildings, lost buildings, days away and whether the lights are out. No scheduled server job, and no device can delete another's city.
- **Starters aren't saved either.** They are constants, so there's no signup step that can fail.
- **Position** comes from a building's order. Each 3D city has its own street plan with numbered lots, so nothing moves around as it grows.

## The look

The owner replaced the flat isometric drawing with a 3D city on 2026-12-24.

- 14 cities, all free to pick: `src/components/city/engine/catalog.ts`. The chosen city and time of day stay on the device (`axon:city:look`).
- `engine/plans.js` and `more-plans.js` hold the street plans, `build.js` and `more-buildings.js` the buildings, and `view.js` the camera, light, water and gestures. They are plain JavaScript; the types are in `view.d.ts`.
- `<CityView>` is the React wrapper. It falls back to the flat `CityScene` when 3D isn't available.
- Only buildings this device hasn't shown yet rise (`axon:city:shown`).
- `/city-preview` (development only, no sign-in) shows every city, size and light, and has a pretend timer.

## Phase 0: Make the foundations safe

The city depends on completed work being recorded once and synced correctly. 

- [x] Add Vitest and an `npm test` script
- [x] Fix XP sync: `pushSingleton` in `src/lib/sync/engine.ts` overwrites the server without comparing dates, and full sync pushes before it pulls, so an out-of-date device can wipe newer XP
- [x] Set `updatedAt` on every progress write in `src/lib/progress/store.ts`
- [x] Give completed sessions a fixed id based on the timer and its cycle, so two devices can't log one session twice (`timer-notifications-watcher.tsx`, `use-pomodoro-sessions.ts`)
- [x] Tests: finish a session, stop early, refresh mid-timer, same timer on two devices, finish a task twice

**Done when:** tests pass, and an old device can no longer lower XP.

**Notes for later phases:**
- XP is now combined by taking the higher value (`mergeProgress` in `src/lib/progress/state.ts`), because comparing dates alone still let an old device win if it had earned something recently. XP earned on two offline devices at once is not added together.
- Lists had the same problem, so a push now skips rows the server has a newer copy of.
- A finished countdown logs its session as `session:<timerId>:<runId>` (`sessionIdForRun`). `runId` changes on start, restart, extend and phase change. The city's `focus:<sessionId>` can rely on it.
- `src/test/devices.ts` has a fake server and device switching for two-device tests.

## Phase 1: City rules

No visuals. New folder `src/lib/city/`.

- [x] `rules.ts`: every number from "Rules" above
- [x] `types.ts`: saved row and calculated city
- [x] `city-at.ts`: `cityAt(rows, now)`
- [x] `layout.ts`: building order to grid position
- [x] Tests: new user, daily cap, each streak tier, 3 vs 4 days away, long absence never touching starters, rebuilding, clock changes, duplicate rows, rows in any order

**Done when:** every rule has a passing test.

**Notes for later phases:**
- `cityAt` returns `standing`, `lost`, `daysAway` and `dark`. Each building has an `order` for `gridPosition()`, which is a plain spiral. Roads and districts are left to Phase 2.
- Rewards past the daily 8 have no height limit, so a very busy day makes one very tall building. Phase 2 should draw that sensibly.
- Rows dated more than a day ahead are ignored until that day, so one wrong clock can't empty a city.
- Sessions stopped early are saved as rows with source `partial` and 0 floors, which `cityAt` treats as activity only.
- A row that syncs late from an offline device takes its place by date, so buildings earned after it shift by one square.

## Phase 2: Drawing the city

Built on sample data, before anything is saved, so the look can be approved cheaply.

- [x] `src/components/city/city-scene.tsx`: isometric SVG with ground, roads and buildings
- [x] `src/components/city/building.tsx`: 4 to 5 shapes, plus starter and landmark styles, varied by id so they don't look copied
- [x] Works with all six palettes and light mode through existing CSS variables
- [x] Large cities split into districts of about 100 buildings, showing the newest first
- [x] Development-only preview with sample cities: new, 1 week, 3 months, 1 year, shrinking
- [x] **(Owner)** Approve the look. Approved in chat on 2026-12-23: "good enough for now, we can refine later". The lights-out look was added after that

**Done when:** the owner likes it, and the 1-year city scrolls smoothly on a phone-sized screen.

**Notes for later phases:**
- Preview: `npm run dev`, then `/city-preview`. No sign-in needed, and it returns 404 in production builds.
- `<CityScene city={cityAt(rows, now)} />` draws everything. Colors come from `.city-scene` and `.city-building` in `globals.css`.
- Buildings over 16 floors are drawn growing slower, and stop at 24. The real floor count is unchanged.
- A plain empty lot already marks lost buildings. Phase 7 can build on it.
- Buildings can't be selected yet. That is Phase 4.
- Scrolling the 1-year sample was measured only in desktop Chrome at phone size (4x slower processor: about 60 frames a second). It hasn't been tried on a real phone.

## Phase 3: Saving and earning

- [x] Add `city_buildings` to `supabase/schema.sql`, including its primary key and access-rule lists
- [x] **(Owner)** Run the updated schema in Supabase **before** deploying. A missing table makes sync stop with an error. Done by the owner on 2026-12-23; the table answers requests
- [x] Add it **last** in `src/lib/sync/collections.ts`, so a problem there can't block other data
- [x] Make `pullArray` fetch in pages. Supabase returns 1,000 rows per request by default, and rows missing from a pull are treated as deleted
- [x] `src/lib/city/store.ts`: `awardBuilding()`, does nothing if the id exists, and announces new ones (same pattern as `xp-events.ts`)
- [x] `src/hooks/use-city.ts`: reads rows, returns `cityAt()`
- [x] Save a `partial` row where stopped sessions are logged (inside `logSession`, which every caller uses)
- [x] Award from focus sessions (`use-pomodoro-sessions.ts`) and tasks (next to each `awardObjectiveCompletionXp` call in `use-objectives.ts`)
- [x] Add "Mark done" to the calendar event popover, and award calendar-only events
- [x] Existing users: after the first sync, create buildings from past sessions and finished tasks, without animation. Days before launch never count as time away
- [x] Landmark on every 7th streak day, awarded with the finished focus session that reaches it

**Done when:** each source adds exactly one building, and it appears on a second device.

**Notes for later phases:**
- `useCity()` returns `{ city, hydrated }`. Nothing shows it yet; that is Phase 4.
- `subscribeCityAwards()` hears each new building with its saved row. Phase 5 can use it. Imported work, stopped sessions and other devices' buildings are not announced.
- `city_buildings` is marked `appendOnly` in `collections.ts`: the first copy to reach the server is kept, and only rows the server lacks are sent.
- `importPastWork()` runs after the first successful download, once per account. It also saves a `start` row, the day the city began. Time away is never counted before it.
- Imported work gets no streak extras or landmarks. Tasks already permanently deleted can't be imported.
- A task moved between the board and calendar-only still pays once.
- "Mark done" shows for anything unfinished on the calendar, board tasks included.
- Stopping a timer from the calendar's agenda discards its minutes (it did before this phase), so it doesn't mark the day as active either.
- Checked with automated tests, including two simulated devices. The owner saw rows saved to the real Supabase after signing in. Not confirmed: a real second device, or "Mark done" on the signed-in screens.

## Phase 4: City on Home

Changed on 2026-12-24: the city is the top of Home (`/dashboard`), so there is no `/city` page or strip.

- [x] The city on Home, with streak, rest days left, focus minutes and rank on it
- [x] Selecting a building shows what earned it and when
- [x] Full screen, zoom, turn, tilt, and a choice of city and light
- [x] A text summary for screen readers, and arrow keys, plus and minus to move the view
- [ ] Choose a building by keyboard. Only pointer and touch can so far

**Done when:** a brand new account sees its starter city on Home without doing anything, and everything on it works by keyboard.

## Phase 5: Watching it build

- [x] Finishing a task on Home builds it in the city above
- [x] During a focus session, the building goes up with the timer, on Focus and in full screen. The camera moves in on it, and stays a moment once it's done
- [x] Stopping early clears the construction site
- [x] Reduced motion: the building simply appears
- [ ] Finishing something on the Board or Calendar shows it going up in a small corner view. Today it rises the next time Home is opened
- [ ] Several rewards at once queue up. A long queue becomes one combined moment
- [ ] Combine with the existing XP animation (`xp-burst-overlay.tsx`) so they don't compete

**Done when:** every source shows the build live, and a refresh mid-timer keeps the right construction height.

**Notes for later phases:**
- `siteForTimer()` in `src/lib/city/site.ts` works out the building under construction. It has the id its reward will be saved under, so the finished building looks the same.
- A reload pauses a running timer (it always has). The height is kept.
- Once a day's 8 buildings are up, a timer has no site of its own, because its reward adds a floor to the last building.

## Phase 6: Plan it, then build it

Planning when to start has some of the strongest evidence for getting people to act. This gives the city a part to play before the work, not only after it.

- [ ] Choose a day and time for the next focus session, from Home or the end of a session. Two taps for "same time tomorrow"
- [ ] Decide where plans are saved. Tasks can already be scheduled (`scheduleObjective`); a plan without a task needs a home that syncs
- [ ] The plan marks out a building site on the next empty lot, showing its time
- [ ] Starting a focus session that day begins construction there, even if it's late
- [ ] A missed plan costs nothing. The site stays, with an offer to pick a new time
- [ ] One plan at a time

**Done when:** a plan made on one device shows its site on another, and starting the session builds on it.

## Phase 7: Going dark and rebuilding

The rules and the basic look already exist. This phase makes them clear to the user.

- [x] Lost buildings appear as empty lots, so there's something to win back
- [ ] The lights visibly come back on when the user returns
- [ ] On return, one warm message about the comeback bonus, and how many buildings can be restored. No guilt. Shown once per absence
- [ ] Rewards show the new building and the restored ones together
- [ ] Home says when the next building falls, only in the last 2 days before it does
- [ ] Development-only date control for testing absences

**Done when:** 3, 4, 10, 11 and 60 days away all match the rules.

## Phase 8: Pick your building

- [ ] After a reward, offer 3 designs. Skipping picks one automatically, so it never blocks anything
- [ ] Save the choice with the reward, before the row is first written, since rows are never edited
- [ ] Every design works for every height

**Done when:** a chosen design looks the same on a second device.

## Phase 9: Polish and launch

- [ ] Try it with about five students for two weeks, then adjust `rules.ts`
- [ ] Accessibility check and phone-size check
- [x] Add the city to the landing page and update `landing-spec.md`
- [x] Update `current-state.md`, `CLAUDE.md` and `README.md`
- [ ] **(Owner)** Final look, then deploy

## Not in this version

Coins, shops, placing buildings yourself, visiting friends' cities, sound, vacation mode, and email reminders. Without email or push, someone who never opens Axon won't know their city is shrinking until they return. Revisit that after the student trial.

## Checking each phase

- Run `npm test`, `npx tsc --noEmit` and `npm run lint`. Run `npm run build` when no dev server is using the folder.
- Open the affected pages signed in with a test account, in dark and light mode, at phone and desktop widths.
- From Phase 3 on, also check with two browsers signed in to the same account.
