import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "teardown-badbox-2-botnet",
  title: "BadBox 2.0 Teardown: The Botnet That Shipped in the Firmware",
  excerpt:
    "BadBox 2.0 didn't exploit a bug. Its backdoor was in the image when the box left the factory. What failed, why the device counts disagree, and what a firmware team's process has to catch.",
  date: "May 19, 2026",
  dateISO: "2026-05-19",
  updated: "December 7, 2026",
  updatedISO: "2026-12-07",
  pillar: "Teardown",
  faq: [
    {
      q: "How many devices are infected with BadBox 2.0?",
      a: "It depends on whose measurement and when. HUMAN's Satori team reported roughly one million infected devices in March 2025, based on what its own platform observed. Google's federal complaint states that as of April 2025 the botnet comprised more than ten million infected devices. The FBI's June 2025 PSA says only 'millions'. The figures come from different vantage points and dates, so treat them as a range, not a contradiction.",
    },
    {
      q: "Which devices does BadBox 2.0 affect?",
      a: "Uncertified, off-brand devices running a modified Android Open Source Project (AOSP) build: TV streaming boxes, tablets, digital projectors and aftermarket car infotainment units. Google's complaint is explicit that the infected devices are not Android TV OS or Play Protect-certified Android devices.",
    },
    {
      q: "How do I tell if an Android TV box has BadBox malware?",
      a: "The FBI lists indicators: the device asks you to disable Google Play Protect, it is marketed as 'unlocked' or able to stream free content, it comes from a brand you don't recognise, it is not Play Protect certified, it needs apps from unofficial marketplaces, or your network shows unexplained traffic. None of these proves infection on its own. Because the backdoor can be in the firmware image, a factory reset does not reliably remove it.",
    },
    {
      q: "Has BadBox 2.0 been shut down?",
      a: "It has been disrupted, not eliminated. HUMAN and partners sinkholed some of its domains, Google removed apps from Play and updated Play Protect to block BadBox-associated apps, and Google sued the operators in July 2025. Infected devices that are already in homes keep their compromised firmware.",
    },
    {
      q: "What does BadBox mean for an embedded team that isn't selling cheap TV boxes?",
      a: "The attack path is the factory and the image pipeline, not a code bug. Any product whose firmware passes through a contract manufacturer, an ODM, or a third-party BSP can carry code you didn't write. The controls that catch it are signed images verified by secure boot with keys you hold, a reproducible build whose hash you check at end-of-line, and an SBOM you can diff against what's actually on the device.",
    },
  ],
};

