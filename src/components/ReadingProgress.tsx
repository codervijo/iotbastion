import { useEffect, useState } from "react";

// Scroll-driven reading progress bar for post pages. Ported from the
// TanStack post route's inline useEffect/useState progress logic.
export function ReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      setProgress(Math.min(100, Math.max(0, pct)));
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div
      className="fixed top-0 left-0 h-[3px] bg-accent z-50 transition-[width] duration-100 ease-out"
      style={{ width: `${progress}%` }}
      aria-hidden="true"
    />
  );
}

export default ReadingProgress;
