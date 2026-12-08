import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "teardown-krack-wpa2",
  title: "KRACK Attack Teardown: How WPA2 Key Reinstallation Works",
  excerpt:
    "KRACK broke WPA2 without breaking its crypto: replaying handshake message 3 made clients reinstall a key and reset its nonce. Why IoT clients were the real exposure, and what firmware teams take from it.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Teardown",
  faq: [
    {
      q: "Is the KRACK attack still a threat?",
      a: "Not to devices running patched Wi-Fi stacks: the fixes are backwards-compatible, so patching costs no interoperability. The remaining exposure is embedded Wi-Fi clients whose supplicant or vendor Wi-Fi SDK was never updated. Since KRACK targets clients, an unpatched IoT device stays vulnerable even on a patched network.",
    },
    {
      q: "Does changing the Wi-Fi password protect against KRACK?",
      a: "No. Per krackattacks.com, the attack doesn't recover the password and changing it neither prevents nor mitigates the attack. Only patching the client (and, for 802.11r fast roaming, the access point) fixes it.",
    },
    {
      q: "Do routers need to be patched for KRACK, or only clients?",
      a: "The main attack targets clients. Per krackattacks.com, access points are vulnerable mainly if they support 802.11r Fast BSS Transition, and both sides should be patched to defend against all variants. An AP that also acts as a client, such as a repeater or mesh node, runs a supplicant too and needs the client fix.",
    },
    {
      q: "Can KRACK be done remotely over the internet?",
      a: "No. The attacker must be within radio range of both the victim and the access point to set up the channel-based man-in-the-middle position the attack needs.",
    },
    {
      q: "Does WPA3 fix KRACK?",
      a: "WPA3 isn't required to fix it. Vanhoef's site says implementations can be patched in a backwards-compatible way, so patched and unpatched devices keep interoperating. The fix is in the client's key-installation logic, not in the protocol version.",
    },
  ],
};

