import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "iec-62443-4-1-4-2-device-firmware",
  title: "IEC 62443-4-1 and 4-2 for Device Firmware Teams: The Process, the Component Requirements, and the CRA Link",
  excerpt:
    "IEC 62443-4-1 audits how you build firmware; IEC 62443-4-2 lists what the device must technically do, graded by security level. A firmware engineer's map of both parts, the embedded-device requirements that land on your code, ISASecure certification, and how CENELEC is adapting them for the CRA.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Compliance",
  faq: [
    {
      q: "Do I need IEC 62443-4-1 if I only want a 62443-4-2 certificate for one device?",
      a: "In practice, yes. A 4-2 claim is a claim about the product's security capabilities, and assessors evaluate it against a product developed under a 4-1 conformant lifecycle. ISASecure's CSA scheme, for example, requires a security development lifecycle process assessment alongside the 4-2 functional assessment and vulnerability testing. The CENELEC working group adapting the standards for the CRA describes the application of EN IEC 62443-4-1 as mandatory under EN IEC 62443-4-2.",
    },
    {
      q: "What security level should our embedded device target?",
      a: "There is no single right answer, because security levels are set by the asset owner's risk assessment for a zone (the target level, SL-T), not by the supplier. Your device advertises a capability level (SL-C) per foundational requirement. Pick the capability level your customers' zones actually demand, and be explicit about which requirement enhancements you meet; claiming SL 3 across all seven foundational requirements on a small MCU is usually where projects stall.",
    },
    {
      q: "Is IEC 62443-4-2 a harmonised standard under the Cyber Resilience Act?",
      a: "Not as published. CENELEC's CLC/TC 65X WG 3 is producing amendments (EN IEC 62443-4-2:2019/A11 and EN IEC 62443-4-1:2018/A11) and six vertical 'profile' standards built on them, intended for citation in the Official Journal under the CRA standardisation request. Presumption of conformity only exists once a reference is published in the Official Journal, so check the OJ before relying on it.",
    },
    {
      q: "Is ISASecure certification the same as IEC 62443 certification?",
      a: "ISASecure is one certification programme built on the ISA/IEC 62443 standards: CSA certifies components against 62443-4-2 and SDLA certifies a development process against 62443-4-1. Other accredited bodies also issue certificates against the IEC texts. Ask your customer which certificate their procurement process recognises before choosing.",
    },
    {
      q: "Does a microcontroller-based sensor count as an 'embedded device' under 62443-4-2?",
      a: "Usually. The ISA Global Cybersecurity Alliance describes an embedded device as a special-purpose device designed to directly monitor or control an industrial process, which covers PLCs, RTUs, field sensors and actuators. If the product instead moves or restricts data without touching the process, it is a network device; if it is a general-purpose OS platform hosting third-party software, it is a host device.",
    },
  ],
};

