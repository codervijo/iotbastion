import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "iso-21434-un-r155-ecu-firmware",
  title: "ISO 21434 and UN R155 from the ECU Side: What Lands on the Firmware Team",
  excerpt:
    "UN R155 binds the vehicle manufacturer; ISO/SAE 21434 is how the obligation flows down to the ECU supplier. What the regulation actually says, how 21434's TARA, cybersecurity goals and interface agreement reach your firmware, R156 in brief, and why the CRA stops at type-approved vehicles but not at the aftermarket dongle.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Compliance",
  faq: [
    {
      q: "Does UN R155 apply directly to an ECU supplier?",
      a: "No. R155 places its obligations on the vehicle manufacturer, which needs a Certificate of Compliance for its cybersecurity management system and a cybersecurity type approval for each vehicle type. But paragraph 7.2.2.5 requires the manufacturer to show how its CSMS manages dependencies on contracted suppliers, and paragraph 7.3.2 requires it to identify and manage supplier-related risks. That is the route by which the obligation reaches you, normally as contractual requirements framed in ISO/SAE 21434 terms.",
    },
    {
      q: "Is ISO/SAE 21434 mandatory?",
      a: "Not legally. R155 does not cite it. In practice it is the expected way to evidence an R155 CSMS: the German automotive association VDA describes it as a building block and reference implementation of a CSMS that simplifies the required certification. Most OEMs write 21434 work products into supplier contracts, so for a tier-1 or tier-2 it is a commercial requirement rather than a legal one.",
    },
    {
      q: "When did UN R155 become mandatory in the EU?",
      a: "Under Regulation (EU) 2019/2144, protection of vehicles against cyberattacks became a requirement for new vehicle types from 6 July 2022 and for registration of all new vehicles from 7 July 2024. R155 itself entered into force as a UN Regulation on 22 January 2021.",
    },
    {
      q: "Does the EU Cyber Resilience Act apply to automotive ECUs?",
      a: "Not to products covered by the vehicle type-approval framework. CRA Article 2(2)(c) excludes products with digital elements to which Regulation (EU) 2019/2144 applies, and that regulation covers M, N and O category vehicles and the systems, components and separate technical units designed for them. Connected products outside that framework — many aftermarket plug-in devices, chargers and accessories, and vehicle categories 2019/2144 does not cover — need their own scope analysis against the CRA.",
    },
    {
      q: "What is the difference between R155 and R156?",
      a: "R155 is about cybersecurity and the cybersecurity management system. R156 is about software updates and the software update management system (SUMS): it requires, among other things, that the authenticity and integrity of software updates are protected, and introduces the RXSWIN identifier for type-approval-relevant software. An ECU that is updatable in the field will be touched by both.",
    },
  ],
};

