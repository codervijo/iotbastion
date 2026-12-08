import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "teardown-ripple20-treck",
  title: "Ripple20 Teardown: How One Treck TCP/IP Bug Spread Through the Supply Chain",
  excerpt:
    "Ripple20 was 19 bugs in the Treck embedded TCP/IP stack, shipped inside other vendors' products for two decades. The root cause, the supply-chain path, and what an SBOM and the CRA would have changed.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Teardown",
  faq: [
    {
      q: "How do I find out whether my product contains the Treck stack?",
      a: "Check your SBOM and your supplier contracts first: Treck is licensed as source, as modifiable source, or as a static or dynamic library, and it was also sold as Zuken Elmic's KASAGO TCP/IP. If you have neither, search the firmware image for Treck's internal symbol names (JSOF's whitepaper names functions such as tfIpIncomingPacket) and ask every module and RTOS supplier in writing whether their network stack is Treck or KASAGO.",
    },
    {
      q: "Which Treck version fixes Ripple20?",
      a: "CISA advisory ICSA-20-168-01 and CERT/CC VU#257161 both point to Treck TCP/IP 6.0.1.67 or later. Patches are obtained from Treck directly, so if you consume the stack through a module or RTOS vendor, the fix reaches you only when that vendor ships it.",
    },
    {
      q: "Was Ripple20 exploited in the wild?",
      a: "CISA's advisory states that no known public exploitation had been reported to it at the time of the advisory. That is a statement about reports, not a guarantee; JSOF did build a working proof-of-concept exploit against a Digi Connect ME 9210 module.",
    },
    {
      q: "Does the CRA make me responsible for a bug in a licensed stack I did not write?",
      a: "Yes, for the product you place on the market. Article 13(5) requires due diligence when integrating third-party components, Article 13(6) requires you to report a vulnerability you find in a component to whoever maintains it and to remediate it under Annex I Part II, and an actively exploited vulnerability in your product triggers the Article 14 reporting clocks regardless of who wrote the vulnerable code.",
    },
  ],
};

