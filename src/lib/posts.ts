export type Pillar = "Engineering" | "Teardown" | "Compliance" | "Build in Public";

export interface Post {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  dateISO: string;
  readTime: string;
  pillar: Pillar;
  body: string;
}

const placeholderBody = `
<p>This post is part of the iotbastion editorial calendar. The full text is being drafted — placeholder content below so the template can be reviewed.</p>

<h2>Why this matters</h2>

<p>Embedded engineers ship products under constraints that don't exist in the rest of software: ROM-fixed bootloaders, parts on five-year backorder, customers in the field for a decade. Security guidance written for cloud teams falls apart on the bench.</p>

<p>This series exists to close that gap with reproducible technical detail, not vendor talking points.</p>

<h3>What to expect</h3>

<ul>
  <li>Bench-verified procedures, not slideware</li>
  <li>Code that compiles against the toolchains people actually use</li>
  <li>Compliance mapped to the silicon, not to a checklist generator</li>
</ul>

<p>If you want the full draft when it lands, the email list at the bottom of the page is the only way I notify subscribers.</p>
`;

const secureBootBody = `
<p>Secure boot gets pitched as a single switch in the reference manual. It isn't. It's a chain — every link verifies the next one, and the chain only matters if it terminates at something you actually trust. Most embedded teams I've worked with implement the first link, get a green build, and ship.</p>

<p>That worked, professionally and legally, for about fifteen years. Under the EU Cyber Resilience Act, it won't.</p>

<h2>The chain, in order</h2>

<p>A correct secure boot does four things, in this sequence, with no gaps:</p>

<ol>
  <li>Immutable ROM verifies the first-stage bootloader against a public key fused into the silicon.</li>
  <li>First-stage bootloader verifies the second-stage / RTOS image against a key it carries — not the same key.</li>
  <li>The application image is verified before its reset vector executes.</li>
  <li>Anti-rollback counters prevent a signed-but-vulnerable older image from being re-flashed.</li>
</ol>

<p>If any link is missing, the chain isn't broken — it's absent. A signed bootloader that boots an unsigned application is a wrapper around an attack surface, not a defense.</p>

<h2>Where teams actually stop</h2>

<p>In my experience reviewing field firmware for motor-control and gateway products, the cutoff is almost always between step 2 and step 3. The reasoning sounds familiar:</p>

<blockquote>"The bootloader is signed and the bootloader will only flash signed images, so the application is implicitly trusted."</blockquote>

<p>Implicit trust is the entire problem. The application sits in the same flash region the bootloader does. Anything with JTAG, a flash programmer, or an unbounded firmware-update path writes there directly. The bootloader's signature check on incoming updates is irrelevant to a write that bypasses the bootloader.</p>

<h3>A minimal verification</h3>

<pre><code class="language-c">// In the bootloader, BEFORE jumping to app_entry()
if (!verify_signature(APP_FLASH_BASE, app_header.length,
                      app_header.signature, &app_pubkey)) {
    enter_recovery_mode();
    // do not return
}

// Anti-rollback: app version must be >= fused minimum
if (app_header.version < otp_read_min_app_version()) {
    enter_recovery_mode();
}

jump_to(app_entry);
</code></pre>

<p>Two checks. Both have to be present. Both have to be in the bootloader, not in the application. An application cannot prove its own integrity for the same reason a person cannot prove they aren't lying.</p>

<h2>The CRA reporting clock</h2>

<p>Under Article 14 of the CRA, a manufacturer has <strong>24 hours</strong> to send an early-warning notification of an actively exploited vulnerability to ENISA and the CSIRT of the member state where the manufacturer is established. Seventy-two hours for the full notification. Fourteen days to confirm whether mitigation is available.</p>

<p>A half-implemented secure boot turns one CVE into a fleet-wide reporting event. If your update channel is the only verification surface and that channel is bypassable, every device with the affected image is in scope.</p>

<h2>What to do on Monday</h2>

<ul>
  <li>Diagram your chain of trust. ROM → BL1 → BL2 → app. Mark every link with the key it uses and where that key lives.</li>
  <li>For every link without a verification step, write down the threat model that justifies skipping it. If you can't, it's a gap.</li>
  <li>Add anti-rollback. OTP fuses or a monotonic counter — pick one and burn it.</li>
  <li>Test the failure path. A debugger-attached flash write of a tampered image must drop you into recovery, not into a brick and not into the tampered image.</li>
</ul>

<p>Secure boot isn't "turn it on." It's "build the chain, test the chain, and accept that the chain is now part of your bill of materials."</p>
`;

export const posts: Post[] = [
  {
    slug: "secure-boot-isnt-just-turn-it-on",
    title: 'Secure Boot Isn\'t "Just Turn It On" — What Embedded Engineers Actually Miss',
    excerpt:
      "Secure boot is a chain of trust, not a checkbox. Most embedded teams implement the first link (ROM verifies the bootloader) and stop. Under the EU Cyber Resilience Act, a half-implemented secure boot won't just be a security problem — it'll be a compliance problem with a 24-hour reporting clock.",
    date: "April 14, 2026",
    dateISO: "2026-04-14",
    readTime: "12 min read",
    pillar: "Engineering",
    body: secureBootBody,
  },
  {
    slug: "reading-jtag-output-locked-out",
    title: "Reading JTAG Output When You've Locked Yourself Out",
    excerpt:
      "Fuses blown, debug disabled, and a brick on the bench. A walkthrough of the side-channels that still leak useful state — and the ones that don't.",
    date: "April 28, 2026",
    dateISO: "2026-04-28",
    readTime: "9 min read",
    pillar: "Engineering",
    body: placeholderBody,
  },
  {
    slug: "eu-cra-what-every-embedded-engineer-should-know",
    title: "EU Cyber Resilience Act: What Every Embedded Engineer Should Know Before September 11, 2026",
    excerpt:
      "The CRA reporting obligations land before the full essential-requirements regime. Here is the working engineer's read of what changes first and what to have on the bench.",
    date: "May 5, 2026",
    dateISO: "2026-05-05",
    readTime: "14 min read",
    pillar: "Compliance",
    body: placeholderBody,
  },
  {
    slug: "sbom-for-embedded-firmware",
    title: "SBOM for Embedded Firmware: Why Your Python-Generated List Won't Pass a CRA Audit",
    excerpt:
      "A pip-freeze-style SBOM ignores half of what's in a firmware image: vendor blobs, ROM patches, RTOS forks, board-support packages. What an auditor will actually expect.",
    date: "May 12, 2026",
    dateISO: "2026-05-12",
    readTime: "11 min read",
    pillar: "Compliance",
    body: placeholderBody,
  },
  {
    slug: "teardown-badbox-2-botnet",
    title: "Teardown: How the BadBox 2.0 Botnet Reached 10M Devices Through Pre-Installed Malware",
    excerpt:
      "A walk through the supply-chain path that put the same payload on a million unrelated Android TV boxes — and what the embedded equivalent looks like in your own factory line.",
    date: "May 19, 2026",
    dateISO: "2026-05-19",
    readTime: "15 min read",
    pillar: "Teardown",
    body: placeholderBody,
  },
  {
    slug: "can-bus-security-weak-points",
    title: "CAN Bus Security: What 10 Years of Motor Control Taught Me About the Protocol's Weak Points",
    excerpt:
      "CAN was designed for trust between cooperating MCUs in a sealed enclosure. Every modern attack against it exploits the same assumption. Notes from a decade on the bench.",
    date: "May 26, 2026",
    dateISO: "2026-05-26",
    readTime: "13 min read",
    pillar: "Engineering",
    body: placeholderBody,
  },
];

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