export const body = `
<p><strong>UN R155</strong> is the UNECE regulation that makes vehicle cybersecurity a condition of type approval: the vehicle manufacturer needs a certified cybersecurity management system (CSMS) and has to show, for each vehicle type, that cyber risks were assessed and mitigated. <strong>ISO/SAE 21434</strong> is the engineering standard that most of the industry uses to meet it, and it is the document that reaches the ECU supplier — through a cybersecurity interface agreement, through the OEM's threat analysis, and through cybersecurity requirements that end up in your firmware. R155 never names the supplier; 21434 is how the supplier gets named.</p>

<p>This post reads both from the supplier side: what the regulation actually says, which 21434 work products a firmware team owns, and where the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">EU Cyber Resilience Act</a> stops.</p>

<h2>UN R155 in one page</h2>

<p>The regulation's full title is <em>Uniform provisions concerning the approval of vehicles with regards to cybersecurity and cybersecurity management system</em>. The quotations below are from the <a href="https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:42021X0387">text published in the Official Journal of the EU</a> on 9 March 2021, which records its date of entry into force as 22 January 2021. The UNECE text is authoritative and has been amended since; check the current consolidated version before quoting paragraph numbers in a contract.</p>

<h3>Scope</h3>

<p>Paragraph 1.1 applies R155 to vehicles of categories M and N (passenger and goods vehicles), and to category O (trailers) if fitted with at least one electronic control unit. Paragraph 1.2 extends it to categories L6 and L7 only if they are equipped with automated driving functionality from level 3 onwards. Most two-wheelers are therefore outside R155.</p>

<h3>Two approvals, not one</h3>

<p>R155 works at two levels, and keeping them apart explains most of what OEMs ask suppliers for:</p>

<ul>
  <li><strong>The CSMS certificate (paragraphs 6 and 7.2)</strong> — the organisation's processes. Paragraph 2.3 defines a CSMS as "a systematic risk-based approach defining organisational processes, responsibilities and governance to treat risk associated with cyber threats to vehicles and protect them from cyberattacks". Paragraph 6.7 limits the Certificate of Compliance for the CSMS to a maximum of three years unless withdrawn.</li>
  <li><strong>The vehicle type approval (paragraph 7.3)</strong> — the specific vehicle type. The manufacturer must hold a valid CSMS certificate, identify and manage supplier-related risks (7.3.2), perform an exhaustive risk assessment considering the threats in Annex 5 Part A (7.3.3), implement proportionate mitigations including the relevant ones in Annex 5 Parts B and C (7.3.4), test before approval (7.3.6), and implement measures to detect and prevent attacks, support monitoring, and provide data forensic capability (7.3.7).</li>
</ul>

<p>Paragraph 7.2.2.2 lists the processes the CSMS must include: managing cybersecurity in the organisation; identifying risks to vehicle types (considering Annex 5 Part A); assessing, categorising and treating them; verifying they are managed; testing; keeping the risk assessment current; and monitoring for, detecting and responding to cyberattacks, threats and vulnerabilities. Paragraph 7.2.2.4 requires that monitoring to be continual and to include vehicles after first registration. Paragraph 7.4.1 requires the manufacturer to report the outcome of its monitoring to the approval authority at least once a year.</p>

<p>Paragraph 7.3.8 is the one firmware engineers should notice: cryptographic modules used for the purpose of the regulation "shall be in line with consensus standards", and if they are not, the manufacturer has to justify their use. Home-grown crypto on an ECU becomes the OEM's justification problem, which becomes your problem.</p>

<h3>Annex 5: the threat catalogue the OEM must consider</h3>

<p>Annex 5 has three parts: Part A lists threats, Part B mitigations for threats to vehicles, Part C mitigations for threats outside vehicles (back-end servers and the like). Several Part B rows read like a firmware review checklist:</p>

<table>
  <thead>
    <tr><th>Annex 5 threat (Part A ref)</th><th>Mitigation (Part B)</th><th>What it means on the ECU</th></tr>
  </thead>
  <tbody>
    <tr><td>12.1 / 12.2 Compromise of over-the-air or local/physical software update procedures, including fabricating the update program or firmware</td><td>M16 Secure software update procedures shall be employed</td><td>Signed images, verified before activation, on every update path including the workshop tool</td></tr>
    <tr><td>12.4 Compromise of the software provider's cryptographic keys to allow invalid update</td><td>M11 Security controls shall be implemented for storing cryptographic keys</td><td>Signing keys in an HSM; device keys in protected storage, not in plain flash</td></tr>
    <tr><td>18.3 Diagnostic access (e.g. dongles in the OBD port) used to facilitate an attack</td><td>M22 Security controls shall be applied to external interfaces</td><td>Authenticated diagnostic sessions; no unauthenticated write or reprogram services</td></tr>
    <tr><td>28.2 Remainders from development (debug ports, JTAG ports, development certificates, developer passwords) permitting access to ECUs or higher privileges</td><td>M23 Cybersecurity best practices for software and hardware development shall be followed</td><td>Production debug lock, development keys revoked, test-only services compiled out</td></tr>
    <tr><td>26.3 Using deprecated cryptographic algorithms</td><td>M23</td><td>Algorithm choice reviewed against current guidance, with crypto agility where the lifetime demands it</td></tr>
  </tbody>
</table>

<p>Threat 28.2 is the most concrete line in the regulation for an embedded team. The bench techniques in <a href="/posts/reading-jtag-output-locked-out/">reading a locked-out JTAG port</a> and <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching</a> are exactly what an Annex 5 threat assessment should assume an attacker with physical access will try.</p>

<h2>UN R156 in brief</h2>

<p><a href="https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:42021X0388">UN R156</a> is R155's sibling for software updates. It applies to vehicles of categories M, N, O, R, S and T that permit software updates, and it requires a software update management system (SUMS) at the manufacturer. The parts that reach ECU firmware:</p>

<ul>
  <li>Paragraph 7.2.1.1: "The authenticity and integrity of software updates shall be protected to reasonably prevent their compromise and reasonably prevent invalid updates."</li>
  <li>The <strong>RXSWIN</strong> (RX Software Identification Number), a manufacturer-defined identifier for the type-approval-relevant software of a system. Where used, each RXSWIN must be uniquely identifiable and readable in a standardised way via an electronic communication interface, at least the OBD port. Your ECU's software identification has to be readable and must change consistently when type-approval-relevant software changes.</li>
  <li>Processes to uniquely identify every initial and updated software version, including integrity validation data such as hashes, for each type-approved system.</li>
</ul>

<p>For a supplier, R156 mostly means your update path, version reporting and image integrity data need to fit the OEM's SUMS. The <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot chain</a> and the update path are one design, not two.</p>

<h2>Applicability dates in the EU</h2>

<p>The EU applies R155 through the General Safety Regulation, <a href="https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32019R2144">Regulation (EU) 2019/2144</a>. Its Annex II lists "protection of vehicle against cyberattacks" with date code B, which the annex defines as refusal of EU type approval from <strong>6 July 2022</strong> for new types and prohibition of registration from <strong>7 July 2024</strong> for vehicles that do not comply. R155 itself contains matching transitional relief for type approvals before 1 July 2024: paragraph 7.3.1 where a vehicle type could not be developed in compliance with the CSMS, and paragraph 7.3.4 where an Annex 5 mitigation was technically not feasible.</p>

<p>The practical consequence for suppliers: every new vehicle registered in the EU since July 2024 has an R155 approval behind it, so every ECU in it came with some form of cybersecurity evidence. If your customer has not asked yet, they will at the next platform.</p>

<h2>ISO/SAE 21434: structure</h2>

<p>ISO/SAE 21434:2021, <em>Road vehicles — Cybersecurity engineering</em>, is the first edition, published in August 2021 (<a href="https://www.iso.org/standard/70918.html">ISO catalogue</a>). It was prepared jointly by ISO/TC 22/SC 32 and SAE, and it supersedes SAE J3061. Its scope covers the concept, product development, production, operation, maintenance and decommissioning of road vehicle electrical and electronic systems, their components and interfaces. It does not prescribe specific technology or solutions.</p>

<p>The normative content is clauses 5 to 15, as described in the standard's own introduction (visible in the <a href="https://cdn.standards.iteh.ai/samples/70918/9c85ee86ba1945fe845ac38711773665/ISO-SAE-21434-2021.pdf">publicly available preview</a>):</p>

<table>
  <thead>
    <tr><th>Clause</th><th>Topic</th><th>Typical ECU-supplier involvement</th></tr>
  </thead>
  <tbody>
    <tr><td>5</td><td>Organizational cybersecurity management</td><td>Your company's policy, competence, quality and tool management</td></tr>
    <tr><td>6</td><td>Project dependent cybersecurity management</td><td>Cybersecurity plan and cybersecurity case for your ECU project</td></tr>
    <tr><td>7</td><td>Distributed cybersecurity activities</td><td>The interface agreement with your customer and your own suppliers</td></tr>
    <tr><td>8</td><td>Continual cybersecurity activities</td><td>Monitoring, event triage, vulnerability analysis and management until end of support</td></tr>
    <tr><td>9</td><td>Concept</td><td>Usually OEM-led: item definition, TARA, cybersecurity goals and concept</td></tr>
    <tr><td>10</td><td>Product development</td><td><strong>Mostly yours:</strong> cybersecurity specifications, implementation, verification</td></tr>
    <tr><td>11</td><td>Cybersecurity validation</td><td>Vehicle-level, OEM-led; you support it</td></tr>
    <tr><td>12</td><td>Production</td><td>Production control plan: key injection, debug lock, end-of-line steps</td></tr>
    <tr><td>13</td><td>Operations and maintenance</td><td>Incident response and updates</td></tr>
    <tr><td>14</td><td>End of cybersecurity support and decommissioning</td><td>What happens when you stop patching</td></tr>
    <tr><td>15</td><td>Threat analysis and risk assessment methods</td><td>The TARA building blocks</td></tr>
  </tbody>
</table>

<p>Provisions and work products carry identifiers: RQ for a requirement, RC for a recommendation, PM for a permission, WP for a work product, followed by the clause number and a sequence number. [RQ-05-14] is the fourteenth provision in clause 5, a requirement. Supplier contracts reference these IDs, so learn to read them.</p>

<h3>TARA, cybersecurity goals and the concept</h3>

<p>The threat analysis and risk assessment is the engine of the standard. Clause 15 provides modular methods, and the work products it produces — listed in the VDA recommendation below — include damage scenarios (WP-15-01), assets with cybersecurity properties (WP-15-02), threat scenarios (WP-15-03), attack paths (WP-15-05) and attack feasibility ratings (WP-15-06). The standard defines a cybersecurity property's attributes as confidentiality, integrity and/or availability.</p>

<p>From the TARA, clause 9 produces <strong>cybersecurity goals</strong> for the item, <strong>cybersecurity claims</strong> (which, per the standard's definition note, can include a justification for retaining or sharing a risk), and a <strong>cybersecurity concept</strong> that turns the goals into requirements allocated to components. That allocation is the moment your ECU acquires cybersecurity requirements.</p>

<p>A single illustrative TARA thread for a body-domain ECU, to show the shape (not a rating anyone should copy):</p>

<pre><code>asset:            door-lock actuation command (integrity)
damage scenario:  vehicle unlocked without owner's authorisation
threat scenario:  spoofed unlock frame injected on body CAN
attack path:      OBD port -&gt; gateway diag routing -&gt; body CAN -&gt; ECU
feasibility:      rated per clause 15 method (OEM's rating scheme)
treatment:        reduce
cybersecurity goal (OEM):
  unlock commands shall be accepted only from authenticated sources
allocated to ECU (your requirement):
  verify MAC + freshness on unlock frames; reject and log on failure
  restrict diagnostic services that can actuate locks to
  authenticated sessions
</code></pre>

<p>The <a href="/posts/can-bus-security-weak-points/">CAN bus weak points</a> post covers why that last block is harder than it reads: frame authentication costs cycles and payload, and freshness state has to survive resets.</p>

<h3>CAL: assurance, not controls</h3>

<p>The standard defines a <strong>cybersecurity assurance level (CAL)</strong>. As it is commonly applied in supply contracts, a CAL scales the rigour of the cybersecurity activities for an item or component — depth of verification, independence of review — rather than selecting which security controls to implement. If your customer specifies a CAL for your ECU, read the contract's definition alongside the standard's: expect it to change how much evidence you produce and how independent your testing must be, not the feature list.</p>

<h3>Out-of-context development</h3>

<p>21434 defines a component developed "out-of-context" as one not developed in the context of a specific item, with the example of a processing unit with assumed cybersecurity requirements to be integrated in different items. That is how most tier-2 parts (MCUs, HSM firmware, communication stacks, bootloaders) and many platform ECUs are built: you assume the requirements, document the assumptions, and the integrator checks them against their own TARA. Write the assumptions down explicitly — an unstated assumption is a finding at the integrator's side.</p>

<h2>The supplier interface: the CIA and the RASI matrix</h2>

<p>Clause 7 requires customer and supplier to agree who does which cybersecurity activities. The resulting work product is the <strong>cybersecurity interface agreement</strong> (WP-07-01, commonly called the CIA or CSIA). The German automotive association's <a href="https://www.vda.de/dam/jcr:12e04f89-c704-424e-8384-74b6ceb72829/VDA_5783_Positionspapier_ISO_SAE_21434_EN%20">VDA recommendation for a Cyber Security Interface Agreement</a> proposes a RASI matrix per work product — <strong>R</strong>esponsible, <strong>A</strong>pproves, <strong>S</strong>upports, <strong>I</strong>nformed — and it is a good template to negotiate from. The pattern it describes:</p>

<ul>
  <li>The TARA (WP-09-02), cybersecurity goals (WP-09-03) and claims (WP-09-04) are under the OEM's responsibility; the tier-1 verifies them for the delivered component against its own out-of-context, generic TARA.</li>
  <li>The cybersecurity concept (WP-09-06) is the OEM's, broken down to component requirements.</li>
  <li>The product development work products in clause 10 are the supplier's, delivered to the customer: cybersecurity specifications (WP-10-01), requirements for post-development (WP-10-02), coding guidelines and languages (WP-10-03), weaknesses found during development (WP-10-05), and integration and verification specifications and reports (WP-10-06, WP-10-07). The VDA document's examples of what the reports cover include requirements tests, fuzz testing of vehicle interfaces, penetration tests, vulnerability reports and hardware/software bills of materials.</li>
  <li>Clause 8 continual activities (event triage, vulnerability analysis, evidence of managed vulnerabilities) are shared, which is where most contracts are vaguest and most incidents get stuck.</li>
</ul>

<p>The same VDA paper notes that ISO/SAE 21434 defines requirements relevant to UNECE R155 and serves as a building block, in the sense of a reference implementation, of a CSMS; it also notes that ISO PAS 5112 defines a corresponding certification scheme.</p>

<h2>What actually lands on the ECU firmware team</h2>

<p>Strip away the process vocabulary and the firmware deliverables are recognisable:</p>

<ol>
  <li><strong>Secure boot with authenticity, not just integrity.</strong> The OEM's goals against Annex 5 threats 12.x and 28.2 almost always decompose into a verified boot chain anchored in hardware.</li>
  <li><strong>A signed, verified update path</strong> that satisfies R156 7.2.1.1 for both OTA and workshop flashing, with anti-rollback and reportable software identification for RXSWIN.</li>
  <li><strong>Authenticated diagnostics.</strong> Security access or authenticated sessions on every diagnostic service that writes memory, changes configuration or actuates hardware.</li>
  <li><strong>On-board communication protection</strong> where the concept allocates it: message authentication and freshness on the relevant CAN, CAN FD or Ethernet traffic.</li>
  <li><strong>Debug and test lifecycle.</strong> JTAG/SWD locked in production, development keys and certificates gone, test services compiled out or gated — Annex 5 threat 28.2 names all of these.</li>
  <li><strong>Key management</strong> in the HSM or secure element, with production key injection covered by the clause 12 production control plan.</li>
  <li><strong>Security event logging</strong> that supports the OEM's R155 7.3.7 obligations to detect attacks, support monitoring and provide forensic data.</li>
  <li><strong>Evidence.</strong> Verification reports, fuzzing and penetration test results, a weakness list, and an SBOM — the <a href="/posts/sbom-for-embedded-firmware/">firmware SBOM</a> serves clause 8 vulnerability analysis directly.</li>
</ol>

<blockquote class="fill-me"><strong>‹FILL›</strong> — From your own ECU work: the clause of a real cybersecurity interface agreement that caused the most argument (who owns vulnerability monitoring after SOP, who pays for the penetration test, which TARA assumptions the supplier was asked to accept), and how it was resolved.</blockquote>

<h3>A failure case worth planning for</h3>

<p>An illustrative scenario (constructed, not a reported incident): an ECU platform was developed out-of-context with a generic TARA that assumed the gateway blocks diagnostic traffic from the OBD port. The OEM's vehicle TARA for the new platform routes certain diagnostic services through the gateway to support remote diagnostics. The supplier's assumption is now false, the ECU's unauthenticated read-memory service is reachable, and the attack path in Annex 5 threat 18.3 is open. Nothing in the firmware changed — the context did. The defence is procedural and boring: every out-of-context assumption is listed in the CIA, and every OEM TARA revision is checked against that list before SOP.</p>

<h2>Why the CRA stops at type-approved vehicles — and where it does not</h2>

<p>The <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Cyber Resilience Act</a>, Article 2(2)(c), states that it "does not apply to products with digital elements to which the following Union legal acts apply", listing Regulation (EU) 2019/2144 alongside the two medical device regulations. Recital 27 gives the reason: 2019/2144 already introduces cybersecurity requirements, including a certified CSMS and software updates, in compliance with UN Regulation No 155, so products it covers "should not therefore be subject to the essential cybersecurity requirements and conformity assessment procedures" of the CRA.</p>

<p>Regulation 2019/2144, in turn, applies to vehicles of categories M, N and O and "to systems, components and separate technical units designed and constructed for such vehicles". So an ECU fitted to a type-approved car is outside the CRA, and inside R155 via the OEM.</p>

<p>The exclusion follows the legal act, not the word "automotive". On the text, cases that deserve a separate scope analysis include:</p>

<ul>
  <li><strong>Aftermarket connected devices</strong> — plug-in OBD dongles, telematics boxes and similar accessories sold to consumers or fleets. Whether such a device falls under 2019/2144 depends on whether it is a system, component or separate technical unit within that type-approval framework; if it is not, it is a product with digital elements and the CRA's default rules apply. Get a regulatory opinion for your specific product rather than assuming either answer.</li>
  <li><strong>Vehicle categories outside 2019/2144</strong> — it covers M, N and O. Products for other vehicle categories are not excluded by Article 2(2)(c) as written, though Article 2(5) allows the Commission to limit the CRA where sectoral rules give equivalent protection.</li>
  <li><strong>Spare parts</strong> — Article 2(6) separately excludes spare parts made available to replace identical components and manufactured to the same specifications.</li>
  <li><strong>Charging equipment, backend software and companion apps</strong> — these are not vehicles or vehicle components, and are assessed on their own terms.</li>
</ul>

<p>For an engineering organisation supplying both automotive and non-automotive customers, the convergence is the useful part: the secure boot, update, key management, debug lockdown, vulnerability handling and SBOM work that 21434 and R155 demand is the same work the CRA's Annex I demands. Building it once, to the stricter of the two evidence standards, is cheaper than maintaining two. The <a href="/cra-checklist/">CRA checklist</a> covers the CRA side, and the industrial counterpart of this post is <a href="/posts/iec-62443-4-1-4-2-device-firmware/">IEC 62443-4-1 and 4-2 for device firmware teams</a>.</p>
`;