export const body = `
<p><strong>Ripple20</strong> is the name JSOF gave to 19 vulnerabilities it disclosed in June 2020 in the Treck TCP/IP stack, a proprietary network stack licensed into embedded devices and RTOS products. Four were rated critical remote code execution bugs with CVSS 9 or above. The vulnerabilities were not in any one product: they were in a building block that had been integrated, rebranded and re-licensed for years, which is why the affected-vendor list read like a cross-section of the embedded industry and why the name is about ripples.</p>

<p>This teardown is written for the engineer who owns a product with a network interface and an RTOS. The question it answers is not "what is Ripple20" but "how would I have known I was affected, and what would have stopped it reaching my product."</p>

<h2>The component: what Treck is and how it gets into products</h2>

<p>Treck TCP/IP is, in the words JSOF quotes from Treck itself in its <a href="https://www.jsof-tech.com/disclosures/ripple20/">technical whitepaper</a>, designed for <em>&ldquo;easy integration into any environment regardless of processor, commercial RTOS, proprietary RTOS, or if no RTOS is being used.&rdquo;</em> That portability is the commercial point, and it is also the supply-chain problem.</p>

<p><a href="https://kb.cert.org/vuls/id/257161">CERT/CC's vulnerability note VU#257161</a> spells out the three ways the stack ships: compiled from source, licensed for modification, or linked as a static or dynamic library. It also records that Zuken Elmic's KASAGO TCP/IP middleware is historically related and also affected. So the same code can reach your product under at least two names, in at least three forms, and very often through a third party: a module vendor, an RTOS vendor, or an ODM that never lists its network stack on a datasheet.</p>

<p>That is what JSOF meant by the ripple. Its whitepaper says the effects were <em>&ldquo;amplified like a ripple effect to a dramatic extent due to the supply chain factor,&rdquo;</em> and that the stack <em>&ldquo;has been around for more than 20 years. Possibly the vulnerabilities too.&rdquo;</em> JSOF's headline estimate was that the bugs affect <em>&ldquo;hundreds of millions of devices&rdquo;</em> &mdash; treat that as the researchers' estimate, not a count; nobody can enumerate a closed component's install base.</p>

<h2>The bugs: nineteen CVEs, three bug classes</h2>

<p><a href="https://www.cisa.gov/news-events/ics-advisories/icsa-20-168-01">CISA advisory ICSA-20-168-01</a> lists CVE-2020-11896 through CVE-2020-11914. Grouped by the CWE CISA assigned, the picture is almost entirely input handling on attacker-controlled packets:</p>

<table>
  <thead>
    <tr><th>CVE</th><th>CVSS v3</th><th>Component</th><th>CWE (per CISA)</th><th>Effect</th></tr>
  </thead>
  <tbody>
    <tr><td>CVE-2020-11896</td><td>10.0</td><td>IPv4 / UDP</td><td>CWE-130 length parameter inconsistency</td><td>Remote code execution</td></tr>
    <tr><td>CVE-2020-11897</td><td>10.0</td><td>IPv6</td><td>CWE-130</td><td>Possible out-of-bounds write</td></tr>
    <tr><td>CVE-2020-11898</td><td>9.1</td><td>IPv4 / ICMPv4</td><td>CWE-130</td><td>Out-of-bounds read (information leak)</td></tr>
    <tr><td>CVE-2020-11901</td><td>9.0</td><td>DNS resolver</td><td>CWE-20 input validation</td><td>Remote code execution</td></tr>
    <tr><td>CVE-2020-11900</td><td>8.2</td><td>IPv4 tunneling</td><td>CWE-415 double free</td><td>Possible use-after-free</td></tr>
    <tr><td>CVE-2020-11902</td><td>7.3</td><td>IPv6-over-IPv4 tunneling</td><td>CWE-20</td><td>Out-of-bounds read</td></tr>
    <tr><td>CVE-2020-11904</td><td>5.6</td><td>Memory allocation</td><td>CWE-190 integer overflow</td><td>Possible out-of-bounds write</td></tr>
    <tr><td>CVE-2020-11899, -11903, -11905 to -11914</td><td>3.1&ndash;5.4</td><td>IPv6, DHCP, DHCPv6, Ethernet, TCP, ICMPv4, ARP, configuration</td><td>Mostly CWE-20 and CWE-125</td><td>Out-of-bounds reads, information exposure, packet mishandling</td></tr>
  </tbody>
</table>

<p>Three patterns cover nearly all of it. <strong>Length fields that disagree with each other</strong> (CWE-130) produced the two CVSS 10.0 bugs. <strong>Missing validation of parsed fields</strong> (CWE-20) produced the DNS RCE and most of the low-severity reads. <strong>Memory lifecycle errors</strong> &mdash; a double free and an integer overflow in allocation &mdash; fill in the rest. None of these is exotic. Every one of them is a bug class a C code reviewer has seen before.</p>

<h2>Root cause, read like a firmware engineer: CVE-2020-11896</h2>

<p>JSOF's whitepaper walks through CVE-2020-11896 at the decompiled-function level, and it is worth reading because the bug is so ordinary. Treck represents a received packet as a linked list of fragments. Two length fields matter: one holding the length of the current link, one holding the length of the whole chain. In <code>tfIpIncomingPacket</code>, if the IP header's Total Length is smaller than the data actually received, the stack trims the packet. JSOF's reorganised decompilation of that trim:</p>

<pre><code>if ((uint)ipTotalLength &lt;= pkt-&gt;pktuChainDataLength) {
    if ((uint)ipTotalLength != pkt-&gt;pktuChainDataLength) {
        pkt-&gt;pktuChainDataLength = (uint)ipTotalLength;
        pkt-&gt;pktuLinkDataLength  = (uint)ipTotalLength;
    }
    ...
}
</code></pre>

<p>The trim sets both lengths to the same value. That is correct when the packet is one link. It is wrong when further fragments hang off <code>pktuLinkNextPtr</code>: now the chain length claims the packet is short while the list still holds all the data. Everything downstream that trusts the chain length and copies the list is working from a lie.</p>

<p>Normally the trim only runs per-fragment, so the inconsistent state is unreachable. JSOF reached it with IP-in-IP tunneling: fragment the <em>outer</em> packet, let the stack reassemble it, and the <em>inner</em> packet arrives at <code>tfIpIncomingPacket</code> as a multi-link chain that is marked unfragmented. The trim runs on it, and the inconsistency becomes an overflow. The whitepaper's precondition: the device must support IP fragmentation with IP tunneling; where it does not, JSOF says a denial-of-service may remain.</p>

<p>Two lessons fall straight out of this, and neither is "Treck wrote bad code":</p>
<ul>
  <li><strong>Redundant state is a liability.</strong> Two length fields that must agree will eventually disagree on some path nobody tested. The fix is either one source of truth or an assertion that checks the invariant on every mutation.</li>
  <li><strong>Feature flags are attack surface.</strong> IP tunneling is a build option most products never use. If it was compiled in, it was reachable. JSOF's exploit was against a <a href="https://www.jsof-tech.com/disclosures/ripple20/">Digi Connect ME 9210</a> system-on-module &mdash; a component inside other vendors' products &mdash; which is the ripple in one sentence.</li>
</ul>

<h2>Who was affected</h2>

<p>CERT/CC's note lists the vendors whose status it recorded as <em>Affected</em>. As published, that list includes Aruba Networks, Baxter, B. Braun, Brother, CareStream, Caterpillar, Cisco, Dell, Digi International, Eaton, Fujitsu, Green Hills Software, HPE, HP Inc., Intel, Mitsubishi Electric, Ricoh, Rockwell Automation, Schneider Electric, Teradici, Toshiba, Treck, Xerox and Zuken Elmic. Read the spread: infusion pumps next to printers next to PLCs next to laptop management engines. Those companies share nothing except a network stack.</p>

<p>CISA kept revising its advisory for years; its most recent update (Update I, 19 September 2024) added another vendor, IDEC Corporation. That timeline is the real lesson. Four years after disclosure, vendors were still discovering that a product contained the stack.</p>

<h2>Why it spread: three supply-chain properties</h2>

<ol>
  <li><strong>Invisible by design.</strong> An embedded TCP/IP stack is not on the box, not on the datasheet, and often not in the integrator's own documentation. It arrived inside a module or an RTOS bundle.</li>
  <li><strong>Forked by licence.</strong> "Licensed for modification" means vendors carry private forks. A fix in Treck's tree is not a fix in yours until someone ports it, and that someone may be a supplier who no longer supports your module.</li>
  <li><strong>Renamed.</strong> The same lineage shipped as KASAGO. Any inventory that keys on a vendor name rather than on code provenance misses it.</li>
</ol>

<p>The same pattern appears in the IPnet stack behind <a href="/posts/teardown-urgent-11-ipnet/">URGENT/11</a>, and in Bluetooth controller firmware in <a href="/posts/teardown-sweyntooth-ble/">SweynTooth</a> and <a href="/posts/teardown-braktooth-bluetooth-classic/">BrakTooth</a>: a closed, shared component, many integrators, and no inventory linking one to the other.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — If you have ever had to answer "are we affected by Ripple20?" (or an equivalent stack CVE) for a real product line, describe how long it took and where the answer actually came from: SBOM, supplier email, or grepping a binary. One paragraph.</blockquote>

<h2>What would have caught it</h2>

<h3>An SBOM that names the network stack</h3>
<p>The day Ripple20 dropped, the only useful question was "which of our SKUs and firmware versions contain Treck or KASAGO?" A <a href="/posts/sbom-for-embedded-firmware/">firmware SBOM</a> that lists the stack, its version, and which supplier delivered it answers that in minutes. The trap is that SBOM tools that scan for package manifests will never find a vendored, statically linked stack. Someone has to declare it, by hand if necessary, at the point the component enters the build.</p>

<h3>Vulnerability monitoring wired to that SBOM</h3>
<p>An SBOM nobody queries is an audit artifact. The operational version is a feed &mdash; CISA ICS advisories, CERT/CC notes, NVD &mdash; matched against component names <em>and aliases</em> (Treck, KASAGO, Elmic) every day.</p>

<h3>Fuzzing the receive path</h3>
<p>Every critical Ripple20 bug sits in code that parses bytes off the wire: IPv4 and IPv6 reassembly, tunneling, DNS responses. These are textbook targets for a coverage-guided fuzzer harnessed at <code>tfIpIncomingPacket</code>-equivalent entry points. If you license a stack as source, fuzz it yourself; if you license a binary, make fuzzing evidence a procurement question.</p>

<h3>Invariant checks and memory safety</h3>
<p>The CVE-2020-11896 trim would have been caught by a single debug assertion that the sum of link lengths equals the chain length. On the memory-safety axis: a bounds-checked buffer abstraction for packet chains, compiler hardening (stack protector, <code>_FORTIFY_SOURCE</code> where your libc supports it), and an MPU that makes stacks non-executable all raise the cost of turning an overflow into code execution.</p>

<h3>Turn off what you do not use</h3>
<p>Build configs that compile out IP tunneling, IPv6, or the DNS resolver on products that do not need them would have removed the preconditions for several of these CVEs. Most teams never audit their stack's config header after bring-up.</p>

<h3>An update path that reaches the field</h3>
<p>Treck's fix version is 6.0.1.67. It does nothing for a device that cannot take a firmware update, or one whose module vendor has stopped shipping updates. The update mechanism is the control that makes every other control matter.</p>

<h2>CRA mapping: where Ripple20 lands in the Cyber Resilience Act</h2>

<p>If a Ripple20-class disclosure happened today against a stack in a CRA-scoped product, these are the clauses of <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a> that would decide your week:</p>

<table>
  <thead>
    <tr><th>CRA provision</th><th>What it says (abridged)</th><th>What Ripple20 shows you need</th></tr>
  </thead>
  <tbody>
    <tr><td>Art 13(5)</td><td>&ldquo;exercise due diligence when integrating components sourced from third parties so that those components do not compromise the cybersecurity&rdquo; of the product</td><td>Know which stack each module and RTOS uses; ask for fuzzing and security-test evidence before you integrate</td></tr>
    <tr><td>Art 13(6)</td><td>On identifying a vulnerability in an integrated component, report it to the component's maintainer and remediate under Annex I Part II</td><td>A channel to Treck (or your module vendor) and a fix process that does not wait for them</td></tr>
    <tr><td>Annex I Part II (1)</td><td>Identify and document components, including an SBOM covering at least top-level dependencies</td><td>The stack and its alias listed explicitly, even when vendored</td></tr>
    <tr><td>Annex I Part II (2), (7), (8)</td><td>Remediate without delay; secure update distribution; disseminate updates without delay</td><td>A working field-update path for every SKU in its support period</td></tr>
    <tr><td>Annex I Part II (3)</td><td>Effective and regular security tests and reviews</td><td>Fuzzing of network receive paths, not just functional tests</td></tr>
    <tr><td>Art 14</td><td>Actively exploited vulnerabilities: 24-hour early warning, 72-hour notification, final report</td><td>An inventory fast enough to answer "affected?" inside the first clock</td></tr>
  </tbody>
</table>

<p>The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Article 14 deep-dive</a> covers the reporting clocks in detail, and the <a href="/cra-checklist/">CRA checklist</a> turns the Annex I Part II items into tasks.</p>

<h2>What to do on Monday</h2>
<ul>
  <li>For each product, write down the TCP/IP stack, its version, who supplied it, and whether you hold source. If you cannot fill a row, that is your finding.</li>
  <li>Grep your release images for known stack symbol names. A string match is crude, and it is faster than waiting for a supplier reply.</li>
  <li>Open the stack's config header and list every protocol feature that is compiled in but unused. Tunneling and IPv6 are the usual suspects.</li>
  <li>Ask your module vendor, in writing, what their patch SLA is for a critical stack CVE &mdash; and what happens after end-of-life.</li>
</ul>

<p>Related teardowns: <a href="/posts/teardown-urgent-11-ipnet/">URGENT/11 and the IPnet stack</a> for the same story in VxWorks, <a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a> and <a href="/posts/teardown-krack-wpa2/">KRACK</a> for protocol-implementation bugs over the air, and <a href="/posts/teardown-badbox-2-botnet/">BadBox 2.0</a> for a supply chain that shipped the malware itself.</p>
`;
