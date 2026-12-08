import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "teardown-urgent-11-ipnet",
  title: "URGENT/11 Teardown: The IPnet TCP/IP Bugs Hiding in VxWorks and Other RTOSes",
  excerpt:
    "URGENT/11 was 11 bugs in IPnet, the TCP/IP stack inside VxWorks — six of them remote code execution, reachable through a firewall via the TCP Urgent pointer. How it spread to other RTOSes, and what would have caught it.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Teardown",
  faq: [
    {
      q: "Which VxWorks versions are affected by URGENT/11?",
      a: "CISA advisory ICSA-19-211-01 lists the supported versions 6.9.4.11, Vx7 SR540 and Vx7 SR610, plus end-of-life versions back to 6.5. It states VxWorks 7 SR620, VxWorks 5.3 through 6.4, and the Cert editions are not affected. Each CVE affects a different subset, so check the per-CVE table in Wind River's advisory for your exact build.",
    },
    {
      q: "My product runs INTEGRITY, OSE or ThreadX, not VxWorks. Am I affected?",
      a: "Only if your build includes Interpeak IPnet. CISA's ICSMA-19-274-01 records that ENEA OSE4 and OSE5 may have been bundled with IPnet from 2004 to 2006 and that IPnet was a third-party add-on for Green Hills INTEGRITY from 2003 to 2006; Microsoft said it never integrated IPnet with ThreadX but cautioned that hardware makers could have. The RTOS name does not answer the question; your component inventory does.",
    },
    {
      q: "Can I block URGENT/11 at the firewall while I wait for a patch?",
      a: "Partly. Armis notes that four of the six RCE bugs (CVE-2019-12255, -12260, -12261, -12263) abuse the TCP Urgent flag, and that dropping TCP packets with the Urgent flag set eliminates the risk of those four from Internet attackers. The IP options bug (CVE-2019-12256) can be blocked by dropping packets with LSRR or SSRR options. The DHCP and LAN-side bugs are not addressed by a perimeter rule.",
    },
    {
      q: "Why did it take 13 years for anyone to find these?",
      a: "Armis attributes it to VxWorks' relative obscurity in the research community and to closed-source RTOS code receiving little security research. Wind River told Armis that three of the bugs already existed when it acquired IPnet from Interpeak in 2006.",
    },
  ],
};

