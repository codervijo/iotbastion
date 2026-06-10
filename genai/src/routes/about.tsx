import { createFileRoute } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { EmailSignupCard } from "@/components/EmailSignup";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — iotbastion" },
      {
        name: "description",
        content: "iotbastion is an IoT security publication by Vik Thomas, a practicing embedded engineer.",
      },
      { property: "og:title", content: "About — iotbastion" },
      {
        property: "og:description",
        content: "Why this site exists, written by a practicing embedded engineer.",
      },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <Layout>
      <article className="mx-auto max-w-2xl px-5 pt-16 pb-20">
        <h1 className="text-[2.25rem] font-bold leading-tight mb-8">About iotbastion</h1>

        <div className="prose-post">
          <p>
            I'm Vik Thomas. I write firmware for a living — motor control and connected industrial gear, mostly Cortex-M class parts running an RTOS or bare metal. I've been doing it for about ten years, the last four of which have been some flavor of "make the existing product talk to the cloud without burning it down."
          </p>

          <p>
            iotbastion exists because the writing I needed didn't. Vendor blogs sell SDKs. Academic papers describe attacks on parts I can't buy. The middle ground — what a senior firmware engineer needs to actually ship a connected product that survives a CVE — is mostly missing. So I started writing the posts I wish I'd been able to find.
          </p>

          <p>
            The other reason this site exists is the EU Cyber Resilience Act. The CRA is the first regulation that makes embedded security a hard delivery requirement rather than a soft commitment to "best practices." A lot of teams I talk to are still treating it like a paperwork problem. It is not. It is a firmware problem with a paperwork wrapper.
          </p>

          <p>
            I once shipped a product with a secure boot that verified the bootloader but not the application. The bootloader was signed. The flash region the application sat in was writable from JTAG. That was a $2M recall. I am not interested in helping anyone repeat that.
          </p>

          <p>
            Everything here is bench-verified or it's labeled as not bench-verified. No sponsored content. No affiliate links. No "AI-assisted" SEO grass. If a post is wrong, email me and I'll fix it and credit you.
          </p>

          <h2>What you'll find here</h2>

          <ul>
            <li><strong>Engineering deep-dives</strong> — the long technical pieces. Secure boot, JTAG defense, fuzzing constrained firmware, the things you can do on Monday.</li>
            <li><strong>Teardowns</strong> — public vulnerability disclosures, walked through from the embedded engineer's perspective. What went wrong, what would have caught it, what to copy.</li>
            <li><strong>Compliance</strong> — CRA, RED, ETSI EN 303 645. Mapped to code, not to lawyer paragraphs.</li>
            <li><strong>Build in Public</strong> — what I'm shipping, what's broken, what I'd do differently. Less polish, more honesty.</li>
          </ul>
        </div>

        <EmailSignupCard />
      </article>
    </Layout>
  );
}
