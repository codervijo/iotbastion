import { useState } from "react";
import { ChevronRight } from "lucide-react";

export interface FAQItemData {
  q: string;
  a: string;
}

export function FAQ({ items }: { items: FAQItemData[] }) {
  return (
    <dl className="not-prose border-t border-border">
      {items.map((it, i) => (
        <Item key={i} item={it} />
      ))}
    </dl>
  );
}

function Item({ item }: { item: FAQItemData }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border">
      <dt>
        <button
          onClick={() => setOpen((o) => !o)}
          className="w-full flex items-start gap-2 text-left py-4 font-sans font-semibold text-foreground hover:text-accent transition-colors"
        >
          <ChevronRight
            size={16}
            className={`mt-1 shrink-0 transition-transform ${open ? "rotate-90" : ""}`}
          />
          <span>{item.q}</span>
        </button>
      </dt>
      {open && (
        <dd className="pb-5 pl-6 text-foreground/90 leading-relaxed">{item.a}</dd>
      )}
    </div>
  );
}

export default FAQ;
