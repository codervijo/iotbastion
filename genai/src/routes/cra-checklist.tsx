import { createFileRoute } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { EmailSignupCard } from "@/components/EmailSignup";

export const Route = createFileRoute("/cra-checklist")({
  head: () => ({
    meta: [
      { title: "The CRA Compliance Checklist for Embedded Engineers — iotbastion" },
      {
        name: "description",
        content:
          "Three pages. Annex I requirements mapped to what you actually need to implement. Free.",
      },
      { property: "og:title", content: "The CRA Compliance Checklist for Embedded Engineers" },
      {
        property: "og:description",
        content: "Annex I mapped to code patterns. Free, 3 pages, no marketing.",
      },
    ],
  }),
  component: CRAPage,
});

const QUOTES = [
  {
    text: "Skipped three weeks of standards reading. Wish I'd had this when we started the gateway redesign.",
    by: "Senior Firmware Engineer, [industrial gateway vendor]",
  },
  {
    text: "Finally a CRA writeup that doesn't read like it was generated from the regulation itself.",
    by: "Principal Engineer, [smart appliance OEM]",
  },
  {
    text: "Forwarded to the whole team before I'd finished page two.",
    by: "Embedded Tech Lead, [building automation]",
  },
];

function CRAPage() {
  return (
    <Layout>
      <div className="mx-auto max-w-2xl px-5 pt-16 pb-20">
        <h1 className="text-[2.25rem] sm:text-[2.5rem] font-bold leading-[1.1] tracking-tight mb-5">
          The CRA Compliance Checklist for Embedded Engineers
        </h1>
        <p className="text-[1.15rem] text-muted-foreground leading-relaxed mb-10">
          Three pages. Annex I requirements mapped to what you actually need to implement. No marketing, no fluff. Free.
        </p>

        <ul className="space-y-3 mb-10 font-sans">
          <li className="flex gap-3">
            <span className="text-accent mt-0.5 font-mono">→</span>
            <span>Annex I essential requirements mapped to code patterns</span>
          </li>
          <li className="flex gap-3">
            <span className="text-accent mt-0.5 font-mono">→</span>
            <span>The September 11, 2026 vulnerability reporting workflow</span>
          </li>
          <li className="flex gap-3">
            <span className="text-accent mt-0.5 font-mono">→</span>
            <span>A self-scoring rubric so you can audit your own product</span>
          </li>
        </ul>

        <EmailSignupCard
          title="Send me the checklist"
          subtitle="One email with the PDF. You can unsubscribe in one click."
          buttonLabel="Send me the checklist"
        />

        <p className="font-sans text-sm text-muted-foreground leading-relaxed mt-10 pb-10 border-b border-border">
          Written by Vik Thomas — ten years on motor-control and IoT gateway firmware, currently shipping connected products into the EU market. Same checklist I use on my own bench.
        </p>

        <div className="mt-10 space-y-7">
          {QUOTES.map((q, i) => (
            <figure key={i}>
              <blockquote className="text-foreground/90 italic leading-relaxed border-l-2 border-accent pl-4">
                "{q.text}"
              </blockquote>
              <figcaption className="font-sans text-xs text-muted-foreground mt-2 pl-4">
                — {q.by}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </Layout>
  );
}