export const body = `
<p>KRACK (Key Reinstallation Attacks) is a 2017 attack on WPA2 by Mathy Vanhoef and Frank Piessens. By replaying message 3 of the four-way handshake, an attacker in radio range makes a Wi-Fi client reinstall a key it is already using, which resets the nonce and replay counter tied to that key. Reused nonces let the attacker decrypt traffic and, depending on the cipher, forge it (<a href="https://www.krackattacks.com/" rel="noopener">krackattacks.com</a>). The cryptography wasn't broken; the state machine around it was. And because the bug lives in the client, every embedded Wi-Fi device was part of the exposure.</p>

<p>The research was published as <em>Key Reinstallation Attacks: Forcing Nonce Reuse in WPA2</em> at ACM CCS 2017, with ten CVEs covering the different handshakes affected.</p>

<h2>The four-way handshake, and where it breaks</h2>

<p>When a WPA2 client joins a network, it and the access point run a four-way handshake to derive a fresh session key (the PTK) from the shared secret and two nonces:</p>

<ol>
  <li>AP → client: the AP's nonce (ANonce).</li>
  <li>Client → AP: the client's nonce (SNonce) and a MIC. Both sides can now derive the PTK.</li>
  <li>AP → client: confirmation, plus the group key (GTK). <strong>On receiving message 3, the client installs the PTK</strong> and starts encrypting with it.</li>
  <li>Client → AP: acknowledgement.</li>
</ol>

<p>Radio is lossy, so the standard tells the AP to retransmit message 3 if it doesn't see message 4. And the client, on receiving a retransmitted message 3, installs the key again. Installing a key resets its transmit nonce — the packet number that must never repeat under the same key — and the replay counter. As <a href="https://www.krackattacks.com/" rel="noopener">krackattacks.com</a> puts it, "an attacker can force these nonce resets by collecting and replaying retransmissions of message 3."</p>

<p>To do that, the attacker first takes a channel-based man-in-the-middle position — cloning the AP on another channel — so it can block message 4 and deliver message 3 again on its own schedule. That position alone doesn't let it decrypt anything; it is just how it gets to replay message 3.</p>

<h3>Why nonce reuse is fatal</h3>

<p>WPA2's ciphers are stream-cipher constructions: CCMP uses AES in counter mode, and TKIP and GCMP are also keystream-based. Encrypt two packets with the same key and nonce and you've XORed both with the same keystream, so known plaintext in one reveals the other. Per the KRACK site:</p>

<table>
  <thead>
    <tr><th>Cipher</th><th>Effect of nonce reuse</th></tr>
  </thead>
  <tbody>
    <tr><td>CCMP (AES)</td><td>Packets can be decrypted ("any packet can be decrypted" in practice); replay possible</td></tr>
    <tr><td>TKIP</td><td>Decrypt, plus forge and inject packets</td></tr>
    <tr><td>GCMP</td><td>Decrypt, forge and inject; described as especially affected</td></tr>
  </tbody>
</table>

<p>Attacking the four-way handshake exposes frames the client sends. Attacking the 802.11r Fast BSS Transition handshake exposes frames sent toward the client.</p>

<h3>The all-zero key: Android and wpa_supplicant</h3>

<p>One implementation turned a nonce-reuse attack into total failure. The 802.11 standard contains a remark suggesting the key be cleared from memory once installed. wpa_supplicant followed it. A replayed message 3 then caused the client to reinstall the <em>cleared</em> key — all zeros. Per the KRACK site, wpa_supplicant 2.4 and above (with a later addendum adding v2.6) and Android 6.0 and above were affected. With an all-zero key, the attacker doesn't need keystream tricks: it can read and inject everything.</p>

<p>This is the detail most relevant to embedded Linux: wpa_supplicant is the standard Wi-Fi client daemon on embedded Linux. If your product shipped a wpa_supplicant release in the affected range, it shipped the worst variant of KRACK.</p>

<h2>The ten CVEs</h2>

<p>Each handshake or frame type that installs a key got its own CVE. Descriptions from the <a href="https://www.cve.org/" rel="noopener">CVE records</a>:</p>

<table>
  <thead>
    <tr><th>CVE</th><th>Key reinstalled</th><th>Where</th></tr>
  </thead>
  <tbody>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13077" rel="noopener">CVE-2017-13077</a></td><td>Pairwise (PTK-TK)</td><td>Four-way handshake</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13078" rel="noopener">CVE-2017-13078</a></td><td>Group (GTK)</td><td>Four-way handshake</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13079" rel="noopener">CVE-2017-13079</a></td><td>Integrity group (IGTK)</td><td>Four-way handshake, with 802.11w</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13080" rel="noopener">CVE-2017-13080</a></td><td>Group (GTK)</td><td>Group key handshake</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13081" rel="noopener">CVE-2017-13081</a></td><td>Integrity group (IGTK)</td><td>Group key handshake, with 802.11w</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13082" rel="noopener">CVE-2017-13082</a></td><td>Pairwise (PTK-TK)</td><td>802.11r Fast BSS Transition (affects the AP side)</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13084" rel="noopener">CVE-2017-13084</a></td><td>STK</td><td>PeerKey handshake</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13086" rel="noopener">CVE-2017-13086</a></td><td>TDLS peer key (TPK)</td><td>TDLS handshake</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13087" rel="noopener">CVE-2017-13087</a></td><td>Group (GTK)</td><td>WNM Sleep Mode Response frame (802.11v)</td></tr>
    <tr><td><a href="https://www.cve.org/CVERecord?id=CVE-2017-13088" rel="noopener">CVE-2017-13088</a></td><td>Integrity group (IGTK)</td><td>WNM Sleep Mode Response frame (802.11v)</td></tr>
  </tbody>
</table>

<p>All ten were published on 17 October 2017. The disclosure itself was long: per krackattacks.com, the paper was submitted for review on 19 May 2017, vendors whose products were tested were notified around 14 July 2017, and CERT/CC sent a broad vendor notification on 28 August 2017.</p>

<h2>Which layer failed</h2>

<p>The key-installation logic in the client's supplicant. Not the radio, not AES, not the PSK. Vanhoef's FAQ makes a point worth repeating to anyone who treats "formally proven" as "safe": the four-way handshake's security proofs weren't wrong, but they didn't model <em>when</em> a key gets installed. The bug was in the gap between the proven protocol and the state machine every vendor actually wrote.</p>

<p>That makes KRACK a different kind of teardown from <a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a> or <a href="/posts/teardown-ripple20-treck/">Ripple20</a>. There's no buffer overflow to fuzz for. Each implementation did something the standard allowed, and one did something the standard suggested. The defect is in what happens when a valid message arrives twice.</p>

<h2>Why IoT clients were the real exposure</h2>

<p>KRACK targets the client side of the handshake. Per krackattacks.com, home routers mostly didn't need updates unless they supported 802.11r fast roaming, and changing the Wi-Fi password does nothing. So the fix lived on every phone, laptop and embedded device that joins a network, not on the AP.</p>

<p>Phones and laptops were patched by OS vendors. Embedded Wi-Fi clients were patched only if:</p>

<ul>
  <li>the team knew which supplicant or vendor Wi-Fi stack their product used, and which version;</li>
  <li>the module or SoC vendor shipped a fix for its SDK or firmware blob; and</li>
  <li>the product had an update path that could replace that component in the field.</li>
</ul>

<p>Each of those is a separate failure point. On some Wi-Fi modules the supplicant runs inside a binary blob on the radio, and the product team can't patch it at all without a vendor release.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — if you were on a product team in October 2017: how you found out which Wi-Fi stack and version your products used, whether a module/SoC vendor fix existed, and how long it took to reach devices. One paragraph. Optional.</blockquote>

<h2>What would have caught or prevented it</h2>

<h3>State-machine testing, not just input fuzzing</h3>

<p>Classic fuzzing mutates bytes. KRACK needs valid messages in an unexpected order or repeated. The test that finds it is a handshake test harness that replays and reorders legitimate frames and checks a simple invariant: <em>a key, once installed, is never installed again with a reset nonce</em>. That invariant is cheap to assert in a unit test around your key-installation function, and a stateful protocol fuzzer can explore orderings you wouldn't think to write by hand.</p>

<h3>Don't rely on link-layer encryption alone</h3>

<p>A product whose application traffic was protected by TLS end to end lost very little to KRACK: the attacker could see and disrupt Wi-Fi frames, but not read or forge the authenticated application data inside. A product that sent plaintext MQTT or HTTP "because Wi-Fi is encrypted" lost everything. Treat WPA2 as protecting the local link, not your data.</p>

<h3>An SBOM that includes the Wi-Fi stack</h3>

<p>The first question after disclosure was "which wpa_supplicant, or which vendor Wi-Fi firmware, does each product ship?" If your SBOM stops at your application, it can't answer that. List the supplicant version and the radio firmware version as components, even when the latter is a vendor blob — see <a href="/posts/sbom-for-embedded-firmware/">SBOMs for embedded firmware</a>.</p>

<h3>An update path for radio firmware</h3>

<p>If the supplicant lives in radio firmware, your update mechanism has to be able to update the radio, signed and with rollback protection. Plenty of products could update their application and nothing else. See <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot isn't just "turn it on"</a> on keeping the chain of trust intact across updates.</p>

<h2>How KRACK maps to the EU Cyber Resilience Act</h2>

<p>Under the CRA (<a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj" rel="noopener">Regulation (EU) 2024/2847</a>), a Wi-Fi product shipping a supplicant with known key-reinstallation bugs today would have a problem with:</p>

<table>
  <thead>
    <tr><th>CRA provision</th><th>Requirement (paraphrased)</th><th>KRACK relevance</th></tr>
  </thead>
  <tbody>
    <tr><td>Annex I, Part I(2)(a)</td><td>No known exploitable vulnerabilities at placement on the market</td><td>Shipping an unpatched supplicant now fails this</td></tr>
    <tr><td>Annex I, Part I(2)(e)</td><td>Protect confidentiality of data in transit with state-of-the-art mechanisms</td><td>Application-layer encryption (TLS) rather than trusting the Wi-Fi link</td></tr>
    <tr><td>Annex I, Part I(2)(f)</td><td>Protect integrity of data and commands</td><td>TKIP/GCMP variants allow forged and injected frames</td></tr>
    <tr><td>Annex I, Part I(2)(c) and Part II(7)</td><td>Vulnerabilities addressed through security updates; mechanisms to distribute them securely</td><td>An update path that reaches the supplicant or radio firmware</td></tr>
    <tr><td>Annex I, Part II(1)</td><td>Identify components, with an SBOM</td><td>Supplicant and radio firmware versions are components</td></tr>
    <tr><td>Annex I, Part II(3)</td><td>Effective and regular security testing</td><td>Handshake replay and state-machine tests</td></tr>
    <tr><td>Article 13(5)</td><td>Due diligence on third-party components</td><td>Wi-Fi module and SDK vendors' patch commitments</td></tr>
    <tr><td>Article 14</td><td>Report actively exploited vulnerabilities: 24 h / 72 h / 14 days after a fix</td><td>Applies if a KRACK-class bug in your product is exploited in the wild</td></tr>
  </tbody>
</table>

<p>The KRACK site noted that exploitation in the wild wasn't known at the time — under the CRA, that's the distinction that decides whether the Article 14 reporting clock starts. The detail is in <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">the CRA guide for embedded engineers</a>; the controls above are on the <a href="/cra-checklist/">CRA checklist</a>.</p>

<h2>Related teardowns</h2>

<ul>
  <li><a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a> — the Bluetooth counterpart from the same autumn: parser bugs reachable before pairing</li>
  <li><a href="/posts/teardown-sweyntooth-ble/">SweynTooth</a> — BLE link-layer state machines on microcontrollers</li>
  <li><a href="/posts/teardown-braktooth-bluetooth-classic/">BrakTooth</a> — Bluetooth Classic controller firmware</li>
  <li><a href="/posts/teardown-badbox-2-botnet/">BadBox 2.0</a> — when the firmware image itself is the threat</li>
</ul>
`;
