import type { CityBuilding } from "@/lib/city/types";
import type { Objective, PomodoroSession } from "@/types";

const WHAT: Record<CityBuilding["source"], string> = {
  starter: "Here from the start",
  focus: "Focus session",
  task: "Task",
  event: "Event",
  flashcards: "Study session",
  streak: "7-day streak",
};

/** What earned a building, and when. Uses the task or session's name while it still exists. */
export function describeBuilding(
  building: CityBuilding,
  objectives: readonly Objective[],
  sessions: readonly PomodoroSession[]
): { title: string; detail: string } {
  const what = WHAT[building.source];
  const key = building.id.slice(building.id.indexOf(":") + 1);
  const name =
    building.source === "task" || building.source === "event"
      ? objectives.find((o) => o.id === key)?.title
      : building.source === "focus"
        ? sessions.find((s) => s.id === key)?.label
        : undefined;
  const when = building.earnedAt
    ? new Date(building.earnedAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;
  const floors = `${building.floors} floor${building.floors === 1 ? "" : "s"}`;
  return {
    title: name || building.subject || what,
    detail: [name || building.subject ? what : null, when, floors].filter(Boolean).join(" · "),
  };
}
