import { Link } from "@tanstack/react-router";
import type { Post } from "@/lib/posts";
import { PillarTag } from "./PillarTag";

export function PostListRow({ post }: { post: Post }) {
  return (
    <li className="py-5 border-b border-border last:border-0">
      <div className="flex items-baseline justify-between gap-4 mb-1.5 flex-wrap">
        <Link
          to="/posts/$slug"
          params={{ slug: post.slug }}
          className="font-sans font-semibold text-foreground hover:underline underline-offset-4 text-[17px] flex-1 min-w-0"
        >
          {post.title}
        </Link>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-sans text-xs text-muted-foreground">{post.date}</span>
          <PillarTag pillar={post.pillar} />
        </div>
      </div>
      <p className="text-[15px] text-muted-foreground leading-snug">{post.excerpt}</p>
    </li>
  );
}
