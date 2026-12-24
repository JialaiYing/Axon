import { ProgressBar } from "@/components/ui/progress-bar";
import { useCitySite } from "@/hooks/use-city-site";
import { formatClock, isAwaitingPhaseTransition, phaseLabel } from "@/lib/pomodoro-utils";
import type { PomodoroTimerInstance } from "@/types";

interface TimerPanelProps {
  timer: PomodoroTimerInstance;
  remainingSeconds: number;
  /** Which session of the cycle this is, like "2 of 4". */
  cycle?: string | null;
  children: React.ReactNode;
}

/** The clock, what it's for, and what it's building. Controls go underneath. */
export function TimerPanel({ timer, remainingSeconds, cycle, children }: TimerPanelProps) {
  const { site } = useCitySite();
  const ready = isAwaitingPhaseTransition(timer);
  const elapsed = ready ? 100 : (1 - remainingSeconds / (timer.durationSeconds || 1)) * 100;
  const status = [
    phaseLabel(timer.phase ?? "work"),
    cycle,
    site ? `Building ${site.floors} floors` : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="w-full">
        <h2 className="truncate text-lg font-semibold tracking-tight text-foreground" title={timer.label}>
          {timer.label}
        </h2>
        <p className="mt-0.5 text-[14px] text-muted-foreground">{status.join(" · ")}</p>
      </div>
      <p
        role="timer"
        className="font-mono text-6xl font-semibold tabular-nums tracking-[-0.04em] text-foreground sm:text-7xl"
      >
        {ready ? ((timer.phase ?? "work") === "work" ? "Done" : "Break over") : formatClock(remainingSeconds)}
      </p>
      <ProgressBar value={elapsed} className="w-full" />
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">{children}</div>
    </div>
  );
}
