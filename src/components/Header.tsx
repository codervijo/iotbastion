import { Moon, Sun, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Theme = "light" | "dark";

function useThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");

  // Sync initial state from the class the inline head script already set.
  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  const toggle = () =>
    setTheme((t) => {
      const next: Theme = t === "dark" ? "light" : "dark";
      const root = document.documentElement;
      if (next === "dark") root.classList.add("dark");
      else root.classList.remove("dark");
      localStorage.setItem("iotb-theme", next);
      return next;
    });

  return { theme, toggle };
}

export function Header() {
  const { theme, toggle } = useThemeToggle();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  return (
    <header className="border-b border-border">
      <div className="mx-auto max-w-3xl px-5 py-5 flex items-center justify-between">
        <a
          href="/"
          className="font-mono text-[15px] tracking-tight text-foreground hover:text-accent transition-colors"
        >
          iotbastion<span className="text-muted-foreground">_</span>
        </a>
        <nav className="flex items-center gap-5 font-sans text-sm">
          <a
            href="/posts/"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            Posts
          </a>
          <a
            href="/cra-checklist/"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            CRA Checklist
          </a>
          <a
            href="/about/"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            About
          </a>
          {/* Desktop: inline theme toggle */}
          <button
            onClick={toggle}
            aria-label="Toggle dark mode"
            className="hidden sm:inline-flex text-muted-foreground hover:text-foreground transition-colors p-1 -m-1"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {/* Mobile: settings menu containing theme toggle */}
          <div className="relative sm:hidden" ref={menuRef}>
            <button
              onClick={() => setOpen((o) => !o)}
              aria-label="Settings"
              aria-expanded={open}
              className="text-muted-foreground hover:text-foreground transition-colors p-1 -m-1"
            >
              <Settings size={16} />
            </button>
            {open && (
              <div
                role="menu"
                className="absolute right-0 mt-2 min-w-[160px] rounded-md border border-border bg-background shadow-md py-1 z-50"
              >
                <button
                  role="menuitem"
                  onClick={() => {
                    toggle();
                    setOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm text-foreground hover:bg-muted transition-colors"
                >
                  {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </button>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export default Header;
