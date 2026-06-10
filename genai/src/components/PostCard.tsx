import { Link } from "@tanstack/react-router";
import type { Post } from "@/lib/posts";
import { PillarTag } from "./PillarTag";

export function PostCard({ post }: { post: Post }) {
  return (
    <article className="group py-6 border-b border-border last:border-0">
      <div className="flex items-center gap-3 mb-2">
        <PillarTag pillar={post.pillar} />
        <span className="font-sans text-xs text-muted-foreground">
          {post.date} · {post.readTime}
        </span>
      </div>
      <h3 className="font-sans text-xl font-bold leading-snug mb-2">
        <Link
          to="/posts/$slug"
          params={{ slug: post.slug }}
          className="text-foreground hover:text-accent transition-colors"
        >
          {post.title}
        </Link>
      </h3>
      <p className="text-[17px] text-muted-foreground leading-relaxed">{post.excerpt}</p>
    </article>
  );
}
