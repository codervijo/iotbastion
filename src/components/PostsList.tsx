import { useState } from "react";
import type { Post, Pillar } from "../lib/posts";
import { PostListRow } from "./PostListRow";

const PILLARS: ("All" | Pillar)[] = ["All", "Engineering", "Teardown", "Compliance", "Build in Public"];

export function PostsList({ posts }: { posts: Post[] }) {
  const [filter, setFilter] = useState<"All" | Pillar>("All");
  const filtered = filter === "All" ? posts : posts.filter((p) => p.pillar === filter);

  return (
    <>
      <div className="flex flex-wrap gap-1.5 mb-2 pb-6 border-b border-border">
        {PILLARS.map((p) => (
          <button
            key={p}
            onClick={() => setFilter(p)}
            className={`font-sans text-xs px-2.5 py-1 rounded-sm border transition-colors ${
              filter === p
                ? "bg-foreground text-background border-foreground"
                : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40"
            }`}
          >
            {p}
          </button>
        ))}
      </div>
      <ul>
        {filtered.map((post) => (
          <PostListRow key={post.slug} post={post} />
        ))}
      </ul>
    </>
  );
}

export default PostsList;
