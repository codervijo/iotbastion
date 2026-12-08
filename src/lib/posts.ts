export type Pillar = "Engineering" | "Teardown" | "Compliance" | "Build in Public";

export interface FaqItem {
  q: string;
  a: string;
}

/** Everything a post module declares besides its body. */
export interface PostMeta {
  slug: string;
  title: string;
  excerpt: string;
  /** Original publication date — never bumped on revision (v1.H). */
  date: string;
  dateISO: string;
  /** Last substantive revision; shown in the byline and emitted as dateModified. */
  updated?: string;
  updatedISO?: string;
  pillar: Pillar;
  /** Unwritten: listed and routed in dev only, absent from production builds. */
  draft?: boolean;
  /** Post-specific FAQ (v1.I). No FAQ section renders when absent. */
  faq?: FaqItem[];
}

export interface Post extends PostMeta {
  body: string;
  readTime: string;
}

// One module per post in ./bodies/<slug>.ts exporting `meta` and `body`.
// Adding a post = adding a file; nothing here needs editing.
const modules = import.meta.glob<{ meta: PostMeta; body: string }>("./bodies/*.ts", {
  eager: true,
});

// Reading time is DERIVED from the body, never hand-written. The previous
// hardcoded values had drifted into fiction (a 541-word post advertised as
// "12 min read"), and any hand-maintained figure drifts again the moment a
// body is edited. WORDS_PER_MINUTE is a stated convention, not a measurement.
// ‹FILL› prompts are excluded: production strips them.
const WORDS_PER_MINUTE = 200;

function readingTime(body: string): string {
  const words = body
    .replace(/<blockquote class="fill-me">[\s\S]*?<\/blockquote>/g, "")
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return `${Math.max(1, Math.round(words / WORDS_PER_MINUTE))} min read`;
}

/** Newest first. */
export const posts: Post[] = Object.values(modules)
  .map((m) => ({ ...m.meta, body: m.body, readTime: readingTime(m.body) }))
  .filter((p) => !(p.draft && import.meta.env.PROD))
  .sort((a, b) => b.dateISO.localeCompare(a.dateISO) || a.slug.localeCompare(b.slug));

export function getPost(slug: string): Post | undefined {
  return posts.find((p) => p.slug === slug);
}

export function getAdjacentPosts(slug: string) {
  const i = posts.findIndex((p) => p.slug === slug);
  return {
    prev: i > 0 ? posts[i - 1] : undefined,
    next: i >= 0 && i < posts.length - 1 ? posts[i + 1] : undefined,
  };
}