export const body = `
<p><strong>URGENT/11</strong> is the name Armis gave to 11 vulnerabilities it disclosed in July 2019 in IPnet, the TCP/IP stack used by Wind River's VxWorks RTOS. Six were critical remote code execution bugs; four of those abuse TCP's rarely used Urgent pointer, which is where the name comes from. Because IPnet originated at Interpeak and was licensed to other RTOS vendors before Wind River acquired it, the same code later turned up in parts of the ENEA OSE and Green Hills INTEGRITY lineages too.</p>

<p>This teardown is for the engineer whose product runs an RTOS with a network stack they did not write. It covers what the bugs actually were, why a "VxWorks" disclosure reached other operating systems, and what a team could have had in place to answer "are we affected?" on day one.</p>

<h2>The component: IPnet and its family tree</h2>

<p>Armis's <a href="https://media.armis.com/pdfs/wp-urgent11-vulnerabilities-rtos-en.pdf">URGENT/11 technical whitepaper</a> says the bugs affect VxWorks versions <em>&ldquo;for the last 13 years&rdquo;</em> and that, <em>&ldquo;according to Wind River, three of the vulnerabilities have already existed in IPnet when it was acquired from Interpeak in 2006.&rdquo;</em> That sentence is the whole supply-chain story: IPnet was a commercial, licensable stack before it was a VxWorks component.</p>

<p>When CISA expanded the scope in its follow-up medical advisory, <a href="https://www.cisa.gov/news-events/ics-medical-advisories/icsma-19-274-01">ICSMA-19-274-01 (Interpeak IPnet TCP/IP Stack)</a>, the vendor statements it carried show how that licensing played out:</p>

<ul>
  <li><strong>ENEA:</strong> OSE4 and OSE5 <em>&ldquo;may have been bundled with Interpeak IPnet from 2004-2006&rdquo;</em>; ENEA replaced IPnet with OSENet in 2007.</li>
  <li><strong>Green Hills Software:</strong> IPnet <em>&ldquo;was a third-party add-on for INTEGRITY RTOS from 2003-2006.&rdquo;</em></li>
  <li><strong>ITRON:</strong> the TRON Forum's position was that <em>&ldquo;the choice of TCP/IP stack is up to the RTOS vendor and application developers.&rdquo;</em></li>
  <li><strong>Microsoft (ThreadX):</strong> no history of integrating IPnet, with a caution that some hardware makers could have used ThreadX with their own IPnet integration.</li>
  <li><strong>IP Infusion (ZebOS):</strong> listed, without a response to CISA at the time.</li>
  <li><strong>Wind River:</strong> the discontinued Advanced Networking Technology (ANT) product is likely affected in all versions.</li>
</ul>

<p>Read that list as an integrator. The RTOS on your block diagram does not tell you which stack you shipped. An INTEGRITY product from 2005 and one from 2015 can have entirely different network code.</p>

<h2>The bugs: eleven CVEs</h2>

<p>The CVSS scores below are from <a href="https://www.cisa.gov/news-events/ics-advisories/icsa-19-211-01">CISA ICSA-19-211-01</a>; the descriptions follow Armis's whitepaper.</p>

<table>
  <thead>
    <tr><th>CVE</th><th>CVSS v3</th><th>What breaks</th><th>Class</th></tr>
  </thead>
  <tbody>
    <tr><td>CVE-2019-12256</td><td>9.8</td><td>Stack overflow parsing IPv4 options</td><td>RCE</td></tr>
    <tr><td>CVE-2019-12255</td><td>9.8</td><td>TCP Urgent Pointer = 0 leads to integer underflow</td><td>RCE</td></tr>
    <tr><td>CVE-2019-12260</td><td>9.8</td><td>Urgent Pointer state confusion via malformed TCP-AO option</td><td>RCE</td></tr>
    <tr><td>CVE-2019-12261</td><td>8.8</td><td>Urgent Pointer state confusion during <code>connect()</code> to a remote host</td><td>RCE</td></tr>
    <tr><td>CVE-2019-12263</td><td>8.1</td><td>Urgent Pointer state confusion due to a race condition</td><td>RCE</td></tr>
    <tr><td>CVE-2019-12257</td><td>8.8</td><td>Heap overflow in DHCP Offer/ACK parsing (<code>ipdhcpc</code>)</td><td>RCE</td></tr>
    <tr><td>CVE-2019-12258</td><td>7.5</td><td>TCP connection DoS via malformed TCP options</td><td>DoS</td></tr>
    <tr><td>CVE-2019-12262</td><td>7.1</td><td>Unsolicited Reverse ARP replies accepted</td><td>Logical flaw</td></tr>
    <tr><td>CVE-2019-12264</td><td>7.1</td><td>Wrong IPv4 assignment by the DHCP client</td><td>Logical flaw</td></tr>
    <tr><td>CVE-2019-12259</td><td>6.3</td><td>NULL dereference in IGMP parsing</td><td>DoS</td></tr>
    <tr><td>CVE-2019-12265</td><td>5.4</td><td>IGMPv3 information leak</td><td>Info leak</td></tr>
  </tbody>
</table>

<h2>Root cause: why the Urgent pointer</h2>

<p>TCP urgent data is a 1980s mechanism almost nothing uses today; Armis mentions RLOGIN and some TELNET clients as the rare legitimate users. The stack still has to parse it. When a segment arrives with the URG flag set, the receiver uses the urgent pointer to work out how much of the incoming data is "urgent" and adjusts the length it hands to the application.</p>

<p>CVE-2019-12255 is the simplest of the four. Armis's whitepaper shows the code that records the urgent pointer in <code>iptcp_deliver</code> (VxWorks 6.9.3 and below):</p>

<pre><code>if ( pkt-&gt;flags &amp; 0x2000 ) {     // URG flag set in TCP packet
    tcb-&gt;urg_ptr = p-&gt;seg.seq_start + htons(pkt-&gt;urg_ptr);
    tcb-&gt;flags  |= 0x80000;       // TCB_STATE_URG_RECEIVED
    ...
}
</code></pre>

<p>With an urgent pointer of zero, <code>urg_ptr</code> equals the segment's own sequence number. When the application later calls <code>recv()</code>, the stack tries to shorten the caller's requested length so it stops at the urgent byte; the offset it computes is &minus;1, and the requested length becomes a huge unsigned integer. In Armis's words, this <em>&ldquo;effectively allows an attacker to disable the length check altogether.&rdquo;</em> Ordinary code such as <code>recv(fd, &amp;buf, 1)</code> into a one-byte stack variable becomes a stack overflow whose length the attacker chooses by how much data they put in the TCP window. The other three are variations on the same theme: the stack's idea of where urgent data begins gets out of sync with reality &mdash; through a malformed TCP-AO option, through a race between the network task and the application, or through state confusion during an outbound connect &mdash; and the length adjustment underflows.</p>

<p>Two properties make this worse than an ordinary stack bug:</p>
<ul>
  <li><strong>It works through NAT and firewalls.</strong> Armis's second attack scenario targets devices that only make <em>outbound</em> connections. An attacker who can intercept or answer such a connection manipulates the TCP header in the replies. A NAT will forward those packets back, because they belong to an established flow.</li>
  <li><strong>The IP options bug works on broadcast.</strong> Armis notes CVE-2019-12256 can be sent in a broadcast packet and hit every vulnerable device on a LAN at once, with no reconnaissance.</li>
</ul>

<p>And one property makes all of it easier to exploit: Armis reports that in the devices it examined and exploited, <em>&ldquo;almost no mitigations were used: no ASLR, no stack canaries and no DEP,&rdquo;</em> even though VxWorks offers some optional mitigations.</p>

<h2>Who was affected</h2>

<p>CISA's VxWorks advisory lists supported versions 6.9.4.11, Vx7 SR540 and Vx7 SR610 and end-of-life versions back to 6.5, and notes that the VxWorks bootrom network stack, built from the same IPnet source, is technically vulnerable to CVE-2019-12256. VxWorks 7 SR620, VxWorks 5.3 through 6.4, and the Cert editions are listed as not affected. The advisory links vendor advisories from Rockwell Automation, Xerox, Dr&auml;ger and Schneider Electric &mdash; again the industrial, office and medical spread typical of a shared stack.</p>

<p>Armis's own framing of scale was VxWorks itself: <em>&ldquo;used by over 2 billion devices.&rdquo;</em> That is a claim about the operating system, not a count of vulnerable devices; only the IPnet-bearing versions above, with the relevant features enabled, are in scope.</p>

<h2>Why it spread</h2>

<ol>
  <li><strong>A licensed stack outlives its licence.</strong> IPnet was sold to multiple RTOS vendors before 2006. Products built in that window shipped it, and some of those products are still deployed.</li>
  <li><strong>Closed code, little scrutiny.</strong> Armis observes that in VxWorks' 32-year history only 13 CVEs had been listed by MITRE against it before URGENT/11. Obscurity was doing the work that testing should have done.</li>
  <li><strong>Certification slows patching.</strong> Armis points out that many VxWorks devices, medical and industrial especially, must go through extensive testing and certification before a firmware update can ship. The bug lands in hours; the fix lands in quarters.</li>
</ol>

<p>Compare <a href="/posts/teardown-ripple20-treck/">Ripple20</a>, disclosed a year later, which followed the same pattern through the Treck stack: licensed widely, forked privately, renamed, and found decades in.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — If you have shipped on VxWorks, INTEGRITY or another commercial RTOS, describe how your team would have learned which network stack (and which version) was in a given product line in 2019. One paragraph; the honest answer is the useful one.</blockquote>

<h2>What would have caught it</h2>

<h3>An SBOM that goes below the RTOS name</h3>
<p>"VxWorks 6.9" is not a component inventory. The SBOM needs the network stack as its own entry, with provenance (Interpeak IPnet, Wind River IPnet, OSENet) and the build options that matter. The <a href="/posts/sbom-for-embedded-firmware/">embedded SBOM guide</a> covers how to declare vendored components that scanners cannot see.</p>

<h3>Monitoring that understands aliases</h3>
<p>The first advisory said "VxWorks". The later one said "Interpeak IPnet" and named four more RTOS vendors. A team matching only on the RTOS name would have missed the second advisory entirely if they ran OSE or INTEGRITY.</p>

<h3>Fuzzing the rarely used paths</h3>
<p>TCP urgent handling, IP options, IGMPv3, reverse ARP: every URGENT/11 bug lives in a corner of the protocol that functional tests never exercise because nothing legitimate uses it. That is exactly the code a stateful network fuzzer should be pointed at, and exactly the code you should compile out if your stack allows it.</p>

<h3>Compiler and RTOS mitigations, actually turned on</h3>
<p>Stack canaries would have complicated CVE-2019-12256 (a stack overflow); non-executable memory and an MPU configuration that separates the network task from code would have complicated the rest. Armis found these off by default in practice. Turning them on costs flash and cycles, and it is a decision someone should make deliberately rather than inherit.</p>

<h3>Defensive packet filtering in the device</h3>
<p>Armis's Snort rules &mdash; flag any TCP packet with URG set, any SYN+URG+FIN combination, any IP packet with LSRR or SSRR options &mdash; describe traffic a modern embedded device almost never needs to accept. A device-side filter that drops it before the stack parses it is cheap defence in depth.</p>

<h3>An update path that survives certification</h3>
<p>If your product needs recertification for any firmware change, design the security-update path so the network stack can be patched with the smallest possible change footprint, and agree that process with your certifier before you need it.</p>

<h2>CRA mapping</h2>

<p>Under <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a>, an URGENT/11-class disclosure touches these provisions:</p>

<table>
  <thead>
    <tr><th>CRA provision</th><th>Obligation (abridged)</th><th>URGENT/11 lesson</th></tr>
  </thead>
  <tbody>
    <tr><td>Art 13(5)</td><td>Due diligence when integrating third-party components</td><td>Ask the RTOS vendor which network stack ships, its lineage, and its security-test history</td></tr>
    <tr><td>Art 13(6)</td><td>Report vulnerabilities found in integrated components to their maintainer; remediate under Annex I Part II</td><td>Know who maintains your IPnet fork &mdash; it may not be Wind River</td></tr>
    <tr><td>Annex I Part II (1)</td><td>Identify and document components, including an SBOM</td><td>List the stack separately from the RTOS</td></tr>
    <tr><td>Annex I Part II (3)</td><td>Effective and regular security tests and reviews</td><td>Test the protocol corners nobody uses</td></tr>
    <tr><td>Annex I Part II (2), (7), (8)</td><td>Remediate without delay; secure, timely update distribution</td><td>A patch path that fits inside your certification regime</td></tr>
    <tr><td>Art 14</td><td>24-hour early warning for actively exploited vulnerabilities</td><td>Answer "which SKUs contain IPnet?" inside a day</td></tr>
  </tbody>
</table>

<p>The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Article 14 explainer</a> covers the reporting clocks, and the <a href="/cra-checklist/">CRA checklist</a> breaks Annex I Part II into bench tasks.</p>

<h2>What to do on Monday</h2>
<ul>
  <li>For each RTOS-based product, record the network stack by origin, not by RTOS name. If the answer is "whatever came with the BSP", find out what came with the BSP.</li>
  <li>Check whether stack canaries and non-executable memory are enabled in your release build. Not available &mdash; enabled.</li>
  <li>List the protocol features compiled into your stack and mark which ones the product actually uses. Urgent data, IP options and IGMPv3 are good places to start.</li>
  <li>Write down how long a stack-only security fix would take to reach the field, including any recertification. That number is your real exposure window.</li>
</ul>

<p>More teardowns in this series: <a href="/posts/teardown-ripple20-treck/">Ripple20 (Treck)</a>, <a href="/posts/teardown-braktooth-bluetooth-classic/">BrakTooth</a>, <a href="/posts/teardown-sweyntooth-ble/">SweynTooth</a>, <a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a> and <a href="/posts/teardown-krack-wpa2/">KRACK</a>.</p>
`;