export const body = `
<p><strong>IEC 62443-4-1</strong> is the process standard: it specifies the secure product development lifecycle a supplier of industrial automation and control system (IACS) products has to run, as eight practices with numbered requirements. <strong>IEC 62443-4-2</strong> is the product standard: it lists the technical security capabilities a component must have, organised under seven foundational requirements and graded by security level 1 to 4, with extra requirements specific to embedded devices, host devices, network devices and software applications. A firmware team usually needs both, because a 4-2 capability claim is evaluated against a product built under a 4-1 lifecycle.</p>

<p>That is the summary. The rest of this post is the part that summaries skip: which requirements actually change firmware, what an assessor will ask to see, and how the two parts are being reworked into harmonised standards for the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">EU Cyber Resilience Act</a>.</p>

<h2>Where 4-1 and 4-2 sit in the 62443 series</h2>

<p>The ISA/IEC 62443 series is organised in four groups. The <a href="https://www.isa.org/standards-and-publications/isa-standards/isa-iec-62443-series-of-standards">ISA's series listing</a> gives the current parts; the two that matter to a device maker are in the fourth group, and the rest describe the world your device is installed into.</p>

<table>
  <thead>
    <tr><th>Group</th><th>Parts (examples)</th><th>Audience</th><th>Why a firmware team cares</th></tr>
  </thead>
  <tbody>
    <tr><td>1 — General</td><td>1-1 Terminology, concepts and models</td><td>Everyone</td><td>Defines the vocabulary assessors use</td></tr>
    <tr><td>2 — Policies and procedures</td><td>2-1 Security program requirements for asset owners; 2-4 for service providers</td><td>Asset owners, integrators</td><td>Your customer's patching and account policies assume your device supports them</td></tr>
    <tr><td>3 — System</td><td>3-2 Security risk assessment for system design; 3-3 System security requirements and security levels</td><td>Integrators, system suppliers</td><td>3-2 is where the customer derives the target security level your device has to meet</td></tr>
    <tr><td>4 — Component</td><td><strong>4-1</strong> Secure product development lifecycle requirements; <strong>4-2</strong> Technical security requirements for IACS components</td><td>Product suppliers</td><td>This is your work</td></tr>
  </tbody>
</table>

<p>The <a href="https://isasecure.org/hubfs/2023%20ISA%20Website%20Redesigns/ISAGCA/PDFs/ISAGCA%20Quick%20Start%20Guide%20FINAL.pdf">ISA Global Cybersecurity Alliance quick start guide</a> describes 4-2 as covering components that "include embedded devices, host devices, network devices and software applications", with the principal audience being suppliers of component products used in control systems. Part 3-3 contains the equivalent requirements at system level. A device maker shipping a complete control system may be asked for 3-3 as well; a device maker shipping a PLC, an I/O module, a drive or a gateway is a 4-2 supplier.</p>

<h2>IEC 62443-4-1: the eight practices, read as a firmware engineer</h2>

<p>4-1 does not tell you to use a particular crypto library or boot scheme. It tells you that you must have a defined, followed and evidenced process for deciding those things, finding your own mistakes, and fixing them in the field. The <a href="https://www.isa.org/getmedia/99afef02-46b1-4d75-9b46-4c4531fd1c34/isa-62443-4-1-toc.pdf">published table of contents of ANSI/ISA-62443-4-1-2018</a> lists eight practices, each with numbered requirements:</p>

<table>
  <thead>
    <tr><th>Practice</th><th>Requirements</th><th>What it looks like on a firmware team</th></tr>
  </thead>
  <tbody>
    <tr><td>1 — Security management (SM)</td><td>SM-1 to SM-13</td><td>A written development process, named owners, security expertise, file integrity, development environment security (SM-7), <strong>controls for private keys (SM-8)</strong>, requirements for third-party and externally provided components (SM-9, SM-10)</td></tr>
    <tr><td>2 — Specification of security requirements (SR)</td><td>SR-1 to SR-5</td><td>A product security context (SR-1) and a <strong>threat model (SR-2)</strong> before you write requirements; requirements reviewed (SR-5)</td></tr>
    <tr><td>3 — Secure by design (SD)</td><td>SD-1 to SD-4</td><td>Secure design principles, defense in depth (SD-2), design reviews</td></tr>
    <tr><td>4 — Secure implementation (SI)</td><td>SI-1, SI-2</td><td>Security implementation review and <strong>secure coding standards (SI-2)</strong> — for C firmware, a coding standard plus static analysis that is actually enforced in CI</td></tr>
    <tr><td>5 — Security verification and validation testing (SVV)</td><td>SVV-1 to SVV-5</td><td>Requirements testing, threat mitigation testing, vulnerability testing, penetration testing, and <strong>independence of testers (SVV-5)</strong></td></tr>
    <tr><td>6 — Management of security-related issues (DM)</td><td>DM-1 to DM-6</td><td>Receiving, reviewing, assessing, addressing and <strong>disclosing</strong> security issues — your PSIRT intake</td></tr>
    <tr><td>7 — Security update management (SUM)</td><td>SUM-1 to SUM-5</td><td>Qualifying updates, documenting them, documenting dependent component and OS updates (SUM-3), delivering them, and <strong>timely delivery of security patches (SUM-5)</strong></td></tr>
    <tr><td>8 — Security guidelines (SG)</td><td>SG-1 to SG-7</td><td>The user-facing documentation: defense in depth expected of the environment, hardening guidelines, secure disposal, secure operation, account management</td></tr>
  </tbody>
</table>

<p>Three of those requirements generate most of the friction on embedded teams:</p>

<ul>
  <li><strong>SM-8, controls for private keys.</strong> If your firmware signing key lives on a build server that every developer can log into, this is where the assessment stops. The expectation is that signing keys are protected and their use controlled — which in practice means an HSM or a signing service, and a documented list of who can trigger a production signature.</li>
  <li><strong>SM-9 and SM-10, externally provided components.</strong> Your RTOS, TCP/IP stack, TLS library, vendor HAL and bootloader are all externally provided components. You are expected to know their security posture and track their vulnerabilities. This is the 4-1 face of the <a href="/posts/sbom-for-embedded-firmware/">firmware SBOM problem</a>, and stacks like the one behind <a href="/posts/teardown-ripple20-treck/">Ripple20</a> are the reason it exists.</li>
  <li><strong>SVV-5, independence of testers.</strong> 4-1 includes a table of the required level of independence of testers from developers. A two-person firmware team testing its own code will need to plan how that independence is achieved, often with an external penetration test.</li>
</ul>

<h3>Maturity levels: 4-1 is graded, too</h3>

<p>4-2 grades products by security level; 4-1 grades processes by maturity. The ISA quick start guide explains that the 62443 maturity model is based on CMMI, with CMMI levels 4 and 5 combined into a single level 4:</p>

<ul>
  <li><strong>Level 1, Initial</strong> — development is typically ad hoc and often undocumented.</li>
  <li><strong>Level 2, Managed</strong> — development is managed using written policies; some processes may not yet be in practice.</li>
  <li><strong>Level 3, Defined (Practiced)</strong> — all processes are repeatable across the organisation and in practice with documented evidence.</li>
  <li><strong>Level 4, Improving</strong> — process metrics are used to control effectiveness and performance, with continuous improvement.</li>
</ul>

<p>The jump that hurts is from 2 to 3. Most firmware teams have written policies; far fewer can produce documented evidence that every release followed them. Evidence is the deliverable: threat model revisions linked to releases, static analysis reports per build, test reports, and the record of each security issue from intake to disclosure.</p>

<h2>IEC 62443-4-2: component requirements, security levels and component types</h2>

<p>4-2 is a catalogue of technical capabilities. Every requirement belongs to one of seven foundational requirements (FRs), which the ISA quick start guide lists as:</p>

<ol>
  <li><strong>FR 1</strong> — Identification and authentication control (IAC)</li>
  <li><strong>FR 2</strong> — Use control (UC)</li>
  <li><strong>FR 3</strong> — System integrity (SI)</li>
  <li><strong>FR 4</strong> — Data confidentiality (DC)</li>
  <li><strong>FR 5</strong> — Restricted data flow (RDF)</li>
  <li><strong>FR 6</strong> — Timely response to events (TRE)</li>
  <li><strong>FR 7</strong> — Resource availability (RA)</li>
</ol>

<h3>How the requirement IDs work</h3>

<p>Requirements are numbered by FR. A <strong>CR</strong> (component requirement) applies to all component types. Where a component type needs something specific, the standard adds a type-prefixed requirement: <strong>EDR</strong> for embedded devices, <strong>HDR</strong> for host devices, <strong>NDR</strong> for network devices and <strong>SAR</strong> for software applications. Each requirement can carry <strong>requirement enhancements</strong>, written RE(1), RE(2) and so on, which are what higher security levels add.</p>

<p>The <a href="https://cip-documents.readthedocs.io/en/latest/iec-62443-assessment/iec-62443-4-2/iec-62443-4-2-fr-3.html">Civil Infrastructure Platform's published 62443-4-2 FR 3 assessment</a> is a useful public view of how the IDs read in practice for an embedded Linux reference platform. The FR 3 (system integrity) requirements it tracks include:</p>

<ul>
  <li><strong>CR 3.1</strong> Communication integrity, with RE(1) communication authentication</li>
  <li><strong>CR 3.4</strong> Software and information integrity, with RE(1) authenticity of software and information</li>
  <li><strong>CR 3.5</strong> Input validation</li>
  <li><strong>EDR 3.10</strong> Support for updates, with RE(1) update authenticity and integrity</li>
  <li><strong>EDR 3.11</strong> Physical tamper resistance and detection</li>
  <li><strong>EDR 3.12</strong> Provisioning product supplier roots of trust, and <strong>EDR 3.13</strong> provisioning asset owner roots of trust</li>
  <li><strong>EDR 3.14</strong> Integrity of the boot process, with RE(1) authenticity of the boot process</li>
</ul>

<p>That FR 3 list is, almost line for line, the embedded security architecture this site keeps returning to. EDR 3.14 is <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot</a>, and its RE(1) is the difference between a hash check and a signature verified against a key anchored in hardware; MITRE's EMB3D maps its <a href="https://emb3d.mitre.org/mitigations/MID-002.html">hardware-backed bootloader authentication mitigation</a> to exactly this requirement. EDR 3.12 and 3.13 are your key provisioning story at manufacture and at the customer site. EDR 3.10 RE(1) is a signed update path. CR 3.1 is authenticated communications on whatever bus or network the device speaks.</p>

<p>The other FRs reach firmware too. FR 1 asks how users, processes and devices authenticate to the component — the end of the shared default password. FR 2 covers authorisation, auditable events and timestamps, and includes a requirement on the device's diagnostic and test interfaces, which on an embedded part means your <a href="/posts/reading-jtag-output-locked-out/">JTAG and SWD lock-down policy</a> needs to be a documented design decision rather than an accident of the production programming script. FR 7 covers availability, including denial-of-service protection, which for a fieldbus device means behaving deterministically when flooded.</p>

<h3>Security levels: capability, target and achieved</h3>

<p>Part 3-3 defines security levels in terms of the threat actor, and the ISA quick start guide reproduces the table:</p>

<table>
  <thead>
    <tr><th>SL</th><th>Protection against</th><th>Means</th><th>Resources</th><th>Skills</th><th>Motivation</th></tr>
  </thead>
  <tbody>
    <tr><td>1</td><td>Casual or coincidental violation</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>
    <tr><td>2</td><td>Intentional violation</td><td>Simple</td><td>Low</td><td>Generic</td><td>Low</td></tr>
    <tr><td>3</td><td>Intentional violation</td><td>Sophisticated</td><td>Moderate</td><td>IACS-specific</td><td>Moderate</td></tr>
    <tr><td>4</td><td>Intentional violation</td><td>Sophisticated</td><td>Extended</td><td>IACS-specific</td><td>High</td></tr>
  </tbody>
</table>

<p>The same guide distinguishes three uses of the term, and confusing them is the commonest mistake in supplier datasheets:</p>

<ul>
  <li><strong>SL-C (capability)</strong> — what your component can provide when properly integrated and configured. This is what a 4-2 certificate states, and it is stated per FR, not as one number.</li>
  <li><strong>SL-T (target)</strong> — the level the asset owner needs for a zone, derived from their 3-2 risk assessment. You do not choose it.</li>
  <li><strong>SL-A (achieved)</strong> — the level the installed system actually reaches once commissioned.</li>
</ul>

<p>A useful consequence: a device can be SL-C 3 for system integrity and SL-C 1 for data confidentiality, and that can be the correct engineering answer for a sensor whose readings are not secret but whose firmware must not be replaced. Writing the capability vector down per FR, with the reasoning, is more defensible than a single headline level.</p>

<h3>Choosing the component type</h3>

<p>ISASecure's <a href="https://www.isasecure.org/certification/iec-62443-csa-certification">CSA programme page</a> gives working definitions of the four types:</p>

<ul>
  <li><strong>Embedded device</strong> — a special-purpose device that directly monitors, controls or actuates a process (PLC, RTU, I/O module, drive, smart sensor).</li>
  <li><strong>Host device</strong> — a general-purpose device running an operating system that can host software from one or more suppliers.</li>
  <li><strong>Network device</strong> — a device that moves or restricts data flow without directly interacting with the process (switch, router, firewall, protocol gateway).</li>
  <li><strong>Software application</strong> — programs used to interface with the process or control system, such as configuration software or historians.</li>
</ul>

<p>Products blur the lines. An industrial edge gateway running Linux with containerised customer apps has host-device characteristics; a protocol converter with no user software is a network device; a controller with a web UI is an embedded device that also ships a software application interface. The component type decides which EDR/HDR/NDR/SAR requirements apply, so settle it early and write down why.</p>

<h2>A worked mapping: one embedded device, three requirements</h2>

<p>The most useful artefact a firmware team can build is a traceability table that maps each applicable requirement to the design decision, the code, and the evidence. A sketch of three rows for a hypothetical Cortex-M based I/O module targeting SL-C 2 on FR 3:</p>

<pre><code>requirement: EDR 3.14 Integrity of the boot process
  design:    immutable ROM bootloader verifies first-stage image
  enh. RE(1): signature over image, public key hash in OTP
  code:      boot/verify.c, boot/keys/otp_layout.h
  evidence:  test report TR-boot-002 (tampered image rejected,
             unsigned image rejected, rollback image rejected)
  gap:       none

requirement: EDR 3.10 Support for updates / RE(1) authenticity
  design:    A/B slots, signed manifest, monotonic version counter
  code:      update/manifest.c, update/swap.c
  evidence:  TR-update-004 (power-cut during swap recovers to A)
  gap:       anti-rollback counter not yet fuse-backed -&gt; tracked

requirement: CR 2.x diagnostic/test interfaces (FR 2)
  design:    SWD disabled by lifecycle state in production
  code:      prod/provision.py sets lifecycle; no runtime re-enable
  evidence:  production line log + sample-unit probe test
  gap:       RMA unlock procedure undocumented -&gt; FAIL until written
</code></pre>

<p>The third row is the failure case worth noticing. The technical control exists, but the requirement is not met until the exception path — how a returned unit is unlocked for failure analysis, and who is allowed to do it — is designed and written down. Assessors probe exactly these exception paths, and they are almost always where the gap is.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — A concrete account from your own bench of mapping a real device to 62443-4-2: which EDR requirement was hardest on the MCU you used (boot authenticity, tamper detection, key provisioning), what it cost in flash, cycles or BOM, and what you told the assessor where you fell short.</blockquote>

<h2>Certification paths: ISASecure and the alternatives</h2>

<p>The standards themselves do not certify anything. Certification comes from schemes built on them. The best-known for components is ISASecure, whose CSA (Component Security Assurance) programme certifies components against 62443-4-2. Per <a href="https://www.isasecure.org/certification/iec-62443-csa-certification">ISASecure's description</a>, a CSA certification has four elements:</p>

<ul>
  <li><strong>SDLPA-C</strong> — a security development lifecycle process assessment for the component's development (the 4-1 side);</li>
  <li><strong>SDA-C</strong> — security development artifacts for the specific component;</li>
  <li><strong>FSA-C</strong> — a functional security assessment of the 4-2 capabilities;</li>
  <li><strong>VIT-C</strong> — vulnerability identification testing.</li>
</ul>

<p>A component certified at CSA level <em>n</em> is certified to meet the requirements for capability security level <em>n</em> as defined in 62443-4-2, across four levels. Separately, ISASecure's SDLA programme certifies a supplier's development process against 4-1; a supplier can hold SDLA first and then certify individual products under CSA, or apply for both in parallel.</p>

<p>Other accredited certification bodies and test labs also certify against the IEC texts. Which certificate is worth having depends on who is buying: some asset owners and integrators name ISASecure in procurement specifications, others accept any accredited 62443 certificate. Ask before you spend the budget.</p>

<p>Practical sequencing for a firmware organisation that has never been assessed:</p>

<ol>
  <li>Gap-assess your process against 4-1 first. It applies to every product you ship and outlasts any single certificate.</li>
  <li>Pick one product, fix its component type and target SL-C vector per FR, and build the requirement-to-evidence table.</li>
  <li>Close the gaps that need silicon features (boot authenticity, key storage, debug lifecycle) in the next hardware spin — they are the ones you cannot patch in.</li>
  <li>Only then engage a certification body.</li>
</ol>

<h2>62443 and the Cyber Resilience Act</h2>

<p>The CRA presumes conformity with its essential requirements for products that follow harmonised standards whose references are published in the Official Journal (<a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847, Article 27</a>). That matters more than usual for important products in Class I, where Article 32(2) allows the internal-control (self-assessment) route only if harmonised standards, common specifications or a suitable certification scheme have been fully applied; otherwise third-party assessment is required.</p>

<p>The Commission's standardisation request to CEN, CENELEC and ETSI, M/606, splits the work into horizontal standards for all products and vertical standards for the Annex III and IV categories. According to <a href="https://www.cencenelec.eu/media/CEN-CENELEC/Events/Webinars/2025/2025-09-08_webinar_unlocking_cra_iec62443-series-for-cra.pdf">CENELEC's September 2025 webinar on the EN IEC 62443 route to the CRA</a>, presented by the lead rapporteur of CLC/TC 65X WG 3:</p>

<ul>
  <li>The working group's approach is to re-use EN IEC 62443-4-2, 3-3 and 4-1, adapting them through European "common modifications" so that they also address the CRA's essential requirements, modifying only where necessary.</li>
  <li>The planned deliverables are <strong>EN IEC 62443-4-2:2019/A11</strong> and <strong>EN IEC 62443-4-1:2018/A11</strong>, plus six vertical "profile" standards (a prEN 50XXX series) derived from the amended 4-2 using IEC TS 62443-1-5, the scheme for security profiles.</li>
  <li>The verticals target CRA Annex III products: VPN products, network management systems, SIEM systems, physical and virtual network interfaces, routers, modems and switches, and firewalls and intrusion detection or prevention systems, including those intended for industrial use.</li>
  <li>The 4-2 amendment is to add applicability criteria for every CR and RE, add new requirement enhancements to cover CRA gaps, incorporate the IEC TS 62443-6-2 evaluation approach, detail the expected evaluation artefacts, and specify security-level-based acceptance criteria. The 4-1 amendment is to align risk management with the horizontal work and add requirements on documenting intended use and security context.</li>
  <li>The webinar's mapping puts 4-2 against Annex I Part I (2) (the product requirements) and 4-1 against Annex I Part I (1) and Part II (vulnerability handling).</li>
</ul>

<p>Two cautions. First, these documents were drafts at the time of that webinar, and a standard only gives presumption of conformity once its reference is published in the Official Journal; check the OJ listing for the CRA rather than relying on a vendor's claim that "62443 is harmonised". Second, the verticals named above are specific product categories. A generic industrial sensor or actuator in the CRA's default category is not one of them, though the horizontal standards and the amended 4-1 will still apply to how it is built.</p>

<p>What this means for planning is straightforward: 62443-4-1 work is not wasted under any plausible outcome, because secure development lifecycle and vulnerability handling are exactly what CRA Annex I Part II and Article 14 demand. If your devices are network-facing industrial products, building your evidence to the 4-2 structure now leaves you closest to whatever is cited. The <a href="/cra-checklist/">CRA checklist</a> covers the obligations that apply regardless of which standard you pick, and the comparison of <a href="/posts/en-303-645-vs-en-18031-vs-cra/">EN 303 645, EN 18031 and the CRA</a> shows where the consumer-side standards stop. If your industrial device also has a radio, <a href="/posts/en-18031-red-cybersecurity-firmware/">EN 18031 under the Radio Equipment Directive</a> already applies to it.</p>

<h2>Where 62443 projects go wrong on embedded hardware</h2>

<ul>
  <li><strong>Treating 4-2 as a feature list for the next sprint.</strong> The requirements that matter most — boot authenticity, roots of trust, tamper response, debug lifecycle — depend on silicon. If the MCU has no secure key storage or immutable boot ROM, no amount of firmware closes EDR 3.14 RE(1). Map the requirements before the part is selected.</li>
  <li><strong>One security level for everything.</strong> Capability is stated per FR. Over-claiming in FR 4 or FR 7 to match a headline number creates findings you did not need.</li>
  <li><strong>No exception paths.</strong> Factory test modes, RMA unlocks, field-service accounts and recovery bootloaders are where assessors look first and where 4-2 requirements quietly fail.</li>
  <li><strong>Process without evidence.</strong> A 4-1 process document is maturity level 2 at best. Level 3 needs the records — per release, per issue — that show it was followed.</li>
  <li><strong>Forgetting the update practice.</strong> SUM-5 expects timely delivery of security patches, which presumes a working, signed, field-deployable update path and a support period you have committed to. The CRA's support-period obligations make this non-optional for products sold in the EU.</li>
</ul>
`;
