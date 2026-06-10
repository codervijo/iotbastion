import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { PostCard } from "@/components/PostCard";
import { EmailSignupCard } from "@/components/EmailSignup";
import { posts } from "@/lib/posts";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "iotbastion — IoT security for engineers shipping the device" },
      {
        name: "description",
        content:
          "Weekly engineering deep-dives, vulnerability teardowns, and CRA compliance guidance for embedded engineers. Written by a practicing engineer, not a vendor.",
      },
      { property: "og:title", content: "iotbastion — IoT security for engineers shipping the device" },
      {
        property: "og:description",
        content: "Weekly engineering deep-dives and CRA compliance, by an embedded engineer.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <Layout>
      <section className="mx-auto max-w-3xl px-5 pt-10 pb-8 border-b border-border">
        <h1 className="text-[1.75rem] sm:text-[2.125rem] font-bold leading-[1.15] tracking-tight text-foreground mb-3">
          IoT security for the engineers who have to ship the device.
        </h1>
        <p className="text-[1.05rem] text-muted-foreground leading-relaxed mb-5 max-w-2xl">
          Weekly engineering deep-dives, vulnerability teardowns, and CRA compliance guidance — written by a practicing embedded engineer, not a vendor.
        </p>
        <Link
          to="/cra-checklist"
          className="inline-block font-sans text-sm font-medium bg-accent text-accent-foreground px-5 py-2.5 rounded hover:opacity-90 transition-opacity"
        >
          Get the CRA Compliance Checklist →
        </Link>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-10">
        <h2 className="font-sans text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground mb-2">
          Latest posts
        </h2>
        <div>
          {posts.slice(0, 6).map((p) => (
            <PostCard key={p.slug} post={p} />
          ))}
        </div>
        <div className="mt-6">
          <Link
            to="/posts"
            className="font-sans text-sm text-accent hover:underline underline-offset-4"
          >
            All posts →
          </Link>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-5">
        <EmailSignupCard />
      </div>
    </Layout>
  );
}
