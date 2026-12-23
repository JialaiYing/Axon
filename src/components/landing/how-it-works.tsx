"use client";

import { Calendar, Layers, LayoutGrid, Timer } from "lucide-react";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import { HorizontalStepper } from "@/components/ui/stepper";
import {
  LandingContainer,
  LandingHeader,
  LandingSection,
} from "@/components/landing/landing-primitives";

/** Capture → Schedule → Focus → Review */
const STEPS = [
  {
    id: "capture",
    title: "Capture on the board",
    description:
      "Create and add tasks to watch your progress.",
    icon: <LayoutGrid className="h-5 w-5" aria-hidden />,
  },
  {
    id: "schedule",
    title: "Schedule the week",
    description:
      "Schedule your tasks and other events to stay up to date.",
    icon: <Calendar className="h-5 w-5" aria-hidden />,
  },
  {
    id: "focus",
    title: "Start a focus timer",
    description:
      "Pick a task, start the timer, and get to work.",
    icon: <Timer className="h-5 w-5" aria-hidden />,
  },
  {
    id: "review",
    title: "Review what's due",
    description:
      "Study the flashcards you need to see today.",
    icon: <Layers className="h-5 w-5" aria-hidden />,
  },
];

export function HowItWorks() {
  return (
    <LandingSection id="how-it-works" className="bg-surface">
      <LandingContainer>
        <ScrollReveal className="mb-10 md:mb-14">
          <LandingHeader
            eyebrow="How it works"
            title="From to-do list to test day."
            description="Here's how to use Axon to get through your week."
          />
        </ScrollReveal>

        <ScrollReveal delay={0.06}>
          <HorizontalStepper steps={STEPS} />
        </ScrollReveal>
      </LandingContainer>
    </LandingSection>
  );
}
