import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "teardown-blueborne-bluetooth",
  title: "BlueBorne Teardown: Bluetooth RCE in the Kernel, No Pairing Needed",
  excerpt:
    "BlueBorne was eight bugs across four Bluetooth stacks, and the worst were parsers in kernel or system context reachable before pairing. What failed, which devices still carry it, and the CRA mapping.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Teardown",
  faq: [
    {
      q: "Is BlueBorne still a threat?",
      a: "On updated phones and PCs, no: CERT/CC lists fixes in current Linux kernel, Android, Windows and iOS releases, and Android's fix is the September 9, 2017 patch level. The residual risk is embedded Linux and Android devices that never received the kernel or Bluetooth stack update — set-top boxes, appliances, and industrial gear running old BSP kernels with Bluetooth enabled.",
    },
    {
      q: "Does BlueBorne require the device to be paired or discoverable?",
      a: "The vulnerable code sits in protocol layers (L2CAP, SDP, BNEP) that process packets before or independently of pairing, which is why CERT/CC describes the attacker as unauthenticated and remote. The attacker still has to be within Bluetooth radio range.",
    },
    {
      q: "Which CVEs make up BlueBorne?",
      a: "Eight, per CERT/CC VU#240311: CVE-2017-1000251 (Linux kernel L2CAP), CVE-2017-1000250 (BlueZ SDP), CVE-2017-0781, CVE-2017-0782, CVE-2017-0783 and CVE-2017-0785 (Android), CVE-2017-8628 (Windows), and CVE-2017-14315 (Apple LEAP).",
    },
    {
      q: "How do I check whether an embedded Linux device is vulnerable to BlueBorne?",
      a: "Check the kernel version against the CVE-2017-1000251 range (the CVE record lists 2.6.32 through 4.13.1) and whether your vendor backported the fix, and check the BlueZ version for CVE-2017-1000250 (5.46 and earlier). If Bluetooth is compiled in but unused, disabling it removes the attack surface entirely.",
    },
    {
      q: "Is turning off Bluetooth enough to stop BlueBorne?",
      a: "Yes, if it is actually off — CERT/CC's workaround for unpatched devices is to disable Bluetooth. For a product, the stronger version is not building or loading the Bluetooth stack and unused profiles at all when the product doesn't need them.",
    },
  ],
};

