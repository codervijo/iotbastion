// v3.B — STRIDE threat modeling for connected devices. Primary keyword: "stride threat model".
// Secondaries: "stride threat modeling".
// Sources fetched 2026-12-24:
//   Microsoft Learn, "Uncover Security Design Flaws Using The STRIDE Approach" (MSDN Magazine, Nov 2006,
//     Hernan, Lambert, Ostwald, Shostack) — Figure 3 (threat → property), Figure 4 (DFD symbols),
//     Figure 5 (threats per element), DFD rules of thumb, replay example, composition caveat.
//   Microsoft Learn training module "Threat modeling framework" — category / security control table.
//   Microsoft Learn, Threat Modeling Tool "Threats" page — STRIDE category descriptions.
//   Regulation (EU) 2024/2847 (CRA), EUR-Lex full text — Art 13(1)–(4), Annex I Part I, Annex VII point 3.
//   ISA, ANSI/ISA-62443-4-1-2018 table of contents PDF — practice titles SR-1, SR-2, SR-5, SVV-2.
//   OWASP Threat Modeling Cheat Sheet — four questions, technique-selection table, maintenance guidance.
//   linddun.org — LINDDUN categories and maintainer.
//   Bruce Schneier, "Attack Trees", Dr. Dobb's Journal, Dec 1999.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "stride-threat-model-embedded",
  title: "STRIDE Threat Model for Connected Devices: A Worked Example",
  excerpt:
    "Run STRIDE on a real-shaped IoT product: data-flow diagram, trust boundaries, a threat table per element, and how it feeds the CRA risk assessment.",
  date: "December 24, 2026",
  dateISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "Do I have to use STRIDE to comply with the Cyber Resilience Act?",
      a: "No. Article 13 of the CRA requires a documented cybersecurity risk assessment that analyses risks based on intended purpose, foreseeable use and conditions of use, and says how each Annex I Part I point (2) requirement applies. It does not name a method. STRIDE is one way to produce the threat analysis inside that assessment; attack trees, PASTA or another method are equally valid if the output covers the same ground.",
    },
    {
      q: "Which STRIDE categories apply to which parts of the diagram?",
      a: "Microsoft's original STRIDE article maps them per element type: data flows and data stores are checked for tampering, information disclosure and denial of service; processes for all six categories; interactors (external entities) for spoofing and repudiation. Trust boundaries are examined for threats unique to the crossing.",
    },
    {
      q: "Is the inside of the enclosure a trust boundary?",
      a: "For most connected products, yes. Anyone who owns a unit can open it, so the debug port, the flash chip and internal buses are reachable by an attacker. Drawing the enclosure as a boundary makes the debug header and external flash show up as interactors and data stores you have to analyse, instead of disappearing as trusted internals.",
    },
    {
      q: "How often should the threat model be updated?",
      a: "Whenever the design changes, and as part of each release that touches an interface, a trust boundary or a security function. The CRA requires the risk assessment to be documented and updated as appropriate during the support period, so a threat model versioned alongside the firmware is the practical way to show that.",
    },
    {
      q: "STRIDE does not cover privacy. What do I use for that?",
      a: "LINDDUN, a privacy threat modeling framework from KU Leuven, covers linking, identifying, non-repudiation, detecting, data disclosure, unawareness and non-compliance. The OWASP threat modeling cheat sheet recommends it where privacy-specific prompts are needed that STRIDE's security properties do not fully represent.",
    },
  ],
};

