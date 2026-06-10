import { useState, useEffect } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { PillarTag } from "@/components/PillarTag";
import { EmailSignupInline, EmailSignupCard } from "@/components/EmailSignup";
import { FAQ } from "@/components/FAQ";
import { getPost, getAdjacentPosts } from "@/lib/posts";

export const Route = createFileRoute("/posts/$slug")({
  loader: ({ params }) => {
    const post = getPost(params.slug);
    if (!post) throw notFound();
    return { post };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { post } = loaderData;
    return {
      meta: [
        { title: `${post.title} — iotbastion` },
        { name: "description", content: post.excerpt },
        { property: "og:title", content: post.title },
        { property: "og:description", content: post.excerpt },
        { property: "article:published_time", content: post.dateISO },
        { property: "article:author", content: "Vik Thomas" },
      ],
    };
  },
  notFoundComponent: () => (
    <Layout>
      <div className="mx-auto max-w-3xl px-5 py-24 text-center">
        <h1 className="text-2xl font-bold mb-2">Post not found</h1>
        <Link to="/posts" className="text-accent hover:underline">All posts →</Link>
      </div>
    </Layout>
  ),
  component: PostPage,
});

const FAQ_ITEMS = [
  {
    q: "Does this apply to products I shipped before the CRA enforcement date?",
    a: "Products placed on the market before December 11, 2027 are not in scope for the essential requirements, but vulnerability reporting obligations under Article 14 apply to all in-scope products from September 11, 2026.",
  },
  {
    q: "Is a TPM required for secure boot to count under the CRA?",
    a: "No. The CRA is technology-neutral. What it requires is a verifiable chain of trust rooted in immutable hardware — an OTP-fused public key in MCU ROM satisfies that as well as a discrete TPM for most embedded products.",
  },
  {
    q: "What about products that can't fit asymmetric crypto on the part?",
    a: "Symmetric chain-of-trust with per-device key provisioning is acceptable if you can demonstrate the key management process. Document the threat model; an auditor will ask.",
  },
];

function PostPage() {
  const { post } = Route.useLoaderData();
  const { prev, next } = getAdjacentPosts(post.slug);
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
    <Layout>
      <div
        className="fixed top-0 left-0 h-[3px] bg-accent z-50 transition-[width] duration-100 ease-out"
        style={{ width: `${progress}%` }}
        aria-hidden="true"
      />
      <article className="mx-auto max-w-3xl px-5 pt-12 pb-20">
        <header className="mb-10">
          <div className="mb-4">
            <PillarTag pillar={post.pillar} />
          </div>
          <h1 className="text-[2rem] sm:text-[2.5rem] font-bold leading-[1.15] tracking-tight mb-4">
            {post.title}
          </h1>
          <div className="font-sans text-sm text-muted-foreground">
            by <span className="text-foreground">Vik Thomas</span> · {post.date} · {post.readTime}
          </div>
        </header>

        <div
          className="prose-post"
          dangerouslySetInnerHTML={{ __html: post.body }}
        />

        <EmailSignupInline />

        <section className="mt-12">
          <h2 className="font-sans text-xl font-bold mb-4">FAQ</h2>
          <FAQ items={FAQ_ITEMS} />
        </section>

        <section className="mt-14 pt-8 border-t border-border">
          <h3 className="font-sans text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground mb-2">
            What I'm writing about next
          </h3>
          <p className="text-foreground/90 leading-relaxed">
            A bench walkthrough of CRA Annex I, requirement by requirement, against a real ESP32-based product — what passes, what fails, and what an auditor will probably argue about.
          </p>
        </section>

        <EmailSignupCard />

        <p className="font-sans text-sm text-muted-foreground italic text-center my-10">
          If this was useful, the best compliment is forwarding it to a teammate.
        </p>

        <nav className="mt-10 pt-6 border-t border-border flex justify-between gap-4 font-sans text-sm">
          {prev ? (
            <Link to="/posts/$slug" params={{ slug: prev.slug }} className="text-muted-foreground hover:text-accent transition-colors max-w-[45%]">
              <div className="text-xs uppercase tracking-wider mb-1">← Previous</div>
              <div className="text-foreground">{prev.title}</div>
            </Link>
          ) : <span />}
          {next ? (
            <Link to="/posts/$slug" params={{ slug: next.slug }} className="text-muted-foreground hover:text-accent transition-colors text-right max-w-[45%]">
              <div className="text-xs uppercase tracking-wider mb-1">Next →</div>
              <div className="text-foreground">{next.title}</div>
            </Link>
          ) : <span />}
        </nav>
      </article>
    </Layout>
  );
}
