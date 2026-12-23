import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

export const FAQS = [
  {
    id: "account",
    question: "Do I need an account to use it?",
    answer:
      "Yes. There's no guest mode, but an account is free and syncs your data across devices.",
  },
  {
    id: "free",
    question: "Is it free?",
    answer:
      "Yes. There's no paid plan, and you don't need a credit card.",
  },
  {
    id: "ai",
    question: "Does Axon use AI?",
    answer:
      "No. Your streaks, XP, and flashcard reviews are all based on what you've done in the app.",
  },
  {
    id: "clear-data",
    question: "What happens to my data if I clear my browser?",
    answer:
      "Your synced data is saved to your account. Sign in again to get it back.",
  },
  {
    id: "mobile",
    question: "Can I use Axon on my phone?",
    answer:
      "Yes, in your phone's browser. It works best on a computer, and there's no separate app.",
  },
];

export function FAQContent({ items = FAQS }: { items?: typeof FAQS }) {
  return (
    <Accordion type="single" collapsible className="mx-auto w-full">
      {items.map((faq, i) => (
        <AccordionItem key={faq.id} value={`item-${i}`}>
          <AccordionTrigger className="hover:text-foreground">
            <span className="flex items-center gap-3">
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {String(i + 1).padStart(2, "0")}
              </span>
              {faq.question}
            </span>
          </AccordionTrigger>
          <AccordionContent className="pl-[1.9rem]">{faq.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
