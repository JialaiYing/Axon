"use client";

import { Play, Pause, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TimerRunStatus } from "@/types";

interface TimerControlsProps {
  status: TimerRunStatus;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

/** Pause, resume and stop. */
export function TimerControls({
  status,
  onPause,
  onResume,
  onStop,
}: TimerControlsProps) {
  if (status === "finished") return null;

  return (
    <div className="flex items-center gap-2">
      {status === "running" ? (
        <Button size="sm" variant="secondary" onClick={onPause} className="shadow-none">
          <Pause className="h-3.5 w-3.5" />
          Pause
        </Button>
      ) : (
        <Button size="sm" onClick={onResume} className="shadow-none">
          <Play className="h-3.5 w-3.5" />
          Resume
        </Button>
      )}
      <Button size="sm" variant="outline" onClick={onStop} className="shadow-none">
        <Square className="h-3.5 w-3.5" />
        Stop
      </Button>
    </div>
  );
}