export const body = `
<p>BadBox 2.0 is a botnet of off-brand Android devices — TV streaming boxes, tablets, projectors and aftermarket car infotainment units — whose backdoor was, in many cases, installed before the customer ever opened the box. According to <a href="https://storage.courtlistener.com/recap/gov.uscourts.nysd.643466/gov.uscourts.nysd.643466.22.0.pdf" rel="noopener">Google's complaint in federal court</a>, the operators "purchase[] devices from a handful of Chinese manufacturers and install[] a modified version of AOSP" so the device phones home to command-and-control servers "when they are powered on for the first time." There is no CVE to patch. The firmware image itself was the attack.</p>

<p>That is why BadBox belongs in a firmware engineer's reading list even if you have never shipped a TV box. Every other teardown in this series — <a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a>, <a href="/posts/teardown-krack-wpa2/">KRACK</a>, <a href="/posts/teardown-ripple20-treck/">Ripple20</a> — is about a defect somebody wrote by accident. BadBox is about code somebody put there on purpose, in the part of your process you probably trust most: the image that goes onto the flash at the factory.</p>

<h2>What BadBox 2.0 actually is</h2>

<p>The primary sources agree on the shape of the operation, if not the size:</p>

<ul>
  <li><strong>The predecessor.</strong> Google says that in 2023 it worked with security firms and German law enforcement on the original BadBox, discovering "over 74,000 Android devices infected with malware that created 'backdoors' on the devices that connected to a command-and-control server when powered on for the first time" (<a href="https://storage.courtlistener.com/recap/gov.uscourts.nysd.643466/gov.uscourts.nysd.643466.22.0.pdf" rel="noopener">complaint, ¶29</a>). German authorities disrupted it.</li>
  <li><strong>The sequel.</strong> While watching the remaining BadBox infrastructure, Google and its partners found new servers hosting malware aimed at AOSP devices, which led to BadBox 2.0 — "a major expansion and adaptation" run by many of the same actors (complaint, ¶30).</li>
  <li><strong>The research.</strong> HUMAN's Satori threat-intelligence team published the BadBox 2.0 investigation in March 2025 with Google, Trend Micro, Shadowserver and others. As <a href="https://thehackernews.com/2025/03/badbox-20-botnet-infects-1-million.html" rel="noopener">reported by The Hacker News</a>, HUMAN named the core backdoor <strong>BB2DOOR</strong>, described it as based on the Triada Android malware, and noted some overlap with Vo1d, another malware family that targets off-brand Android TV boxes.</li>
  <li><strong>The government warning.</strong> The FBI's <a href="https://www.ic3.gov/PSA/2025/PSA250605" rel="noopener">June 5, 2025 public service announcement (I-060525-PSA)</a> warned that BadBox 2.0 uses home IoT devices as residential proxies, and that "most of the infected devices were manufactured in China."</li>
  <li><strong>The lawsuit.</strong> On July 17, 2025, Google <a href="https://blog.google/technology/safety-security/google-taking-legal-action-against-the-badbox-20-botnet/" rel="noopener">announced it had sued the operators</a> in New York federal court (Case 1:25-cv-04503, S.D.N.Y.), calling BadBox 2.0 "the largest known botnet of internet-connected TVs."</li>
</ul>

<h2>Why the device counts disagree</h2>

<p>You will see "1 million" and "10 million" quoted about the same botnet, sometimes in the same article. Both have a primary source, and they measure different things at different times:</p>

<table>
  <thead>
    <tr><th>Source</th><th>Date</th><th>Figure</th><th>What it measures</th></tr>
  </thead>
  <tbody>
    <tr><td>HUMAN Satori, via <a href="https://thehackernews.com/2025/03/badbox-20-botnet-infects-1-million.html" rel="noopener">The Hacker News</a></td><td>March 2025</td><td>Up to ~1 million devices</td><td>Infected devices observed by HUMAN's own platform; Brazil 37.6%, US 18.2%, Mexico 6.3%, Argentina 5.3%</td></tr>
    <tr><td><a href="https://storage.courtlistener.com/recap/gov.uscourts.nysd.643466/gov.uscourts.nysd.643466.22.0.pdf" rel="noopener">Google complaint, ¶39</a></td><td>"As of April 2025"</td><td>"More than ten million"</td><td>Google's estimate of the whole botnet, as alleged in litigation</td></tr>
    <tr><td><a href="https://www.ic3.gov/PSA/2025/PSA250605" rel="noopener">FBI IC3 PSA</a></td><td>June 2025</td><td>"Millions"</td><td>No specific count given</td></tr>
  </tbody>
</table>

<p>A vendor's telemetry sees only the devices that touch its platform; a platform owner with first-boot and app-install signals sees more. Neither number is wrong, and neither is a census. If you need to quote one, quote it with its source and date.</p>

<h2>How the infection works</h2>

<p>Google's complaint (¶47–50) describes two entry paths that converge on the same result:</p>

<h3>Path 1: pre-installed in the firmware image</h3>

<p>The operators buy devices from manufacturers and flash a modified AOSP build carrying the backdoor. On first power-up the device connects to the operators' C2 servers, which can then tell it to download further payloads for ad fraud and other crime (¶48). The Hacker News's summary of HUMAN's research adds a variant: the backdoor is either a pre-installed component or fetched from a remote server on first boot.</p>

<p>From the device's point of view, nothing is wrong. The bootloader loads the image it was given. Whatever verification exists checks the image against a key controlled by whoever built that image — and in this supply chain, that is the attacker.</p>

<h3>Path 2: an "evil twin" app</h3>

<p>The backdoor also hides in apps. The operators publish benign versions of apps (sometimes on Google Play) and malicious lookalikes on unofficial marketplaces; users of uncertified devices are pushed to install them (¶49). HUMAN counted more than 200 trojanized versions of popular apps distributed through third-party stores, and Google removed 24 apps from Play as part of the March 2025 disruption (<a href="https://thehackernews.com/2025/03/badbox-20-botnet-infects-1-million.html" rel="noopener">The Hacker News</a>).</p>

<p>Google is specific that this path works because the devices lack Play Protect: the malware connects to C2 "provided the device is not equipped with Google Play Protect" (¶49). The infected devices "do not have the latest AOSP security updates, nor do they have Google's protections" (¶40).</p>

<h3>What the backdoor is used for</h3>

<ul>
  <li><strong>Residential proxies.</strong> Access to infected devices is sold so other criminals can route traffic through a household IP address. The complaint reproduces one reseller's price list: $13.90 per 5 GB up to $1,390 for 500 GB, converted by Google from yuan (¶57).</li>
  <li><strong>Ad fraud.</strong> Hidden ads and hidden browser sessions that load ad-heavy sites, plus fake clicks on real ads (¶3, ¶59).</li>
  <li><strong>Optionality.</strong> Persistent C2 access means the operator can push anything: the complaint names DDoS and ransomware as things the botnet "could be used" for (¶1).</li>
</ul>

<h2>Which layer failed</h2>

<p>Walk down the stack and ask where a control would have had to sit:</p>

<table>
  <thead>
    <tr><th>Layer</th><th>What happened</th><th>Would a standard control have caught it?</th></tr>
  </thead>
  <tbody>
    <tr><td>Silicon / ROM boot</td><td>Not implicated in the public record</td><td>Secure boot only helps if the brand owner holds the signing key. If the image builder signs, secure boot faithfully boots the backdoor.</td></tr>
    <tr><td>OS image</td><td>Modified AOSP with backdoor; missing security updates (¶40, ¶48)</td><td>Yes — a reproducible build plus a hash check against the golden image at end-of-line.</td></tr>
    <tr><td>First-boot behaviour</td><td>Connects to attacker C2 (¶48)</td><td>Yes — an egress allowlist test in production QA would show traffic to domains nobody on the team recognises.</td></tr>
    <tr><td>App ecosystem</td><td>Trojanized apps from unofficial stores (¶49)</td><td>Partially — platform certification and app vetting, which these devices lacked.</td></tr>
    <tr><td>Update path</td><td>Devices didn't receive AOSP security updates (¶40)</td><td>No update channel controlled by the brand owner means no remediation, ever.</td></tr>
  </tbody>
</table>

<p>The failure is not a bug in a parser. It is the absence of a chain of custody between the source code the brand owner thinks it ships and the bits that end up on the flash.</p>

<h2>The embedded equivalent in your own factory</h2>

<p>BadBox targeted the cheapest end of consumer electronics, where the "brand" is often a listing name and the image comes from whoever made the board. But the same chain exists in professional products: an ODM builds your board, a contract manufacturer programs it, and a silicon vendor's BSP ships prebuilt blobs nobody on your team has read. Each of those is a place where code you didn't write can land in the image.</p>

<p>The question to ask your own process: <em>if someone at the programming station flashed a different image with the same version string, what would notice?</em></p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — one or two paragraphs from your own bench: how images actually got onto boards at a contract manufacturer you've worked with (who held the image, who held signing keys, what end-of-line test ran), and whether that process would have noticed a substituted image. Skip it if you have nothing first-hand; the post stands without it.</blockquote>

<h2>What would have caught it: a firmware team's controls</h2>

<h3>1. Secure boot with keys the brand owner holds</h3>

<p>Secure boot is necessary and nowhere near sufficient. It proves that the image was signed by the holder of a particular key. If that key lives at the ODM, or the vendor's development key was never replaced, it proves nothing about intent. The control that matters is key custody: production signing keys generated and held by you (ideally in an HSM), fuse-burned public key hashes for your key only, and debug or "test key" paths disabled before devices leave the line. The practical pitfalls are in <a href="/posts/secure-boot-isnt-just-turn-it-on/">why secure boot isn't just "turn it on"</a>.</p>

<h3>2. Reproducible builds and an end-of-line image check</h3>

<p>If your build is reproducible, the hash of the released image is a fact you can publish internally. The end-of-line tester can read back the flash (or the measured boot log, if your platform has one) and compare. A substituted image fails the line. This is the single cheapest control against BadBox-style insertion and the one most teams skip.</p>

<h3>3. An SBOM you can diff against the device</h3>

<p>An SBOM is usually discussed as a vulnerability-tracking tool. Here it is an integrity tool: an inventory of what should be in the image, so an unexpected package, service or system app stands out. HUMAN's finding that BB2DOOR derives from Triada is the kind of thing a component inventory and a package diff would surface. See <a href="/posts/sbom-for-embedded-firmware/">SBOMs for embedded firmware</a> for how to generate one that covers the BSP and blobs, not just your application.</p>

<h3>4. First-boot network behaviour as a QA test</h3>

<p>Every BadBox device called home on first power-up (¶48). Power a production sample on a monitored network and record every DNS lookup and connection in the first hour. Anything not on your allowlist is a release blocker. It costs a test jig, a switch with port mirroring, and an afternoon.</p>

<h3>5. An update path you control</h3>

<p>The complaint's description of the devices — no recent AOSP security updates (¶40) — is the other half of the story. A device without a vendor-controlled, signed update channel can't be fixed after the fact, whatever is found. Once the image is compromised at the factory, the only remediation is a signed image from the legitimate owner replacing it.</p>

<h2>How BadBox maps to the EU Cyber Resilience Act</h2>

<p>The CRA (<a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj" rel="noopener">Regulation (EU) 2024/2847</a>) would treat a BadBox-style device as a straightforward non-conformity, and it puts the obligation on the manufacturer — the entity whose name is on the product — not on whoever built the board. The relevant text:</p>

<table>
  <thead>
    <tr><th>CRA provision</th><th>What it says (paraphrased)</th><th>BadBox failure</th></tr>
  </thead>
  <tbody>
    <tr><td>Annex I, Part I(2)(a)</td><td>Placed on the market without known exploitable vulnerabilities</td><td>A pre-installed backdoor is the definition of known and exploitable — to whoever installed it</td></tr>
    <tr><td>Annex I, Part I(2)(f)</td><td>Protect integrity of programs and configuration against unauthorised modification</td><td>Modified AOSP image</td></tr>
    <tr><td>Annex I, Part I(2)(c)</td><td>Vulnerabilities can be addressed through security updates</td><td>No security updates (¶40)</td></tr>
    <tr><td>Annex I, Part I(2)(i)</td><td>Minimise negative impact on the availability of other devices or networks</td><td>Residential proxy and ad-fraud traffic aimed at third parties</td></tr>
    <tr><td>Annex I, Part II(1)</td><td>Identify and document components, including an SBOM</td><td>Nobody downstream could see what was in the image</td></tr>
    <tr><td>Article 13(5)</td><td>Due diligence when integrating third-party components</td><td>The ODM's image is a third-party component</td></tr>
    <tr><td>Article 14</td><td>Report actively exploited vulnerabilities and severe incidents: early warning within 24 hours, notification within 72 hours</td><td>A manufacturer who learned its shipped fleet was enrolled in a botnet would be on the Article 14 clock</td></tr>
  </tbody>
</table>

<p>The Article 14 row is the one in force now: reporting has applied since 11 September 2026, ahead of full conformity in December 2027. The working detail of the 24-hour, 72-hour and 14-day clocks is in <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">the CRA guide for embedded engineers</a>, and the controls above line up with the <a href="/cra-checklist/">CRA checklist</a>.</p>

<h2>If you already have an off-brand box on your network</h2>

<p>For readers who arrived here asking about a device they own: the FBI's guidance is to assess IoT devices on the home network for suspicious activity, avoid apps from unofficial marketplaces that advertise free streaming, keep firmware updated, and report suspected compromise at <a href="https://www.ic3.gov/" rel="noopener">ic3.gov</a> (<a href="https://www.ic3.gov/PSA/2025/PSA250605" rel="noopener">PSA I-060525-PSA</a>). Because the backdoor can live in the firmware image, a factory reset restores the image that shipped — including the backdoor. Unplugging the device is the only fix you fully control.</p>

<h2>Related teardowns</h2>

<ul>
  <li><a href="/posts/teardown-ripple20-treck/">Ripple20</a> — a supply-chain problem of a different kind: a TCP/IP stack nobody knew they shipped</li>
  <li><a href="/posts/teardown-urgent-11-ipnet/">URGENT/11</a> — the same pattern in IPnet inside VxWorks</li>
  <li><a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a> — airborne kernel RCE through the Bluetooth stack</li>
  <li><a href="/posts/teardown-krack-wpa2/">KRACK</a> — when the protocol spec itself leads implementations astray</li>
</ul>
`;
