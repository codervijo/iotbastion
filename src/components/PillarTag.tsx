import type { Pillar } from "../lib/posts";

const styles: Record<Pillar, string> = {
  Engineering: "text-pillar-engineering border-pillar-engineering/30",
  Teardown: "text-pillar-teardown border-pillar-teardown/30",
  Compliance: "text-pillar-compliance border-pillar-compliance/30",
  "Build in Public": "text-pillar-build border-pillar-build/30",
};

export function PillarTag({ pillar }: { pillar: Pillar }) {
  return (
    <span
      className={`inline-block font-sans text-[11px] uppercase tracking-[0.12em] font-medium border px-1.5 py-0.5 rounded-sm ${styles[pillar]}`}
    >
      {pillar}
    </span>
  );
}

export default PillarTag;
