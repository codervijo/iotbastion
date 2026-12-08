import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "teardown-sweyntooth-ble",
  title: "SweynTooth Teardown: BLE SDK Bugs That Shipped in Locks, Plugs and Wearables",
  excerpt:
    "SweynTooth was a family of Bluetooth Low Energy link-layer and pairing bugs in SoC vendors' SDKs — one bypassed Secure Connections pairing outright, and one couldn't be patched easily because it lived in ROM.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Teardown",
  faq: [
    {
      q: "Which BLE chips does SweynTooth affect?",
      a: "ASSET's disclosure lists SDK versions for Texas Instruments CC2640R2 and CC2540, NXP KW41Z, Cypress PSoC 4 and PSoC 6, Dialog DA14580, DA14585/6, DA14680 and DA1469x, Microchip ATSAMB11, STMicroelectronics WB55 and BlueNRG-2, Telink TLSR8258, and, in the second batch, Espressif ESP32, ON Semiconductor RSL10 and the Zephyr BLE stack on Nordic nRF51/52. Check the exact SDK version you built against, not just the part number.",
    },
    {
      q: "Is SweynTooth only a denial-of-service problem?",
      a: "No. Most of the bugs crash or deadlock the BLE stack, but Zero LTK Installation (CVE-2019-19194) lets an attacker in radio range complete encryption with an all-zero key and bypass Secure Connections pairing, and DHCheck Skip (CVE-2020-13593) is also classed as a security bypass. ASSET also notes the Link Layer Length Overflow is a potential route to code execution once an attacker knows the firmware layout.",
    },
    {
      q: "If my SoC vendor shipped a patch, am I safe?",
      a: "Only once you have rebuilt against the patched SDK and shipped that firmware to devices in the field. ASSET's disclosure says product vendors still need to receive and ship patches independently, and only where a firmware update mechanism exists. Where the vulnerable code sits in SoC ROM, as Dialog told ASSET it did for some parts, the vendor fix needed complex workarounds.",
    },
    {
      q: "How can I test my own product for SweynTooth?",
      a: "ASSET published proof-of-concept scripts on GitHub that drive a Nordic nRF52840 dongle with custom firmware to send malformed link-layer packets to a target address. Run them against a development unit, not a fielded device, and watch for crashes, watchdog resets or advertising that stops.",
    },
  ],
};

