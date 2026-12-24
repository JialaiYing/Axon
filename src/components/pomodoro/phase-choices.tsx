import { Coffee, Play, SkipForward, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PomodoroPhase } from "@/types";

interface PhaseChoicesProps {
  /** The phase that just ended. */
  phase: PomodoroPhase;
  nextBreakIsLong: boolean;
  onStartBreak: () => void;
  onSkipBreak: () => void;
  onStartWork: () => void;
  onStop: () => void;
}

/** What to do once a session or break has run out. */
export function PhaseChoices({
  phase,
  nextBreakIsLong,
  onStartBreak,
  onSkipBreak,
  onStartWork,
  onStop,
}: PhaseChoicesProps) {
  return (
    <>
      {phase === "work" ? (
        <>
          <Button size="sm" onClick={onStartBreak} className="shadow-none">
            <Coffee className="h-3.5 w-3.5" />
            {nextBreakIsLong ? "Long break" : "Short break"}
          </Button>
          <Button size="sm" variant="secondary" onClick={onSkipBreak} className="shadow-none">
            <SkipForward className="h-3.5 w-3.5" />
            Skip break
          </Button>
        </>
      ) : (
        <Button size="sm" onClick={onStartWork} className="shadow-none">
          <Play className="h-3.5 w-3.5" />
          Start next session
        </Button>
      )}
      <Button size="sm" variant="outline" onClick={onStop} className="shadow-none">
        <Square className="h-3.5 w-3.5" />
        Stop
      </Button>
    </>
  );
}
