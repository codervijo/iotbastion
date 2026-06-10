import { useState, type FormEvent } from "react";

function useSubmit() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) return;
    setDone(true);
  };
  return { email, setEmail, done, onSubmit };
}

export function EmailSignupInline() {
  const { email, setEmail, done, onSubmit } = useSubmit();
  return (
    <div className="my-10 not-prose">
      <p className="font-sans text-sm text-foreground mb-3 leading-snug">
        Shipping before December 2027? Grab the <strong>CRA Compliance Checklist for Embedded Engineers</strong> — free, 3 pages, no marketing.
      </p>
      {done ? (
        <p className="font-sans text-sm text-accent">Thanks. Check your inbox.</p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@firmware.co"
            className="flex-1 font-sans text-sm bg-transparent border-b border-border py-2 focus:outline-none focus:border-accent transition-colors"
          />
          <button
            type="submit"
            className="font-sans text-sm font-medium text-accent hover:underline underline-offset-4"
          >
            Subscribe →
          </button>
        </form>
      )}
    </div>
  );
}

export function EmailSignupCard({
  title = "One post a week, plus the CRA checklist on signup.",
  subtitle = "No marketing.",
  buttonLabel = "Subscribe",
}: {
  title?: string;
  subtitle?: string;
  buttonLabel?: string;
}) {
  const { email, setEmail, done, onSubmit } = useSubmit();
  return (
    <div className="my-12 pt-8 border-t border-border">
      <p className="font-sans text-sm text-foreground mb-1">{title}</p>
      <p className="font-sans text-sm text-muted-foreground mb-4">{subtitle}</p>
      {done ? (
        <p className="font-sans text-sm text-accent">Thanks. Check your inbox.</p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@firmware.co"
            className="flex-1 font-sans text-sm bg-transparent border-b border-border py-2 focus:outline-none focus:border-accent transition-colors"
          />
          <button
            type="submit"
            className="font-sans text-sm font-medium text-accent hover:underline underline-offset-4"
          >
            {buttonLabel} →
          </button>
        </form>
      )}
    </div>
  );
}
