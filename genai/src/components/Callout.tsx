import type { ReactNode } from "react";

export function Callout({ children }: { children: ReactNode }) {
  return (
    <blockquote className="my-7 border-l-2 border-accent pl-5 italic text-[1.15em] text-foreground/90">
      {children}
    </blockquote>
  );
}
