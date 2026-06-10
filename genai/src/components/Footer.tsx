import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="border-t border-border mt-24">
      <div className="mx-auto max-w-3xl px-5 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-sans text-sm text-muted-foreground">
        <div className="font-mono text-foreground">iotbastion</div>
        <div className="flex items-center gap-5">
          <a href="/rss.xml" className="hover:text-foreground transition-colors">RSS</a>
          <Link to="/about" className="hover:text-foreground transition-colors">Contact</Link>
          <Link to="/about" className="hover:text-foreground transition-colors">About</Link>
        </div>
        <div className="text-xs">© {new Date().getFullYear()} Vik Thomas</div>
      </div>
    </footer>
  );
}
