import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Layout } from "@/components/Layout";
import { PostListRow } from "@/components/PostListRow";
import { posts, type Pillar } from "@/lib/posts";

const PILLARS: ("All" | Pillar)[] = ["All", "Engineering", "Teardown", "Compliance", "Build in Public"];

export const Route = createFileRoute("/posts/")({
  head: () => ({
    meta: [
      { title: "Posts — iotbastion" },
      { name: "description", content: "All posts on embedded security, teardowns, and CRA compliance." },
      { property: "og:title", content: "Posts — iotbastion" },
      { property: "og:description", content: "All posts on embedded security and CRA compliance." },
    ],
  }),
  component: PostsIndex,
});

function PostsIndex() {
  const [filter, setFilter] = useState<"All" | Pillar>("All");
  const filtered = filter === "All" ? posts : posts.filter((p) => p.pillar === filter);

  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-5 pt-12 pb-16">
        <h1 className="text-3xl font-bold mb-6">Posts</h1>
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
      </div>
    </Layout>
  );
}
