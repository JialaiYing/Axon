"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FocusCity } from "@/components/pomodoro/focus-city";
import { TimerPanel } from "@/components/pomodoro/timer-panel";
import { TimerControls } from "@/components/pomodoro/timer-controls";
import { showBrowserNotification } from "@/lib/notifications/browser";
import type { PomodoroTimerInstance } from "@/types";

interface TimerFullscreenOverlayProps {
  timer: PomodoroTimerInstance | null;
  remainingSeconds: number;
  lockdown?: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onExit: () => void;
}

/**
 * Focus Mode — portaled overlay so it covers the shell. When the countdown
 * ends, Focus Mode exits automatically.
 */
export function TimerFullscreenOverlay({
  timer,
  remainingSeconds,
  lockdown = true,
  onPause,
  onResume,
  onStop,
  onExit,
}: TimerFullscreenOverlayProps) {
  const leftWhileHiddenRef = React.useRef(false);
  const [mounted, setMounted] = React.useState(false);
  const [returnOpen, setReturnOpen] = React.useState(false);
  const [leaveHint, setLeaveHint] = React.useState(false);

  const isReadyAfterRun = Boolean(
    timer?.hasCompletedRun &&
      timer.status === "paused" &&
      (timer.pausedRemainingSeconds ?? 0) >= timer.durationSeconds
  );
  const active = Boolean(timer && timer.status !== "finished" && !isReadyAfterRun);
  const wasRunningRef = React.useRef(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Leave Focus Mode as soon as the countdown settles — no button required.
  React.useEffect(() => {
    if (isReadyAfterRun) onExit();
  }, [isReadyAfterRun, onExit]);

  // Single-click exit — no confirm dialog.
  const requestExit = React.useCallback(() => {
    onExit();
  }, [onExit]);

  React.useEffect(() => {
    wasRunningRef.current = timer?.status === "running";
  }, [timer?.status]);

  React.useEffect(() => {
    if (!timer || timer.status === "finished") return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        requestExit();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [timer, requestExit]);

  React.useEffect(() => {
    if (!timer || !lockdown || !active) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [timer, lockdown, active]);

  React.useEffect(() => {
    if (!timer || !lockdown || !active) return;

    function onVisibility() {
      if (document.visibilityState === "hidden") {
        leftWhileHiddenRef.current = true;
        setLeaveHint(true);
        if (wasRunningRef.current) onPause();
        const note = showBrowserNotification("Come back to Focus Mode", {
          body: `"${timer!.label}" is paused.`,
          tag: `focus-leave-${timer!.id}`,
          requireInteraction: true,
        });
        if (note) {
          note.onclick = () => {
            window.focus();
            note.close();
          };
        }
        return;
      }

      if (leftWhileHiddenRef.current) {
        leftWhileHiddenRef.current = false;
        setReturnOpen(true);
      }
    }

    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [timer, lockdown, active, onPause]);

  React.useEffect(() => {
    if (!leaveHint) return;
    const id = window.setTimeout(() => setLeaveHint(false), 6000);
    return () => window.clearTimeout(id);
  }, [leaveHint]);

  React.useEffect(() => {
    if (!timer) {
      setReturnOpen(false);
      setLeaveHint(false);
      leftWhileHiddenRef.current = false;
    }
  }, [timer]);

  const resumeAfterReturn = React.useCallback(() => {
    setReturnOpen(false);
    onResume();
  }, [onResume]);

  /** Stop ends the session and leaves Focus Mode in one gesture. */
  const handleStop = React.useCallback(() => {
    onExit();
    onStop();
  }, [onExit, onStop]);

  if (!mounted) return null;

  const showOverlay = Boolean(timer && timer.status !== "finished" && !isReadyAfterRun);

  return createPortal(
    <>
      <AnimatePresence>
        {showOverlay && timer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-0 z-[100] bg-[#0a0d1a]"
            role="dialog"
            aria-modal="true"
            aria-label="Focus mode"
          >
            <FocusCity>
              <TimerPanel timer={timer} remainingSeconds={remainingSeconds}>
                <TimerControls
                  status={timer.status}
                  onPause={onPause}
                  onResume={onResume}
                  onStop={handleStop}
                />
              </TimerPanel>

              <AnimatePresence>
                {leaveHint && (
                  <motion.p
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="mt-2 text-center text-[14px] font-medium text-warning"
                  >
                    Session paused
                  </motion.p>
                )}
              </AnimatePresence>
            </FocusCity>

            <button
              type="button"
              aria-label="Exit focus mode"
              title="Exit focus mode"
              onClick={requestExit}
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-lg bg-black/55 text-white/80 backdrop-blur-md transition-colors hover:bg-black/70 hover:text-white sm:right-6 sm:top-6"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog
        open={returnOpen}
        onOpenChange={(open) => {
          if (!open) setReturnOpen(false);
        }}
      >
        <DialogContent className="z-[110] max-w-sm">
          <DialogHeader className="mb-3">
            <DialogTitle className="text-xl font-semibold tracking-tight">Welcome back</DialogTitle>
            <DialogDescription className="text-[14px] text-muted-foreground">
              Your timer paused when you left.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-1 flex flex-col gap-2">
            <Button onClick={resumeAfterReturn} className="w-full shadow-none">
              Resume focus
            </Button>
            <Button
              variant="outline"
              onClick={() => setReturnOpen(false)}
              className="w-full shadow-none"
            >
              Stay paused
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>,
    document.body
  );
}
