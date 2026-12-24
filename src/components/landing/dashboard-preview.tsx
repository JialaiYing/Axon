import Image from "next/image";
import { Check, Play, Timer, Trophy } from "lucide-react";
import { landingPreviewHaloStyle, ProductChrome } from "@/components/landing/landing-primitives";
import { StreakFlame } from "@/components/ui/streak-flame";
import { colorForSubject } from "@/lib/subject-colors";
import { cn } from "@/lib/utils";

/** The Home page as it looks after a few months. The picture is a real city from the app. */

const CHIP = "flex items-center gap-1.5 rounded-md bg-black/55 px-2 py-1 backdrop-blur-md";

const TASKS = [
  { title: "Org chem problem set", when: "Due today", subject: "Chemistry", floors: 4 },
  { title: "Essay outline", when: "3 PM, 45 min", subject: "History", floors: 2 },
  { title: "Read chapter 6", when: "In progress", subject: "Physics", floors: 3 },
];

const GOALS = [
  { title: "Tasks today", done: 2, of: 3 },
  { title: "Tasks this week", done: 9, of: 15 },
];

function PreviewBody() {
  return (
    <div className="bg-background p-2.5 sm:p-4">
      <div className="relative overflow-hidden rounded-md bg-[#0a0d1a] text-white">
        <Image
          src="/landing/city.webp"
          alt="A city of towers at night, seen from above"
          width={1680}
          height={802}
          priority
          sizes="(min-width: 1152px) 1100px, 100vw"
          className="h-56 w-full object-cover sm:h-auto"
        />
        <div className="absolute inset-0 flex flex-col justify-between p-2.5 text-[11px] font-medium sm:p-4 sm:text-[13px]">
          <div className="flex items-start justify-between gap-2">
            <span className={cn(CHIP, "font-semibold")}>Good evening, Alex</span>
            <div className="flex gap-1.5">
              <span className={CHIP}>
                <StreakFlame days={12} size="sm" animated={false} />
                12 days
              </span>
              <span className={cn(CHIP, "hidden sm:flex")}>
                <Timer className="h-3.5 w-3.5 text-white/70" aria-hidden />
                96 min today
              </span>
              <span className={cn(CHIP, "hidden sm:flex")}>
                <Trophy className="h-3.5 w-3.5 text-warning" aria-hidden />
                Scholar II
              </span>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-md bg-white px-3 py-1.5 font-semibold text-[#10131f]">
            <Play className="h-3 w-3 fill-current" aria-hidden />
            Start focus
          </span>
        </div>
      </div>

      <div className="grid gap-5 px-1 pb-1 pt-4 sm:grid-cols-[1.6fr_1fr] sm:gap-8">
        <div>
          <p className="text-[15px] font-semibold tracking-tight text-foreground">Today</p>
          <ul className="mt-1 divide-y divide-border/50">
            {TASKS.map((task) => (
              <li key={task.title} className="flex items-center gap-2.5 py-2">
                <span
                  aria-hidden
                  className="h-4 w-4 shrink-0 rounded border-2"
                  style={{ borderColor: colorForSubject(task.subject) }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-foreground">{task.title}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{task.when}</span>
                </span>
                <span className="text-[11px] tabular-nums text-muted-foreground">{task.floors} floors</span>
              </li>
            ))}
            <li className="flex items-center gap-2.5 py-2">
              <span
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded"
                style={{ backgroundColor: colorForSubject("Biology") }}
              >
                <Check className="h-3 w-3 text-white" strokeWidth={3} aria-hidden />
              </span>
              <span className="truncate text-[13px] text-muted-foreground line-through">Lab write-up</span>
            </li>
          </ul>
        </div>
        <div className="hidden sm:block">
          <p className="text-[15px] font-semibold tracking-tight text-foreground">Goals</p>
          {GOALS.map((goal) => (
            <div key={goal.title} className="py-3">
              <div className="mb-2 flex justify-between text-[13px]">
                <span className="font-medium text-foreground">{goal.title}</span>
                <span className="tabular-nums text-muted-foreground">
                  {goal.done} of {goal.of}
                </span>
              </div>
              <div className="flex gap-1" aria-hidden>
                {Array.from({ length: goal.of }, (_, i) => (
                  <span
                    key={i}
                    className={cn("h-2 flex-1 rounded-sm", i < goal.done ? "bg-accent" : "bg-wash-strong")}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Static product frame for the hero. Motion lives on the page, not the chrome. */
export function DashboardPreview({ className }: { className?: string }) {
  return (
    <div className={cn("relative rounded-md", className)} style={landingPreviewHaloStyle}>
      <ProductChrome title="Axon" className="shadow-none">
        <PreviewBody />
      </ProductChrome>
    </div>
  );
}