export const body = `
<p>A STRIDE threat model breaks a system into the elements of a data-flow diagram and checks each one against six threat categories: <strong>S</strong>poofing, <strong>T</strong>ampering, <strong>R</strong>epudiation, <strong>I</strong>nformation disclosure, <strong>D</strong>enial of service and <strong>E</strong>levation of privilege. Each category is the violation of one security property — authentication, integrity, non-repudiation, confidentiality, availability and authorization respectively, as <a href="https://learn.microsoft.com/en-us/archive/msdn-magazine/2006/november/uncover-security-design-flaws-using-the-stride-approach">Microsoft's original STRIDE article</a> lays out. On a connected device the method is the same as for a web service, but the diagram has to include the parts web threat models leave out: the debug port, the flash chip, the radio and the update path.</p>

<p>This page walks through a complete STRIDE pass on a realistically shaped IoT product, then shows where the output goes in the EU Cyber Resilience Act's cybersecurity risk assessment.</p>

<h2>The six STRIDE categories and the property each one violates</h2>

<p>The mapping below is Figure 3 of the 2006 MSDN Magazine article by Hernan, Lambert, Ostwald and Shostack, and the same pairing is used in Microsoft's current <a href="https://learn.microsoft.com/en-us/training/modules/tm-use-a-framework-to-identify-threats-and-find-ways-to-reduce-or-eliminate-risk/1b-threat-modeling-framework">threat modeling training module</a>. The "on a device" column is this page's illustration, not Microsoft's.</p>

<table>
  <thead><tr><th>Threat</th><th>Property violated</th><th>Microsoft's short definition</th><th>On a device, for example</th></tr></thead>
  <tbody>
    <tr><td>Spoofing</td><td>Authentication</td><td>Pretending to be someone or something else</td><td>A phone that is not the owner's pairs and sends commands; a server that is not yours serves an update</td></tr>
    <tr><td>Tampering</td><td>Integrity</td><td>Changing data without authorization</td><td>Modified firmware image, rewritten configuration in external flash, altered telemetry in transit</td></tr>
    <tr><td>Repudiation</td><td>Non-repudiation</td><td>Not claiming responsibility for an action taken</td><td>A user claims they never sent the unlock command; no log can show otherwise</td></tr>
    <tr><td>Information disclosure</td><td>Confidentiality</td><td>Seeing data without permission</td><td>Wi-Fi credentials or a device private key read out of flash or over the debug port</td></tr>
    <tr><td>Denial of service</td><td>Availability</td><td>Overwhelming the system</td><td>Malformed radio frames that crash the parser; an update that bricks the unit</td></tr>
    <tr><td>Elevation of privilege</td><td>Authorization</td><td>Having permissions I shouldn't have</td><td>A buffer overflow in the BLE handler gives code execution in the firmware's single privilege level</td></tr>
  </tbody>
</table>

<p>Microsoft's <a href="https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool-threats">Threat Modeling Tool documentation</a> gives longer definitions. Two are worth reading closely for embedded work. Tampering covers both "unauthorized changes made to persistent data" and "the alteration of data as it flows between two computers over an open network" — on a device, that is flash at rest and the radio link in flight. Elevation of privilege includes the case where an attacker has "become part of the trusted system itself", which on a bare-metal MCU with no privilege separation is what any memory-corruption bug in a network-facing parser amounts to.</p>

<h2>How STRIDE is applied: diagram first, then per element</h2>

<p>STRIDE is not a brainstorm with six headings. The method in the Microsoft article is: decompose the system into components, analyse each component for susceptibility to the threats, mitigate, and repeat until the remaining threats are acceptable. The decomposition is a data-flow diagram (DFD) with five kinds of element:</p>

<ul>
  <li><strong>Data flow</strong> — data in motion (a UART line, a BLE characteristic write, an HTTPS request).</li>
  <li><strong>Data store</strong> — data at rest (internal flash, an external SPI flash chip, a cloud database).</li>
  <li><strong>Process</strong> — code that runs (the application firmware, the bootloader, a cloud service).</li>
  <li><strong>Interactor</strong> — an endpoint outside the system's scope (a person, a phone app, a lab bench with a debug probe).</li>
  <li><strong>Trust boundary</strong> — the border between trusted and untrusted elements, drawn as a dotted line.</li>
</ul>

<p>The useful part is Figure 5 of that article, which says which categories apply to which element. It keeps the analysis finite:</p>

<table>
  <thead><tr><th>Element</th><th>S</th><th>T</th><th>R</th><th>I</th><th>D</th><th>E</th></tr></thead>
  <tbody>
    <tr><td>Data flows</td><td></td><td>X</td><td></td><td>X</td><td>X</td><td></td></tr>
    <tr><td>Data stores</td><td></td><td>X</td><td></td><td>X</td><td>X</td><td></td></tr>
    <tr><td>Processes</td><td>X</td><td>X</td><td>X</td><td>X</td><td>X</td><td>X</td></tr>
    <tr><td>Interactors</td><td>X</td><td></td><td>X</td><td></td><td></td><td></td></tr>
  </tbody>
</table>

<p>The article's stopping rule follows from it: you have addressed tampering, information disclosure and denial of service against every data flow and data store, all six against every process, spoofing and repudiation for every interactor, and "unique threats that affect your trust boundaries". The authors are explicit that this does not prove the system secure.</p>

<h2>A worked example: the data-flow diagram of a connected device</h2>

<p>The product: a mains-powered smart lock controller. An MCU runs the application firmware and a bootloader. It talks BLE to a phone app for local unlock and setup, and Wi-Fi to a vendor cloud for remote unlock and telemetry. Configuration and credentials sit in an external SPI flash chip. Firmware updates come from the cloud. The board has an SWD header left from manufacturing. Every product in this class has some version of these parts.</p>

<pre><code>                 TB-1: enclosure (physical access)
  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .
  .                                                        .
  .   [P1 Bootloader] --verify--> (P2 Application firmware) .
  .          ^                        |        |      ^     .
  .          | DF6 image              | DF4    | DF5  | DF3 .
  .          |                        v        v      |     .
  .   ==DS1 internal flash==   ==DS2 SPI flash: config, keys==
  .                                                        .
  .   [I1 SWD header] &lt;--DF7 debug--> P2                    .
  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .
          |  DF1 BLE                        |  DF2 Wi-Fi/TLS
   . . . .|. . . TB-2: radio . . . .  . . . |. . TB-3: internet . .
          v                                 v
   [I2 Phone app]                  (P3 Vendor cloud API) -- ==DS3 update store==
   [I3 Owner]                               |  DF8 update download
                                            '--> DF2 --> P2 --> DF6 --> DS1
</code></pre>

<p>Elements, named so the table rows can refer to them:</p>

<ul>
  <li><strong>Processes:</strong> P1 bootloader, P2 application firmware, P3 vendor cloud API.</li>
  <li><strong>Data stores:</strong> DS1 internal flash (firmware slots), DS2 external SPI flash (Wi-Fi credentials, device key, lock configuration), DS3 cloud update store.</li>
  <li><strong>Interactors:</strong> I1 SWD debug header (whoever holds a probe), I2 phone app, I3 the owner.</li>
  <li><strong>Data flows:</strong> DF1 BLE phone↔firmware, DF2 Wi-Fi/TLS firmware↔cloud, DF3/DF4/DF5 firmware↔SPI flash (the SPI bus itself), DF6 image write to the update slot, DF7 debug access, DF8 update download.</li>
  <li><strong>Trust boundaries:</strong> TB-1 the enclosure, TB-2 the radio, TB-3 the internet.</li>
</ul>

<p>TB-1 is the one teams leave out. If the enclosure is not drawn as a boundary, the SPI bus and the SWD header sit inside the "trusted" zone and generate no threats. But anyone who owns a unit can open it. Drawing TB-1 turns the debug header into an interactor that must be analysed for spoofing, and the SPI bus into a data flow crossing a boundary that must be analysed for tampering and disclosure.</p>

<p>Check the diagram against the Microsoft article's rules of thumb before going further. No data sinks: DS3 is written by someone — the release pipeline — and that writer belongs on a fuller diagram. No data moving without a process: the image does not go from the cloud "into flash"; P2 receives it and writes it, and P1 reads and verifies it. Collapse similar elements inside one boundary, and keep a context diagram plus breakout diagrams rather than one picture of everything.</p>

<h2>The STRIDE table, element by element</h2>

<p>Only the categories Figure 5 assigns to each element type are listed. Mitigations are design choices for this example, not a prescription for every product.</p>

<h3>I1 — SWD debug header (interactor, crosses TB-1)</h3>

<table>
  <thead><tr><th>Threat</th><th>What it looks like here</th><th>Mitigation</th></tr></thead>
  <tbody>
    <tr><td>S</td><td>Anyone with a probe is treated as the factory: full read and write of memory, halt, single-step</td><td>Lock debug in production or require debug authentication; see <a href="/posts/reading-jtag-output-locked-out/">what a locked-out JTAG/SWD port looks like</a></td></tr>
    <tr><td>R</td><td>A unit returned from the field has modified firmware and nothing records that debug was ever opened</td><td>Where the part supports it, record debug-unlock events in a tamper-evident counter or log</td></tr>
  </tbody>
</table>

<p>The header's location and pin order are usually standard, which is why it is the first thing an attacker looks for. The <a href="/posts/jtag-swd-connector-pinout-reference/">JTAG and SWD connector pinout reference</a> shows what they will be matching against.</p>

<h3>DF1 — BLE link between phone and firmware (crosses TB-2)</h3>

<table>
  <thead><tr><th>Threat</th><th>What it looks like here</th><th>Mitigation</th></tr></thead>
  <tbody>
    <tr><td>T</td><td>An unlock command is captured and replayed later</td><td>Application-layer authentication with a nonce or counter, not reliance on link-layer pairing alone</td></tr>
    <tr><td>I</td><td>Setup flow sends Wi-Fi credentials in a readable characteristic</td><td>Encrypt the provisioning payload end to end; only expose setup characteristics in setup mode</td></tr>
    <tr><td>D</td><td>Connection flooding keeps the legitimate phone out</td><td>Connection limits and a physical fallback (keypad, key) for the lock function</td></tr>
  </tbody>
</table>

<p>The replay row is the same lesson the Microsoft article draws from its own sample system: a prebuilt checklist question — is the flow "hashed, MAC'd, or signed" with "anti-replay defenses such as time stamps or counters?" — surfaces an attack the brainstorm missed. Authenticity without freshness still lets an attacker reuse a valid message.</p>

<h3>P2 — application firmware (process)</h3>

<table>
  <thead><tr><th>Threat</th><th>What it looks like here</th><th>Mitigation</th></tr></thead>
  <tbody>
    <tr><td>S</td><td>Firmware accepts a cloud endpoint that is not the vendor's</td><td>Pin the server's CA or key; verify the certificate chain</td></tr>
    <tr><td>T</td><td>Code or constants modified in flash between boots</td><td>Verified boot by P1 on every boot, not only after update</td></tr>
    <tr><td>R</td><td>Remote unlocks cannot be attributed to an account</td><td>Cloud-side signed audit log of commands; device-side event log with sequence numbers</td></tr>
    <tr><td>I</td><td>Device key readable by any code path, or leaked in a crash dump over UART</td><td>Key in a protected region or secure element; no secrets in logs</td></tr>
    <tr><td>D</td><td>Malformed frame from DF1 or DF2 crashes the parser and the watchdog loops</td><td>Bounds-checked parsers, fuzzing, and a watchdog recovery path that does not lose the lock state</td></tr>
    <tr><td>E</td><td>Memory corruption in a network-facing parser yields code execution with full device rights</td><td>Isolation where the MCU supports it (MPU regions, TrustZone-M), stack protection, static analysis and fuzzing of parsers</td></tr>
  </tbody>
</table>

<h3>DS2 and DF3–DF5 — external SPI flash and its bus (crosses TB-1)</h3>

<table>
  <thead><tr><th>Threat</th><th>What it looks like here</th><th>Mitigation</th></tr></thead>
  <tbody>
    <tr><td>T</td><td>Chip desoldered or clipped, configuration rewritten (e.g. owner list)</td><td>Authenticate stored configuration (MAC with a device-unique key held inside the MCU)</td></tr>
    <tr><td>I</td><td>Wi-Fi password and device key dumped with a flash reader</td><td>Encrypt secrets at rest with a key that never leaves the MCU; better, keep the device key off external flash entirely</td></tr>
    <tr><td>D</td><td>Flash filled or corrupted so the device cannot boot its configuration</td><td>Defaults that fail safe; factory-reset path that does not depend on the corrupted data</td></tr>
  </tbody>
</table>

<h3>DF8, DF6 and P1 — the update path</h3>

<table>
  <thead><tr><th>Threat</th><th>What it looks like here</th><th>Mitigation</th></tr></thead>
  <tbody>
    <tr><td>T (DF8, DF6)</td><td>Modified image delivered by a compromised server or written over SWD</td><td>Image signed offline; P1 verifies the signature before boot, independent of TLS on the download</td></tr>
    <tr><td>T (downgrade)</td><td>Old, validly signed image with a known bug is reinstalled</td><td>Anti-rollback: a monotonic version counter the bootloader enforces</td></tr>
    <tr><td>D (DF6)</td><td>Power loss during write leaves no bootable image</td><td>Two slots with swap and revert</td></tr>
    <tr><td>S, E (P1)</td><td>Bootloader accepts an image signed by a key the attacker controls</td><td>Public key in immutable storage; bootloader itself verified by ROM where the part supports it</td></tr>
  </tbody>
</table>

<p>Each row in that table corresponds to a configuration choice that is easy to get half right. <a href="/posts/secure-boot-isnt-just-turn-it-on/">Secure boot isn't just "turn it on"</a> goes through them link by link.</p>

<h3>I2 — phone app (interactor) and P3 — cloud API</h3>

<p>The phone app is an interactor from the device's point of view: spoofing (a cloned or modified app) and repudiation (an owner denies an action) are the categories that apply. The cloud API is a process and gets all six; a full model gives it its own breakout diagram, with the device shown as an interactor on the far side of TB-3 — the Microsoft article recommends exactly this, a separate model for each side of a boundary in which the other side is "nothing more than a set of external interactors".</p>

<h2>Where STRIDE threat models go wrong on devices</h2>

<ul>
  <li><strong>Leaving the enclosure out.</strong> The failure above. The model then reports no threats on the debug port or flash bus, and a hobbyist with a clip finds them in an afternoon.</li>
  <li><strong>Modelling the protocol you intended, not the one an attacker speaks.</strong> The Microsoft authors put it bluntly: "the attacker doesn't have to respect your protocol or use your tools". Every row for DF1 and DF2 should assume arbitrary bytes, not your phone app's well-formed messages.</li>
  <li><strong>Arguing about the category.</strong> Deleting a user from the owner list could be tampering or denial of service. The article's advice: "Don't get too hung up over the terminology." The threat matters; the letter does not.</li>
  <li><strong>Treating composition as safe.</strong> The article notes that "threats materialize only when systems are joined to create larger systems". A module certified in one product is a new element in yours; its assumptions about its host are now your trust boundary.</li>
  <li><strong>Writing it once.</strong> A threat model frozen at design review describes a product that no longer exists after the first feature release.</li>
</ul>

<h2>From STRIDE output to the CRA cybersecurity risk assessment</h2>

<p>The Cyber Resilience Act does not mention STRIDE, but it requires the analysis STRIDE produces. Article 13(2) of <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a> says manufacturers "shall undertake an assessment of the cybersecurity risks associated with a product with digital elements and take the outcome of that assessment into account during the planning, design, development, production, delivery and maintenance phases". Article 13(3) sets the minimum content:</p>

<ul>
  <li>an analysis of cybersecurity risks "based on the intended purpose and reasonably foreseeable use, as well as the conditions of use", such as "the operational environment or the assets to be protected";</li>
  <li>whether, and how, each security requirement in Annex I Part I point (2) applies and is implemented;</li>
  <li>how the manufacturer applies Annex I Part I point (1) and the vulnerability handling requirements of Part II;</li>
  <li>that it is "documented and updated as appropriate during a support period".</li>
</ul>

<p>Article 13(4) puts the assessment into the technical documentation, and <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Annex VII</a> point 3 lists it there as "an assessment of the cybersecurity risks against which the product with digital elements is designed, developed, produced, delivered and maintained pursuant to Article 13". Where a requirement is not applicable, Article 13(4) requires "a clear justification".</p>

<p>A STRIDE table is most of the "analysis of cybersecurity risks" part. The DFD is also close to what Annex VII point 2(a) asks for: "a description of the system architecture explaining how software components build on or feed into each other". What STRIDE does not produce on its own is the requirement-by-requirement applicability statement. The STRIDE properties line up with several Annex I Part I point (2) letters, which makes that statement easier to write. The mapping below is this page's, not the Regulation's:</p>

<table>
  <thead><tr><th>STRIDE category</th><th>Annex I Part I point (2) requirement it informs</th></tr></thead>
  <tbody>
    <tr><td>Spoofing, Elevation of privilege</td><td>(d) protection from unauthorised access by appropriate control mechanisms, including authentication, identity or access management systems</td></tr>
    <tr><td>Tampering</td><td>(f) protect the integrity of stored, transmitted or otherwise processed data, commands, programs and configuration</td></tr>
    <tr><td>Repudiation</td><td>(l) record and monitor relevant internal activity, including access to or modification of data, services or functions</td></tr>
    <tr><td>Information disclosure</td><td>(e) protect the confidentiality of stored, transmitted or otherwise processed data</td></tr>
    <tr><td>Denial of service</td><td>(h) protect the availability of essential and basic functions, including resilience against denial-of-service attacks</td></tr>
    <tr><td>All, via the DFD's interactors and boundary crossings</td><td>(j) limit attack surfaces, including external interfaces; (k) reduce the impact of an incident using exploitation mitigation mechanisms</td></tr>
  </tbody>
</table>

<p>The practical format: keep each STRIDE row with an ID, the element, the threat, the mitigation, the Annex I letter it supports, and the residual risk accepted. That one table then answers Article 13(3)'s "whether and, if so in what manner" question for each requirement, and the rows with no mitigation become the written justifications Article 13(4) asks for. The <a href="/cra-checklist/">CRA compliance checklist</a> lists the other artefacts the technical file needs, and <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">the CRA overview for embedded engineers</a> covers the obligations around it.</p>

<h2>IEC 62443-4-1: threat model as a named practice</h2>

<p>In the industrial security standard, the threat model is a named requirement. The published table of contents of <a href="https://www.isa.org/getmedia/99afef02-46b1-4d75-9b46-4c4531fd1c34/isa-62443-4-1-toc.pdf">ANSI/ISA-62443-4-1-2018</a> lists, under Practice 2 – Specification of security requirements, "SR-1: Product security context", "SR-2: Threat model", "SR-3: Product security requirements" and "SR-5: Security requirements review", and under Practice 5 – Security verification and validation testing, "SVV-2: Threat mitigation testing". The normative text sits behind the paywall and is not quoted here. The ordering alone tells you the shape of the evidence: the threat model sits between the product security context and the security requirements, and a later practice tests the mitigations. A STRIDE table whose rows each name a mitigation and a test covers that chain. <a href="/posts/iec-62443-4-1-4-2-device-firmware/">IEC 62443-4-1 and 4-2 for device firmware</a> goes through the rest of the practices.</p>

<h2>Limits of STRIDE, and what to use alongside it</h2>

<p>The STRIDE authors were candid about the limits. Their article says "there aren't any well-established ways to measure the quality of a threat model", that decomposing and mitigating per component lets you argue a system is secure but "we can't prove it", and that a threat model built from memory "will be limited not only by what you know, but what you happen to remember". Their remedy is checklists: threat trees per element type and attack patterns per technology.</p>

<p>The <a href="https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html">OWASP Threat Modeling Cheat Sheet</a> suggests starting "with STRIDE for a technical design" and switching technique "when the scope requires a different view". Its selection table includes:</p>

<ul>
  <li><strong>Attack trees</strong> — start from the attacker's goal and decompose the paths to it. Bruce Schneier's <a href="https://www.schneier.com/academic/archives/1999/12/attack_trees.html">1999 description</a> puts the goal at the root, with OR nodes as alternatives and AND nodes as steps that must all succeed. They suit a single high-value goal, such as "open the lock without an authorised phone", better than a per-element sweep does.</li>
  <li><strong>LINDDUN</strong> — privacy threats that STRIDE's properties do not fully cover. <a href="https://linddun.org/">LINDDUN</a>, maintained by the DistriNet research unit at KU Leuven, covers Linking, Identifying, Non-repudiation, Detecting, Data disclosure, Unawareness and Non-compliance. A lock that logs every entry and exit is a privacy question as much as a security one.</li>
  <li><strong>PASTA</strong> — connects business objectives and technical requirements to application threats.</li>
  <li><strong>Misuse and abuse cases</strong> — actions out of order, repeated, concurrent or aimed at an unintended outcome.</li>
</ul>

<p>On devices, physical attacks are where STRIDE needs the most help from domain checklists. Glitching the bootloader's signature check is "tampering with P1" in STRIDE terms, but nothing in the six letters makes you think of a voltage glitch. Device-specific attack-pattern lists are what make that row appear.</p>

<h2>Running a STRIDE session that produces something usable</h2>

<ol>
  <li><strong>Frame it with the four questions</strong> OWASP uses: "What are we working on?", "What can go wrong?", "What are we going to do about it?", "Did we do a good enough job?"</li>
  <li><strong>Draw the DFD with the hardware in it.</strong> Enclosure boundary, debug port, every external bus to a separate chip, every radio, the update path from the signing key to the bootloader.</li>
  <li><strong>Sweep per element, using Figure 5</strong>, so the analysis is bounded and nobody has to decide whether a debug header "needs" elevation of privilege.</li>
  <li><strong>Give every threat an ID, a mitigation or an accepted-risk statement, and a test.</strong> The test is what turns the model into evidence.</li>
  <li><strong>Version it with the firmware.</strong> OWASP says a threat model "should be maintained, updated and refined alongside the system". The CRA's "updated as appropriate during a support period" says the same thing as an obligation.</li>
</ol>
`;
