import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "teardown-braktooth-bluetooth-classic",
  title: "BrakTooth Teardown: Bluetooth Classic Link Manager Bugs Across 11 Vendors",
  excerpt:
    "BrakTooth was 16 bugs in closed Bluetooth Classic controller firmware — from ESP32 arbitrary code execution to deadlocks in audio SoCs, with some chips marked 'no fix'. What broke, why it spread, and the CRA view.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Teardown",
  faq: [
    {
      q: "Is the ESP32 affected by BrakTooth, and is it fixed?",
      a: "Yes. ASSET's disclosure lists ESP32 as affected by V1 (Feature Pages Execution, CVE-2021-28139, arbitrary code execution), V3 and V4, found on ESP-IDF 4.4 and earlier, with the patch status 'Available'. Whether your product is fixed depends on whether you rebuilt against a patched ESP-IDF and shipped that firmware; only Bluetooth Classic (BR/EDR) use is in scope.",
    },
    {
      q: "Does an attacker need to pair with my device first?",
      a: "No. The researchers state that all of V1 to V16 can be triggered without any previous pairing or authentication; the attacker needs only the target's Bluetooth device address and to be in radio range.",
    },
    {
      q: "What does 'No fix' mean in the BrakTooth patch table?",
      a: "ASSET uses it when the chipset vendor reproduced the issue but had no plan to release a patch. In its table, Qualcomm CSR8811/CSR8510 and Texas Instruments CC2564C carry that status. If your product uses one of those parts with Bluetooth Classic exposed, the mitigation has to come from your own design: limiting discoverability, recovering from deadlocks, or replacing the part.",
    },
    {
      q: "Does BrakTooth affect Bluetooth Low Energy?",
      a: "BrakTooth targets the Bluetooth Classic (BR/EDR) Link Manager Protocol and baseband. The BLE-side equivalent from the same research group is SweynTooth, which covers link-layer and pairing bugs in BLE SDKs.",
    },
  ],
};