export const body = `
<p>BlueBorne is a set of eight Bluetooth implementation vulnerabilities disclosed by Armis researchers Ben Seri and Gregory Vishnepolsky in September 2017, affecting the Linux kernel's BlueZ stack, Android, Windows and Apple's iOS (<a href="https://www.kb.cert.org/vuls/id/240311" rel="noopener">CERT/CC VU#240311</a>). The worst of them let an unauthenticated attacker in radio range execute code — in the Linux case, in the kernel — without pairing and without the user doing anything. The root cause was ordinary: length fields in protocol packets that the parser trusted.</p>

<p>For a firmware team, BlueBorne is the cleanest example there is of why "it's only Bluetooth, it's short range" is not a threat model. The radio is an external interface; everything behind it is attack surface; and if that parsing code runs in the kernel, a single missing bounds check is a full device compromise.</p>

<h2>The eight vulnerabilities</h2>

<p>CERT/CC's note lists the full set. The descriptions below are from that note and the <a href="https://www.cve.org/" rel="noopener">CVE records</a>:</p>

<table>
  <thead>
    <tr><th>CVE</th><th>Stack</th><th>Layer</th><th>Bug class</th><th>Impact</th></tr>
  </thead>
  <tbody>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-1000251" rel="noopener">CVE-2017-1000251</a></td><td>Linux kernel (BlueZ)</td><td>L2CAP configuration response (EFS)</td><td>Stack buffer overflow (CWE-120)</td><td>RCE in kernel space</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-1000250" rel="noopener">CVE-2017-1000250</a></td><td>BlueZ userspace (bluetoothd)</td><td>SDP search attribute requests</td><td>Out-of-bounds read (CWE-125)</td><td>Information disclosure from bluetoothd memory</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-0785" rel="noopener">CVE-2017-0785</a></td><td>Android</td><td>SDP</td><td>Out-of-bounds read (CWE-125)</td><td>Information disclosure</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-0781" rel="noopener">CVE-2017-0781</a></td><td>Android</td><td>BNEP</td><td>Heap overflow from wrong memcpy size (CWE-122)</td><td>RCE</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-0782" rel="noopener">CVE-2017-0782</a></td><td>Android</td><td>BNEP control packets</td><td>Integer underflow, length decremented unchecked (CWE-191)</td><td>RCE</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-0783" rel="noopener">CVE-2017-0783</a></td><td>Android</td><td>PAN profile</td><td>Incorrect security level requirement (CWE-300)</td><td>Man-in-the-middle</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-8628" rel="noopener">CVE-2017-8628</a></td><td>Windows Vista–10</td><td>PAN</td><td>Same class as CVE-2017-0783</td><td>Man-in-the-middle</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-14315" rel="noopener">CVE-2017-14315</a></td><td>iOS 9.3.5 and lower; tvOS 7.2.2 and lower</td><td>LEAP (Low Energy Audio Protocol)</td><td>Heap overflow, size not validated before memcpy (CWE-122)</td><td>RCE</td></tr>
  </tbody>
</table>

<p>Read the bug-class column again. Five of the eight are the same mistake: a length or size taken from the packet and used without being checked against the buffer it is about to touch. The other three are a logic error in which security level a profile demands. None of these is a cryptographic failure. Bluetooth's pairing and encryption were not broken; the code that runs <em>before</em> any of that was.</p>

<h2>Why it's "airborne": the layers that run before pairing</h2>

<p>A Bluetooth Classic connection is built in layers. Below pairing and above the radio sits L2CAP, which multiplexes channels and negotiates their parameters. SDP, the service discovery protocol, answers "what services do you offer?" — it has to work before pairing, because that is how a peer decides what to pair for. BNEP carries Ethernet-style frames for the PAN profile.</p>

<p>Every one of those layers parses attacker-supplied bytes. CVE-2017-1000251 is in the L2CAP configuration-response path — part of setting up a channel, not of using an authenticated one. That is the property CERT/CC summarises as "an unauthenticated, remote attacker may be able to" read private information or execute arbitrary code (<a href="https://www.kb.cert.org/vuls/id/240311" rel="noopener">VU#240311</a>). Remote, here, means within radio range: it does not cross the internet by itself. Once code runs on a device, though, that device is on whatever network it is attached to.</p>

<h2>The Linux bug, in firmware terms</h2>

<p>CVE-2017-1000251 is the one that matters most to embedded Linux teams. The <a href="https://www.cve.org/CVERecord?id=CVE-2017-1000251" rel="noopener">CVE record</a> describes "a stack overflow vulnerability in the processing of L2CAP configuration responses resulting in Remote code execution in kernel space," affecting kernel versions "starting at ... 2.6.32 and up to and including 4.13.1." CERT/CC's note gives a narrower start point (3.3-rc1); if you're triaging an old BSP, check the actual source for the vulnerable path rather than trusting either range.</p>

<p>The shape of the bug, as CERT/CC describes it: the parser for the Extended Flow Specification (EFS) option in a configuration response didn't check a length before copying into a buffer on the kernel stack. In pseudo-C, the class of bug looks like this — this is illustrative, not the kernel source:</p>

<pre><code>/* illustrative only: the bug class, not the Linux code */
void parse_conf_rsp(const uint8_t *rsp, size_t len, uint8_t *out)
{
    uint8_t opt_len = rsp[1];        /* attacker-controlled */
    memcpy(out, &amp;rsp[2], opt_len);   /* out is a fixed-size stack buffer */
}</code></pre>

<p>The fix is boring: bound the copy by the destination size and reject the option otherwise. Kernel networking code full of this pattern is why the Bluetooth stack is the part of an embedded Linux image you most want to be either current or absent.</p>

<h2>Which devices it affected</h2>

<p>CERT/CC lists eight affected vendors: Android Open Source Project, Apple, BlackBerry, Google, Lenovo, Microsoft, Samsung Mobile and Tizen, with nine more (Amazon, HTC, Huawei, LG, Sony, Xiaomi among them) marked as status unknown at the time (<a href="https://www.kb.cert.org/vuls/id/240311" rel="noopener">VU#240311</a>). The note frames the affected population as Windows, iOS, and "Linux-kernel-based systems such as Android and Tizen."</p>

<p>The phones and PCs got patches quickly: CERT/CC's note says fixes are in current Windows, iOS, Linux kernel and Android releases, with Android devices fixed at the September 9, 2017 patch level. The embedded tail is the problem. An embedded Linux product with Bluetooth compiled into a vendor BSP kernel is fixed only if somebody rebuilds that kernel and ships it. CERT/CC's own advice for devices without an update is blunt: "Disable Bluetooth on your device."</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — if you've shipped or maintained an embedded Linux product with Bluetooth: which kernel version the vendor BSP was pinned to, and what it actually took to get a stack fix like this into a field update (backport vs. kernel bump, who owned it, how long). One paragraph. Optional.</blockquote>

<h2>What would have caught or prevented it</h2>

<h3>Fuzzing the pre-auth parsers</h3>

<p>Every RCE in BlueBorne is a length-handling bug in a packet parser, which is the class fuzzing finds best. L2CAP option parsing, SDP continuation state and BNEP control packets are all small, self-contained functions that take a byte buffer — ideal harness targets. Built with AddressSanitizer, a stack overflow like CVE-2017-1000251 shows up as a crash on the first malformed EFS option the fuzzer produces. If your product includes a Bluetooth stack you build from source, the pre-pairing parsers are the first harnesses to write. If the stack is a vendor binary, ask the vendor what fuzzing it has had; the answer is part of your component due diligence.</p>

<h3>Attack-surface reduction in the build</h3>

<p>Most embedded products use one or two Bluetooth profiles. BNEP and PAN — where three of the Android CVEs live — matter only if you need Bluetooth networking. Don't build what you don't use: disable unused profiles in the kernel config and in the userspace daemon, and don't start bluetoothd on SKUs without a Bluetooth use case. A parser that isn't compiled in can't be exploited.</p>

<h3>Exploit mitigations</h3>

<p>Stack overflows in kernel code are exactly what stack canaries, hardened usercopy and similar kernel hardening options exist to make harder to exploit. They don't remove the bug; they change it from code execution toward a crash. On a product where a crash means a watchdog reboot and an RCE means a botnet member, that is a real difference.</p>

<h3>An SBOM that names the kernel and the BT stack</h3>

<p>When BlueBorne landed, the question every embedded team had to answer was "which of our products ship BlueZ, which kernel versions, and is Bluetooth enabled?" Teams with an SBOM that records the kernel version, the BlueZ version and the kernel config answered it in an hour. Teams without one opened every product's build tree by hand. <a href="/posts/sbom-for-embedded-firmware/">SBOMs for embedded firmware</a> covers how to make the kernel and BSP show up in yours, not just your application code.</p>

<h3>An update path that can ship a kernel</h3>

<p>CVE-2017-1000251 is a kernel bug. A product whose update mechanism can replace the application but not the kernel cannot fix it. Signed, rollback-protected updates covering the whole boot chain are what make a fix deployable at all; see <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot isn't just "turn it on"</a> for the anti-rollback part people skip.</p>

<h2>How BlueBorne maps to the EU Cyber Resilience Act</h2>

<p>A product with BlueBorne-class bugs placed on the EU market under the CRA (<a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj" rel="noopener">Regulation (EU) 2024/2847</a>) runs into several Annex I requirements at once:</p>

<table>
  <thead>
    <tr><th>CRA provision</th><th>Requirement (paraphrased)</th><th>BlueBorne relevance</th></tr>
  </thead>
  <tbody>
    <tr><td>Annex I, Part I(2)(a)</td><td>No known exploitable vulnerabilities at placement on the market</td><td>Shipping a kernel in the CVE-2017-1000251 range with Bluetooth enabled, today, fails this outright</td></tr>
    <tr><td>Annex I, Part I(2)(j)</td><td>Limit attack surfaces, including external interfaces</td><td>Unused Bluetooth profiles and an always-on radio are attack surface</td></tr>
    <tr><td>Annex I, Part I(2)(k)</td><td>Reduce impact of incidents with exploitation mitigation mechanisms</td><td>Kernel hardening that turns a stack overflow into a crash</td></tr>
    <tr><td>Annex I, Part I(2)(c)</td><td>Vulnerabilities can be addressed through security updates</td><td>Your update path must be able to replace the kernel</td></tr>
    <tr><td>Annex I, Part II(1)</td><td>Identify components, with an SBOM covering at least top-level dependencies</td><td>Kernel and BlueZ versions are top-level dependencies of an embedded Linux product</td></tr>
    <tr><td>Annex I, Part II(3)</td><td>Effective and regular security testing</td><td>Fuzzing pre-auth parsers</td></tr>
    <tr><td>Article 13(5)</td><td>Due diligence on third-party components, including open source</td><td>A vendor BSP kernel is a third-party component</td></tr>
    <tr><td>Article 14</td><td>Report actively exploited vulnerabilities: 24-hour early warning, 72-hour notification, final report within 14 days of a fix</td><td>Applies if a BlueBorne-class bug in your product is exploited in the wild</td></tr>
  </tbody>
</table>

<p>The Article 14 clock has run since 11 September 2026. What it takes operationally — knowing within a day that a component you ship is being exploited — is covered in <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">the CRA guide for embedded engineers</a> and the <a href="/cra-checklist/">CRA checklist</a>.</p>

<h2>Related Bluetooth and stack teardowns</h2>

<ul>
  <li><a href="/posts/teardown-braktooth-bluetooth-classic/">BrakTooth</a> — the same lesson one layer down, in Bluetooth Classic controller firmware</li>
  <li><a href="/posts/teardown-sweyntooth-ble/">SweynTooth</a> — BLE stacks on microcontrollers, where there is no kernel to save you</li>
  <li><a href="/posts/teardown-krack-wpa2/">KRACK</a> — the Wi-Fi counterpart: a bug in key-handshake state, not a parser</li>
  <li><a href="/posts/teardown-ripple20-treck/">Ripple20</a> — length-handling bugs in an embedded TCP/IP stack</li>
</ul>
`;