export const body = `
<p><strong>SweynTooth</strong> is a family of vulnerabilities in the Bluetooth Low Energy (BLE) software development kits that SoC vendors ship with their chips, disclosed by the ASSET Research Group at the Singapore University of Technology and Design. A malicious device in radio range can crash or deadlock the BLE stack, overflow its buffers, or &mdash; in the worst case &mdash; bypass Secure Connections pairing by forcing an all-zero encryption key. Because every product built on an affected SDK inherits the bug, the researchers found it in smart locks, smart plugs, wearables and trackers whose makers had written none of the faulty code.</p>

<p>This teardown is for the firmware engineer whose product sits on a vendor BLE stack. It covers what the bug classes were, why they slipped through certification, why some could not simply be patched, and what to have in place before the next one.</p>

<h2>The component: the vendor BLE SDK</h2>

<p>On most BLE SoCs, the link layer and much of the host stack (L2CAP, ATT, SMP) come from the silicon vendor as a library, sometimes partly in ROM. Your application calls the vendor API; you do not write, and usually cannot read, the code that parses packets off the air. That is a reasonable engineering split. It also means that when the SDK has a parsing bug, every product on that SoC has it.</p>

<p><a href="https://asset-group.github.io/disclosures/sweyntooth/">ASSET's SweynTooth disclosure</a> was released in two batches: 12 vulnerabilities on 11 February 2020 across SDKs from seven SoC vendors (Texas Instruments, NXP, Cypress, Dialog Semiconductor, Microchip, STMicroelectronics and Telink), and five more on 14 July 2020 covering Texas Instruments, Espressif, Microchip, ON Semiconductor and the open-source Zephyr Bluetooth stack. The researchers are explicit that the vendor list <em>&ldquo;by no means&rdquo;</em> is exhaustive.</p>

<h2>The bugs, by class</h2>

<p>ASSET classifies the findings as crash, deadlock or security bypass. The table follows its disclosure and the <a href="https://github.com/Matheus-Garbelini/sweyntooth_bluetooth_low_energy_attacks">proof-of-concept repository</a>:</p>

<table>
  <thead>
    <tr><th>Vulnerability</th><th>CVE</th><th>Vendor(s)</th><th>Type</th></tr>
  </thead>
  <tbody>
    <tr><td>Link Layer Length Overflow</td><td>CVE-2019-16336, CVE-2019-17519</td><td>Cypress, NXP</td><td>Crash</td></tr>
    <tr><td>LLID Deadlock</td><td>CVE-2019-17061, CVE-2019-17060</td><td>Cypress, NXP</td><td>Deadlock</td></tr>
    <tr><td>Truncated L2CAP</td><td>CVE-2019-17517</td><td>Dialog</td><td>Crash</td></tr>
    <tr><td>Silent Length Overflow</td><td>CVE-2019-17518</td><td>Dialog</td><td>Crash</td></tr>
    <tr><td>Public Key Crash</td><td>CVE-2019-17520</td><td>Texas Instruments</td><td>Crash</td></tr>
    <tr><td>Invalid Connection Request</td><td>CVE-2019-19193</td><td>Texas Instruments</td><td>Deadlock</td></tr>
    <tr><td>Invalid L2CAP Fragment</td><td>CVE-2019-19195</td><td>Microchip</td><td>Crash</td></tr>
    <tr><td>Sequential ATT Deadlock</td><td>CVE-2019-19192</td><td>STMicroelectronics</td><td>Deadlock</td></tr>
    <tr><td>Key Size Overflow</td><td>CVE-2019-19196</td><td>Telink</td><td>Crash</td></tr>
    <tr><td>Zero LTK Installation</td><td>CVE-2019-19194</td><td>Telink, ON Semiconductor</td><td>Security bypass</td></tr>
    <tr><td>DHCheck Skip</td><td>CVE-2020-13593</td><td>Texas Instruments, ON Semiconductor</td><td>Security bypass</td></tr>
    <tr><td>HCI Desync</td><td>CVE-2020-13595</td><td>Espressif</td><td>Deadlock</td></tr>
    <tr><td>Invalid Sequence (memory corruption)</td><td>CVE-2020-10061</td><td>Zephyr Project</td><td>Crash</td></tr>
    <tr><td>Invalid Channel Map</td><td>CVE-2020-10069, CVE-2020-13594</td><td>Zephyr, Espressif, Microchip, ON Semiconductor</td><td>Crash / deadlock</td></tr>
  </tbody>
</table>

<h3>Length fields again: Link Layer Length Overflow</h3>
<p>ASSET's description: a central sends a packet whose link-layer length field claims far more bytes than its opcode implies &mdash; a version request is five bytes, but the attacker extends it to 247. The Cypress PSoC 4/6 and NXP KW41Z stacks trusted the length field over the opcode and allocated and processed the extra bytes, crashing the peripheral. ASSET notes this <em>&ldquo;initially causes denial of service,&rdquo;</em> but that an attacker who reverse-engineers the firmware could possibly leverage it for remote execution, citing BleedingBit's earlier code execution on TI parts via the same length field. If that sounds familiar, it is the same mistake as the CWE-130 bugs in <a href="/posts/teardown-ripple20-treck/">Ripple20</a>, one layer down.</p>

<h3>State machines that accept out-of-order input: Zero LTK Installation</h3>
<p>The worst SweynTooth bug is not a memory error. In Telink's SMP implementation with Secure Connections enabled, a rogue central sends a pairing request, then <em>skips</em> the pairing procedure and goes straight to an encryption request. The peripheral accepts the out-of-order request. Its long-term key has never been set, so it is still zero &mdash; and a zero LTK lets the attacker derive the session key and complete encryption. ASSET's summary of the impact: an attacker in radio range can <em>&ldquo;completely bypass security&rdquo;</em> in BLE products that rely on Secure Connections pairing, and the key distribution procedure is skipped entirely.</p>

<p>For a firmware engineer, the lesson is that a protocol state machine must reject any message that is not legal in the current state, and that key material must have an explicit "not yet established" state that refuses use rather than defaulting to zeros.</p>

<h3>Deadlocks are availability bugs, and availability is a safety property</h3>
<p>ASSET notes that most products put a watchdog on the BLE SoC, so many crashes turn into restarts. Deadlocks are different: the stack stops but does not fault. In ASSET's tests, a CubiTag tracker deadlocked by the Public Key Crash stopped advertising and only recovered when someone opened it with a screwdriver and reseated the battery. Your watchdog design decides whether a SweynTooth-class bug is a blip or a field return.</p>

<h2>Who was affected</h2>

<p>ASSET listed the affected SoCs and SDK versions, including TI CC2640R2 (SDK 3.30.00.20) and CC2540 (1.5.0), NXP KW41Z (2.2.1), Cypress PSoC 6 CYBLE-416045 (2.10) and PSoC 4 CYBL11573 (3.60), Dialog DA14680 (1.0.14.X) and DA14580 (5.0.4), Microchip ATSAMB11 (6.2), STMicroelectronics WB55 (1.3.0) and BlueNRG-2 (3.1.0), Telink TLSR8258 (3.4.0), Espressif ESP32 (4.2), ON Semiconductor RSL10 (3.2), and the Zephyr stack on Nordic nRF51/52 (2.2.0). A search of the Bluetooth listing site, the researchers report, yielded <em>&ldquo;about 480 products listings&rdquo;</em> using the first-batch SoCs &mdash; with the caveat that a listing being on an affected SoC does not guarantee the product is exploitable.</p>

<p>ASSET verified the effects on five products: Eve Energy and August Smart Lock (Dialog DA14680, Silent Length Overflow, crash), Fitbit Inspire (Cypress PSoC 6, crash), CubiTag (TI CC2640R2, deadlock) and the eGeeTouch TSA lock (TI CC2540, deadlock). On the Eve Energy smart plug, a crash cut power to whatever was plugged in. The disclosure also flags medical products in the Bluetooth listings, including pacemaker-related products, as potentially affected, while stating the team did not verify impact on them.</p>

<h2>Why it spread &mdash; and why it was slow to fix</h2>

<ol>
  <li><strong>The SDK is the product's radio.</strong> Every device on an affected SoC shared the code. ASSET's disclosure says that although almost all SoC vendors released patches, <em>&ldquo;a substantial number of IoT products relying on the affected SoCs ... will still need to independently receive patches from their respective vendors, as long as a firmware update mechanism is supported by the vendor.&rdquo;</em></li>
  <li><strong>Certification tests conformance, not hostility.</strong> ASSET says SweynTooth <em>&ldquo;highlights concrete flaws in the BLE stack certification process&rdquo;</em>. Qualification checks that a stack does the right thing with valid packets. Nobody was required to send it a 247-byte version request.</li>
  <li><strong>Some of the code was in ROM.</strong> Dialog told ASSET the delay on its fix was <em>&ldquo;due to the affected code being stored in the read-only-memory (ROM) of such SoCs,&rdquo;</em> so the stack <em>&ldquo;cannot be modified and it requires complex workarounds.&rdquo;</em> ASSET reported that August and Eve products depended almost entirely on DA14680, still unpatched after a disclosure period of more than 90 days.</li>
</ol>

<p>The Bluetooth Classic sequel, <a href="/posts/teardown-braktooth-bluetooth-classic/">BrakTooth</a>, came from the same group and the same method, aimed at the link manager instead of the link layer. <a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a> is the host-stack equivalent from a few years earlier.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — If you have shipped a BLE product on one of these SoC families, say what your path from "vendor posts a new SDK" to "devices in the field run it" actually looked like: how often you rebased, and whether a ROM-resident stack ever forced a workaround. One paragraph.</blockquote>

<h2>What would have caught it</h2>

<h3>An SBOM that records the SDK version, not just the part</h3>
<p>The affected-version table above is keyed on SDK release, so an inventory that says "CC2640R2" is not enough to answer the question. Record the vendor SDK name and exact version per firmware build, and whether any of the stack is ROM-resident on your part. The <a href="/posts/sbom-for-embedded-firmware/">embedded SBOM guide</a> covers declaring vendor binaries.</p>

<h3>Watching SoC vendor advisories, not just NVD</h3>
<p>SweynTooth patches arrived as SDK releases and vendor advisory pages over several months. A monitoring process that only watches CVE feeds sees the ID; the one that watches your SoC vendor's security page sees the fixed SDK version.</p>

<h3>Over-the-air fuzzing in your own test plan</h3>
<p>ASSET found these bugs with a fuzzer that sends malformed and out-of-order link-layer and SMP packets. Its <a href="https://github.com/Matheus-Garbelini/sweyntooth_bluetooth_low_energy_attacks">public PoC scripts</a> run on an nRF52840 dongle. Adding them to release testing for every BLE product is cheap; asking your SoC vendor what over-the-air negative testing it does is cheaper.</p>

<h3>Defensive firmware around a stack you cannot fix</h3>
<p>You often cannot repair the SDK, but you control what happens around it: a watchdog that detects a stalled BLE stack (not just a faulted CPU), a supervisor that restarts advertising, and application-layer authentication so that link-layer encryption is not the only thing protecting a lock actuator.</p>

<h3>A field update path for the radio firmware</h3>
<p>The patch exists in the SDK; the risk is in the field. If the BLE stack lives on a separate radio SoC or in a module, make sure your update mechanism can reach that firmware too, not only the application MCU.</p>

<h2>CRA mapping</h2>

<p>Under <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a>:</p>

<table>
  <thead>
    <tr><th>CRA provision</th><th>Obligation (abridged)</th><th>SweynTooth lesson</th></tr>
  </thead>
  <tbody>
    <tr><td>Art 13(5)</td><td>Due diligence when integrating third-party components</td><td>Ask the SoC vendor how its BLE stack is negative-tested and how much is in ROM</td></tr>
    <tr><td>Art 13(6)</td><td>Report component vulnerabilities to the maintainer; remediate under Annex I Part II</td><td>A working security contact at your SoC vendor before you need it</td></tr>
    <tr><td>Annex I Part II (1)</td><td>Identify and document components, including an SBOM</td><td>SDK name and version per build</td></tr>
    <tr><td>Annex I Part II (3)</td><td>Effective and regular security tests and reviews</td><td>Over-the-air malformed-packet testing, every release</td></tr>
    <tr><td>Annex I Part II (2), (7), (8)</td><td>Remediate without delay; secure, timely update distribution</td><td>Update path that reaches radio firmware, and a plan for ROM-resident code</td></tr>
    <tr><td>Art 14</td><td>Actively exploited vulnerabilities: 24-hour early warning</td><td>Map "affected SDK version" to SKUs within a day</td></tr>
  </tbody>
</table>

<p>See the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Article 14 explainer</a> and the <a href="/cra-checklist/">CRA checklist</a> for the full set.</p>

<h2>What to do on Monday</h2>
<ul>
  <li>For each BLE product, record SoC, vendor SDK version, and whether the link layer is in ROM. Compare against ASSET's affected-version table.</li>
  <li>Run the public SweynTooth PoC scripts against a development unit of each product. Note crashes, resets and silent advertising stops.</li>
  <li>Check what your watchdog actually detects. If the BLE stack can hang while the CPU keeps petting the dog, fix that first.</li>
  <li>Confirm that anything security-relevant &mdash; unlocking, configuration changes &mdash; has an application-layer check that does not depend solely on BLE pairing.</li>
</ul>

<p>The rest of the series: <a href="/posts/teardown-braktooth-bluetooth-classic/">BrakTooth</a>, <a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a>, <a href="/posts/teardown-krack-wpa2/">KRACK</a>, <a href="/posts/teardown-ripple20-treck/">Ripple20</a> and <a href="/posts/teardown-urgent-11-ipnet/">URGENT/11</a>.</p>
`;