export const body = `
<p><strong>BrakTooth</strong> is a family of vulnerabilities in the closed Bluetooth Classic (BR/EDR) controller firmware of commercial chipsets, disclosed in 2021 by the ASSET Research Group at the Singapore University of Technology and Design. The researchers tested 13 devices from 11 vendors and found 16 new vulnerabilities in the Link Manager Protocol and baseband handling; most crash or deadlock the controller, and one gives arbitrary code execution on the Espressif ESP32. None needs pairing. Because a Bluetooth controller is shared across every product built on it, the researchers estimated BrakTooth reached over 1,400 product listings &mdash; and they expected more beyond that.</p>

<p>This teardown is for the engineer whose product uses a Bluetooth Classic SoC or module. It explains the bug classes, why closed controller firmware made them hard to find and harder to fix, which parts were affected and patched, and what an integrator could have done.</p>

<h2>The component: Bluetooth controller firmware and the Link Manager</h2>

<p>A Bluetooth Classic chip runs two layers of firmware you rarely see. The baseband handles the radio link; the Link Manager negotiates the connection with the remote device using the Link Manager Protocol (LMP) &mdash; feature exchange, timing, slot allocation, authentication. This all runs inside the controller, beneath HCI, so the host operating system and your application never see LMP packets at all.</p>

<p>That placement is why BrakTooth existed. In <a href="https://asset-group.github.io/disclosures/braktooth/">ASSET's BrakTooth disclosure</a>, the researchers note that LMP packets cannot be sent from the host on normal Bluetooth hardware, and that the Core Specification only allows a limited <em>&ldquo;LMP test mode&rdquo;</em>. Their conclusion: when the same flooding attacks worked across SoCs from different major vendors, <em>&ldquo;it indicates that there is a lack of flexible tools for over-the-air testing even in 2021.&rdquo;</em> Code that nobody can send hostile input to is code that has never been tested against hostile input.</p>

<p>ASSET built that capability with a cheap ESP32 development kit (ESP-WROVER-KIT) running custom, non-compliant LMP firmware, plus a PC-side fuzzer and PoC tool, now published in the <a href="https://github.com/Matheus-Garbelini/braktooth_esp32_bluetooth_classic_attacks">BrakTooth GitHub repository</a>.</p>

<h2>The bugs</h2>

<p>ASSET groups the impacts into crashes (fatal assertions, faults from buffer or heap overflows in SoC firmware) and deadlocks (the device stops communicating over Bluetooth). Selected entries from the disclosure and PoC repository:</p>

<table>
  <thead>
    <tr><th>ID</th><th>Name</th><th>CVE(s)</th><th>Affected SoC / product</th><th>Impact</th></tr>
  </thead>
  <tbody>
    <tr><td>V1</td><td>Feature Pages Execution</td><td>CVE-2021-28139</td><td>Espressif ESP32</td><td>Arbitrary code execution / deadlock</td></tr>
    <tr><td>V2</td><td>Truncated SCO Link Request</td><td>CVE-2021-34144</td><td>Zhuhai Jieli AC6366C</td><td>Deadlock</td></tr>
    <tr><td>V3</td><td>Duplicated IOCAP</td><td>CVE-2021-28136</td><td>Espressif ESP32</td><td>Crash</td></tr>
    <tr><td>V4</td><td>Feature Response Flooding</td><td>CVE-2021-28135, CVE-2021-28155, CVE-2021-31717</td><td>ESP32; JBL TUNE500BT; Xiaomi MDZ-36-DB</td><td>Crash</td></tr>
    <tr><td>V5</td><td>LMP Auto Rate Overflow</td><td>CVE-2021-31609, CVE-2021-31612</td><td>Silabs WT32i; Jieli AC6905X</td><td>Crash / deadlock</td></tr>
    <tr><td>&mdash;</td><td>Invalid Timing Accuracy</td><td>CVE-2021-34147, CVE-2021-33139, CVE-2021-30348</td><td>Infineon (Cypress) CYW20735B1; Intel AX200; Qualcomm Snapdragon 845/855 and others</td><td>Crash / firmware reboot</td></tr>
    <tr><td>&mdash;</td><td>AU Rand Flooding</td><td>CVE-2021-34146, CVE-2021-34149, CVE-2021-31610, CVE-2021-34143</td><td>CYW20735B1; TI CC2564C; Bluetrum; Jieli AC6366C</td><td>Crash / deadlock</td></tr>
    <tr><td>&mdash;</td><td>LMP Paging Scan Disable</td><td>CVE-2021-33155</td><td>Intel AX200</td><td>Deadlock (paging disabled)</td></tr>
    <tr><td>&mdash;</td><td>LMP Length Overflow over 2-DH1</td><td>CVE-2021-35093</td><td>Qualcomm CSR8811 / CSR8510</td><td>Deadlock / crash</td></tr>
  </tbody>
</table>

<p>The full list, with all CVE IDs and later vendor additions (Mediatek, Samsung, Airoha), is on the disclosure page. At the time of its introduction the researchers counted 16 new vulnerabilities, 25 CVEs assigned and two pending from Intel.</p>

<h2>Root cause: V1, Feature Pages Execution on the ESP32</h2>

<p>V1 is worth reading closely because it is the textbook embedded bug. ASSET's description: the Bluetooth Classic implementation in ESP-IDF 4.4 and earlier <em>&ldquo;does not properly restrict the Feature Page upon reception of an LMP Feature Response Extended packet.&rdquo;</em></p>

<p>LMP lets devices exchange extended feature bitmaps one numbered page at a time. The receiving firmware uses the page number to decide where to put, or how to dispatch, what arrives. ASSET sent <code>LMP_feature_res_ext</code> with an invalid page number of <code>0x62</code> after LMP setup. The page number was not bounds-checked, and the contents of the feature field could be used to execute code at an arbitrary address in the ESP32 firmware. In ASSET's demonstration, that address could be <code>nvs_flash_erase</code> (wipe stored data) or a function that disables Wi-Fi; more generally, <em>&ldquo;call I/O functions that may control actuators.&rdquo;</em> The attacker needs a dump of the firmware to know the addresses &mdash; which, for a product without flash encryption, is an afternoon with a serial adapter.</p>

<p>The pattern in firmware terms:</p>

<pre><code>/* Illustrative pattern, not Espressif's code */
void on_lmp_feature_res_ext(const uint8_t *pdu) {
    uint8_t page = pdu[1];          /* attacker-controlled */
    /* missing: if (page &gt; MAX_FEATURE_PAGE) reject(); */
    feature_handlers[page](pdu + 3);
}
</code></pre>

<p>An attacker-controlled index into a table, unvalidated, in a protocol handler reachable before authentication. Every C firmware codebase has this shape somewhere. The question is whether something tests it.</p>

<h2>Who was affected, and who patched</h2>

<p>ASSET's evaluation devices spanned Bluetooth 3.0 to 5.2 parts: Intel AX200 (in a laptop), Qualcomm WCN3990 (in a Pocophone F1), TI CC2564C, Zhuhai Jieli AC6366C, AC6925C and AC6905X, Cypress CYW20735B1, Bluetrum AB5301A, Actions ATS281X (in a Xiaomi speaker), Espressif ESP32, Harman JX25X (in JBL TUNE500BT headphones), Qualcomm CSR8811 and Silabs WT32i. Searching the Bluetooth listings for those parts, the researchers report that <em>&ldquo;as of August 23, 2021, the total number of listings affected is over 1400,&rdquo;</em> and point out that a single Intel listing can cover hundreds of laptop models.</p>

<p>Their product examples are the useful part: an industrial IoT module (u-blox NINA-W106, ESP32-based), a Koyo Electronics PLC (ESP32-based), automotive infotainment (Volvo FH, Qualcomm CSR8811/8510) and an in-flight audio system (Becker Avionics AMU6500, Silabs WT32i). None of those makers wrote the vulnerable code.</p>

<p>ASSET's patch table, as updated on 1 November 2021, is the sobering part:</p>

<table>
  <thead>
    <tr><th>Vendor / SoC</th><th>Firmware or SDK tested</th><th>Status</th></tr>
  </thead>
  <tbody>
    <tr><td>Espressif ESP32</td><td>esp-idf-4.4</td><td>Available</td></tr>
    <tr><td>Infineon (Cypress) CYW20735B1</td><td>WICED SDK 2.9.0</td><td>Available</td></tr>
    <tr><td>Bluetrum AB5301A</td><td>V06X_S6645</td><td>Available (contact vendor)</td></tr>
    <tr><td>Zhuhai Jieli AC6366C</td><td>fw-AC63_BT_SDK 0.9.0</td><td>Available</td></tr>
    <tr><td>Intel AX200</td><td>Linux ibt-12-16.ddc; Windows 22.40.0</td><td>TBA (patch sent to OEMs)</td></tr>
    <tr><td>Qualcomm WCN3990/8</td><td>crbtfw21.tlv, patch 0x0002</td><td>TBA</td></tr>
    <tr><td>Harman JX25X</td><td>unspecified</td><td>Patch in progress</td></tr>
    <tr><td>Jieli AC6925C / AC6905X, Actions ATS281X, Silabs WT32i</td><td>various</td><td>Investigation in progress</td></tr>
    <tr><td>Qualcomm CSR8811/CSR8510</td><td>v9.1.12.14</td><td><strong>No fix</strong></td></tr>
    <tr><td>Texas Instruments CC2564C</td><td>cc256xc_bt_sp_v1.4</td><td><strong>No fix</strong></td></tr>
  </tbody>
</table>

<p>ASSET defines "No fix" as the vendor having reproduced the issue with no plan to release a patch. The researchers also note that the Qualcomm CSR8811/510 used in the Volvo FH example is unlikely to receive a patch, and that they had no response from Silicon Labs on the WT32i used in the avionics example.</p>

<h2>Why it spread</h2>

<ol>
  <li><strong>Controller firmware is shared and opaque.</strong> ASSET's own framing: <em>&ldquo;As the BT stack is often shared across many products, it is highly probable that many other products ... are affected.&rdquo;</em> The integrator gets a binary blob and an HCI interface.</li>
  <li><strong>Nobody could test it from outside.</strong> Standard hardware cannot send arbitrary LMP. Qualification tests conformance. Hostile LMP input went untested until researchers built their own non-compliant controller.</li>
  <li><strong>The fix chain is long.</strong> Chipset vendor to module vendor to product maker to device. ASSET's "TBA" status means the chipset vendor has handed the patch to OEMs and it is up to them to ship it. "No fix" means the chain never starts.</li>
</ol>

<p>The BLE counterpart is <a href="/posts/teardown-sweyntooth-ble/">SweynTooth</a>, from the same group; the host-stack counterpart is <a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a>. The supply-chain shape is the same one behind the TCP/IP stack bugs in <a href="/posts/teardown-ripple20-treck/">Ripple20</a> and <a href="/posts/teardown-urgent-11-ipnet/">URGENT/11</a>.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — If you have integrated an ESP32 or another Bluetooth Classic part, describe whether you could tell which controller firmware version your shipped units were running, and how you would have pushed the BrakTooth fix to them. One paragraph.</blockquote>

<h2>What would have caught it</h2>

<h3>Inventory down to controller firmware version</h3>
<p>For ESP32, the controller library ships with ESP-IDF, so the ESP-IDF version in your <a href="/posts/sbom-for-embedded-firmware/">firmware SBOM</a> answers the question. For a module with its own controller firmware, or a part whose firmware is loaded by the host OS driver (as with Intel's <code>ibt-*</code> files), record that version separately. If the BOM says only "BT module, vendor X", you cannot answer "are we affected?".</p>

<h3>Turn off what you do not use</h3>
<p>Many ESP32 products only use BLE or Wi-Fi. If Bluetooth Classic is not a feature, do not enable the BR/EDR controller. The V1 attack surface does not exist on a product that never runs Classic.</p>

<h3>Over-the-air negative testing</h3>
<p>The BrakTooth tool runs on a commodity ESP-WROVER-KIT. Running its exploit list against your product's development unit is a day of work. ASSET explicitly suggests vendors of SoCs, modules and end products use the PoC to validate their stacks.</p>

<h3>Flash encryption and readout protection</h3>
<p>V1 lets an attacker call arbitrary functions, but they need addresses, which come from a firmware dump. Encrypted flash and disabled debug readout raise that cost, which turns a reliable exploit into a crash. This is defence in depth, not a fix.</p>

<h3>Deadlock-aware watchdogs and an update path</h3>
<p>Many BrakTooth bugs deadlock the controller rather than crashing it, and ASSET notes several required a manual reset. A host-side health check that detects an unresponsive controller and resets it turns a field return into a blip. And the patched controller firmware has to actually reach deployed units, which means your OTA mechanism must cover it.</p>

<h2>CRA mapping</h2>

<p>Under <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a>:</p>

<table>
  <thead>
    <tr><th>CRA provision</th><th>Obligation (abridged)</th><th>BrakTooth lesson</th></tr>
  </thead>
  <tbody>
    <tr><td>Art 13(5)</td><td>Due diligence when integrating third-party components</td><td>A chipset with a "no fix" history is a due-diligence finding; ask about patch policy before design-in</td></tr>
    <tr><td>Art 13(6)</td><td>Report component vulnerabilities to the maintainer; remediate under Annex I Part II</td><td>If the vendor will not fix, remediation is yours: disable, mitigate, or replace</td></tr>
    <tr><td>Annex I Part II (1)</td><td>Identify and document components, including an SBOM</td><td>Controller firmware version per product</td></tr>
    <tr><td>Annex I Part II (3)</td><td>Effective and regular security tests and reviews</td><td>Run the public LMP exploit set every release</td></tr>
    <tr><td>Annex I Part II (2), (7), (8)</td><td>Remediate without delay; secure, timely update distribution</td><td>OTA that reaches the controller, not only the app MCU</td></tr>
    <tr><td>Art 14</td><td>Actively exploited vulnerabilities: 24-hour early warning</td><td>Map affected SoC and firmware version to SKUs within a day</td></tr>
  </tbody>
</table>

<p>The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Article 14 explainer</a> covers the clocks; the <a href="/cra-checklist/">CRA checklist</a> covers the rest.</p>

<h2>What to do on Monday</h2>
<ul>
  <li>For each product, record whether Bluetooth Classic is enabled at all. If it is not needed, disable the BR/EDR controller in the build.</li>
  <li>For products that need it, record the controller firmware or SDK version and compare against ASSET's patch table.</li>
  <li>Run the BrakTooth exploit list against a dev unit. Note which tests deadlock the controller and whether your firmware recovers without a power cycle.</li>
  <li>If any part on your BOM shows "No fix", write down the compensating control now rather than at the next disclosure.</li>
</ul>

<p>More in this series: <a href="/posts/teardown-sweyntooth-ble/">SweynTooth</a>, <a href="/posts/teardown-blueborne-bluetooth/">BlueBorne</a>, <a href="/posts/teardown-krack-wpa2/">KRACK</a>, <a href="/posts/teardown-ripple20-treck/">Ripple20</a>, <a href="/posts/teardown-urgent-11-ipnet/">URGENT/11</a>, and <a href="/posts/teardown-badbox-2-botnet/">BadBox 2.0</a>.</p>
`;
