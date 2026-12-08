import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "en-18031-red-cybersecurity-firmware",
  title: "EN 18031 Explained for Firmware Engineers: RED Cybersecurity in Practice",
  excerpt:
    "EN 18031-1, -2 and -3 are the harmonised standards for the RED cybersecurity requirements that have applied since 1 August 2025. What each part covers, the mechanisms and decision trees, the restrictions in the OJEU citation, and what it changes on the bench.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Compliance",
  faq: [
    {
      q: "Is EN 18031 mandatory?",
      a: "No standard is mandatory under RED. What is mandatory, since 1 August 2025, is meeting the essential requirements in Article 3(3)(d), (e) and (f) for the radio equipment Delegated Regulation (EU) 2022/30 brings into scope. EN 18031 is the harmonised route: applying it in full gives a presumption of conformity and lets you self-declare. Not applying it, or applying it only in part, means a notified body.",
    },
    {
      q: "Can I self-certify against EN 18031?",
      a: "Yes, if you apply the relevant parts in full and none of the OJEU restrictions bite. The citation in Implementing Decision (EU) 2025/138 withholds presumption of conformity where the user is allowed not to set or use any password, where toy or childcare equipment does not ensure parental or guardian access control (EN 18031-2), and for the secure-update assessment criteria in clause 6.3.2.4 of EN 18031-3. If any of those apply to your product, you need a notified body.",
    },
    {
      q: "My device only talks Bluetooth to a phone app. Is it in scope?",
      a: "Probably. Delegated Regulation 2022/30 covers radio equipment that can communicate over the internet, whether it does so directly or via other equipment. A BLE sensor whose data reaches a cloud service through a phone app is the textbook indirect case. Document your reasoning either way.",
    },
    {
      q: "Does EN 18031 still matter once the Cyber Resilience Act applies?",
      a: "For products placed on the market from 11 December 2027, the RED cybersecurity delegated act is repealed (Delegated Regulation (EU) 2026/339) and the CRA takes over. For radio equipment placed on the market between 1 August 2025 and 10 December 2027, RED market surveillance still applies. The engineering work transfers: CRA Annex I covers every element of the RED Article 3(3)(d), (e) and (f) requirements.",
    },
    {
      q: "Which part of EN 18031 do I need?",
      a: "Part 1 for any internet-connected radio equipment (Article 3(3)(d)). Part 2 if the equipment can process personal, traffic or location data and is internet-connected, a childcare product, a toy, or a wearable (Article 3(3)(e)). Part 3 if it is internet-connected and lets the user transfer money, monetary value or virtual currency (Article 3(3)(f)). Most connected consumer devices end up needing Parts 1 and 2.",
    },
  ],
};

export const body = `
<p><strong>EN 18031 is the three-part European standard (EN 18031-1, -2 and -3) that radio equipment manufacturers apply to show they meet the RED cybersecurity requirements in Article 3(3)(d), (e) and (f) of the Radio Equipment Directive.</strong> Those requirements have applied since 1 August 2025 to internet-connected radio equipment, and the three parts were cited as harmonised standards in the Official Journal in January 2025 — with restrictions that decide whether you can self-declare or need a notified body. For firmware engineers it is the first EU text that turns "secure update," "no default passwords" and "protect stored keys" into assessable, per-interface decisions.</p>

<p>This post is the working read: what the legal hook is, which part applies to which product, how the mechanism-and-decision-tree structure works, where the OJEU restrictions trip people up, and what it changes in the firmware you are writing now. It ends with how RED hands over to the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Cyber Resilience Act</a> on 11 December 2027.</p>

<h2>The legal hook: RED Article 3(3)(d), (e) and (f)</h2>

<p>The <a href="https://eur-lex.europa.eu/eli/dir/2014/53/oj/eng">Radio Equipment Directive 2014/53/EU</a> has always contained three cybersecurity-flavoured essential requirements in Article 3(3), but they only bite for categories of equipment the Commission switches on by delegated act. In short:</p>

<ul>
  <li><strong>3(3)(d)</strong> — the equipment does not harm the network or its functioning, nor misuse network resources.</li>
  <li><strong>3(3)(e)</strong> — the equipment incorporates safeguards to protect the personal data and privacy of the user and subscriber.</li>
  <li><strong>3(3)(f)</strong> — the equipment supports features that protect against fraud.</li>
</ul>

<p><a href="https://eur-lex.europa.eu/eli/reg_del/2022/30/oj/eng">Commission Delegated Regulation (EU) 2022/30</a> is the act that switched them on. Its Article 1 sets the scope:</p>

<ul>
  <li><strong>(d)</strong> applies to any radio equipment that can communicate itself over the internet, whether directly or via other equipment.</li>
  <li><strong>(e)</strong> applies, where the equipment is capable of processing personal data or traffic and location data, to: internet-connected radio equipment; radio equipment designed or intended exclusively for childcare; radio equipment covered by the Toy Safety Directive 2009/48/EC; and wearable radio equipment (worn on, strapped to or hung from the body or clothing).</li>
  <li><strong>(f)</strong> applies to internet-connected radio equipment that enables the holder or user to transfer money, monetary value or virtual currency.</li>
</ul>

<p>Article 2 carves out equipment already covered by sector regimes: medical devices and IVDs (Regulations 2017/745 and 2017/746) are excluded from all three points; civil aviation (2018/1139), motor-vehicle type-approval (2019/2144) and electronic road tolling (Directive 2019/520) are excluded from (e) and (f).</p>

<p><strong>The date.</strong> 2022/30 originally applied from 1 August 2024. <a href="https://eur-lex.europa.eu/eli/reg_del/2023/2444/oj/eng">Delegated Regulation (EU) 2023/2444</a> moved it to <strong>1 August 2025</strong>, because CEN and CENELEC had asked for more time to produce the harmonised standards. Since that date, in-scope radio equipment placed on the EU market has had to meet these requirements.</p>

<h2>The three parts and what each covers</h2>

<p>EN 18031 was prepared by CEN/CENELEC JTC 13 "Cybersecurity and Data Protection" under a Commission standardisation request. Each part maps to exactly one essential requirement:</p>

<table>
  <thead>
    <tr><th>Part</th><th>Title (as cited in the OJEU)</th><th>Essential requirement</th><th>Assets it protects</th></tr>
  </thead>
  <tbody>
    <tr><td>EN 18031-1:2024</td><td>Common security requirements for radio equipment – Part 1: internet connected radio equipment</td><td>3(3)(d) — network</td><td>Security assets, network assets</td></tr>
    <tr><td>EN 18031-2:2024</td><td>… Part 2: radio equipment processing data, namely internet connected radio equipment, childcare radio equipment, toys radio equipment and wearable radio equipment</td><td>3(3)(e) — privacy</td><td>Security assets, privacy assets</td></tr>
    <tr><td>EN 18031-3:2024</td><td>… Part 3: internet connected radio equipment processing virtual money or monetary value</td><td>3(3)(f) — fraud</td><td>Security assets, financial assets</td></tr>
  </tbody>
</table>

<p>Parts stack rather than substitute. A Wi-Fi camera with a cloud account is internet-connected (Part 1) and processes personal data (Part 2). Add in-app purchasing on the device and Part 3 joins them. A test lab will expect a separate assessment per applicable part, though much of the evidence — your interface inventory, your key handling, your update chain — is shared.</p>

<h2>Harmonised status and the OJEU restrictions</h2>

<p>The references to all three parts were published in the Official Journal by <a href="https://eur-lex.europa.eu/eli/dec_impl/2025/138/oj/eng">Commission Implementing Decision (EU) 2025/138</a> of 28 January 2025, published and in force on 30 January 2025. Publication is what gives a harmonised standard its legal effect: equipment that meets it is presumed to conform to the essential requirements it covers.</p>

<p>The citation, though, is <em>restricted</em>. Presumption of conformity is withheld in these cases:</p>

<ul>
  <li><strong>All three parts:</strong> the sections named "rationale" and "guidance" do not confer presumption of conformity. Following the guidance text is not, by itself, compliance — only the requirements and assessment criteria count.</li>
  <li><strong>All three parts — passwords:</strong> where, by applying clauses 6.2.5.1 and 6.2.5.2 (the password requirements under [AUM-5]), the user is allowed not to set and use any password, there is no presumption of conformity. The standard's text permits a "user may opt out of a password" design; the citation does not.</li>
  <li><strong>EN 18031-2 — toys and childcare:</strong> for the equipment categories covered by clauses 6.1.3 to 6.1.6, no presumption of conformity if parental or guardian access control is not ensured.</li>
  <li><strong>EN 18031-3 — secure update:</strong> the assessment criteria in clause 6.3.2.4 do not confer presumption of conformity with 3(3)(f). The Decision's recital says none of the methods alone are sufficient for the treatment of financial assets.</li>
</ul>

<p>Why this matters in engineering terms: under <a href="https://eur-lex.europa.eu/eli/dir/2014/53/oj/eng">RED Article 17</a>, a manufacturer that applies the harmonised standards in full can use internal production control (Module A, self-declaration). Where harmonised standards are not applied, or only in part, the route is EU-type examination (Module B + C) or full quality assurance (Module H) — both of which involve a notified body. A restriction that catches your design is, in practice, a decision to put a notified body on your schedule.</p>

<h2>How EN 18031 is structured: mechanisms, not controls</h2>

<p>If you have read <a href="https://www.etsi.org/deliver/etsi_en/303600_303699/303645/03.01.03_60/en_303645v030103p.pdf">ETSI EN 303 645</a>, EN 18031 will feel very different. EN 303 645 is a list of provisions ("shall", "should"). EN 18031 is organised around <em>mechanisms</em>, each with requirements, a decision tree, and assessment criteria. The table of contents of <a href="https://normy.normoff.gov.sk/norma/139453/nahlad">EN 18031-1:2024</a> (national preview copies list it) gives the Part 1 set:</p>

<table>
  <thead>
    <tr><th>Clause</th><th>Mechanism</th><th>Sub-requirements</th><th>What it means in firmware</th></tr>
  </thead>
  <tbody>
    <tr><td>6.1</td><td>[ACM] Access control mechanism</td><td>ACM-1 applicability, ACM-2 appropriate mechanisms</td><td>Who and what can reach each security and network asset, per interface: local UI, LAN service, cloud API, BLE characteristic, debug port.</td></tr>
    <tr><td>6.2</td><td>[AUM] Authentication mechanism</td><td>AUM-1 to AUM-6: applicability, appropriateness, authenticator validation, changing authenticators, password strength, brute-force protection</td><td>Per-device credentials, user-changeable secrets, rate limiting or lockout on login and pairing paths.</td></tr>
    <tr><td>6.3</td><td>[SUM] Secure update mechanism</td><td>SUM-1 applicability, SUM-2 secure updates, SUM-3 automated updates</td><td>Signed images verified on device before install; an update path that does not need a technician.</td></tr>
    <tr><td>6.4</td><td>[SSM] Secure storage mechanism</td><td>SSM-1 applicability, SSM-2 integrity, SSM-3 confidentiality</td><td>Where keys, credentials and config live, and whether flash readout or tampering exposes or alters them.</td></tr>
    <tr><td>6.5</td><td>[SCM] Secure communication mechanism</td><td>SCM-1 applicability, SCM-2 integrity and authenticity, SCM-3 confidentiality, SCM-4 replay protection</td><td>TLS/DTLS or equivalent on every channel carrying assets — including the local ones teams forget, and replay protection on custom protocols.</td></tr>
    <tr><td>6.6</td><td>[RLM] Resilience mechanism</td><td>RLM-1</td><td>Behaviour under denial-of-service: does the device recover, and does it stay a good network citizen?</td></tr>
    <tr><td>6.7</td><td>[NMM] Network monitoring mechanism</td><td>NMM-1</td><td>Monitoring network traffic to detect attacks such as denial of service.</td></tr>
    <tr><td>6.8</td><td>[TCM] Traffic control mechanism</td><td>TCM-1</td><td>Controlling traffic to mitigate malicious behaviour.</td></tr>
    <tr><td>6.9</td><td>[CCK] Confidential cryptographic keys</td><td>CCK-1 appropriate keys, CCK-2 generation mechanisms, CCK-3 preventing static default values for preinstalled keys</td><td>No fleet-wide shared secrets baked into the image; per-device key generation or injection.</td></tr>
    <tr><td>6.10</td><td>[GEC] General equipment capabilities</td><td>GEC-1 no publicly known exploitable vulnerabilities; GEC-2/3/4 limiting, configuring and documenting exposed network services; GEC-5 no unnecessary external interfaces; GEC-6 input validation</td><td>Component inventory and CVE triage at release; closing unused ports; JTAG/UART disposition; parser hardening.</td></tr>
    <tr><td>6.11</td><td>[CRY] Cryptography</td><td>CRY-1 best practice cryptography</td><td>Algorithms and key sizes you can defend, used correctly.</td></tr>
  </tbody>
</table>

<p>Parts 2 and 3 reuse the core mechanisms against privacy and financial assets and add their own. The <a href="https://www.nek.no/wp-content/uploads/2025/02/nek-en-18031-2_2024_en_001.pdf">EN 18031-2 contents</a> include <strong>[LGM] logging</strong>, <strong>[DLM] deletion</strong> and <strong>[UNM] user notification</strong> — persistent event logs, a way for users to delete their data, and telling users about things that affect their privacy. Part 3 also includes a logging mechanism.</p>

<h3>The decision trees</h3>

<p>Every mechanism comes with a decision tree. As test-lab explainers such as <a href="https://appluslaboratories.com/es/dam/jcr:0e9f8aaf-1b68-400f-aee5-b86a7895a630/EN18031_Understanding_Standard_NCM.pdf">Applus+ Laboratories' overview</a> describe it, the flow is:</p>

<ol>
  <li><strong>Applicability.</strong> Is the mechanism applicable to this asset on this interface? If not, you record why and the remaining assessment for that item is skipped.</li>
  <li><strong>Appropriateness / sufficiency.</strong> If applicable, is the implementation adequate for the asset and the equipment's intended use?</li>
  <li><strong>Assessment</strong>, each with a pass/fail outcome: a <em>conceptual assessment</em> (the evaluator examines your documentation and the justification for each decision-tree branch), a <em>functional completeness assessment</em> (hands-on testing that the device behaves as documented), and a <em>functional sufficiency assessment</em> (security testing — fuzzing, penetration testing, code review and similar).</li>
</ol>

<p>The trees are walked per item, not per product. "Does ACM apply?" is not answered once for the device; it is answered for each asset on each interface. That is the single biggest difference from checklist standards, and the reason documentation effort scales with the number of interfaces you expose. The standard defines named information elements (identifiers of the form <code>E.Info.ACM-1...</code>) that the evaluator expects you to supply as input to the trees.</p>

<h2>What it changes for firmware engineers</h2>

<p>The legal text is about assets and interfaces. In the codebase it lands as a short list of things that are either designed in early or very expensive to retrofit.</p>

<h3>1. Start with an interface and asset inventory</h3>

<p>Every decision tree takes "this asset, this interface" as input, so the first deliverable is a table: every network service, every radio interface, every physical port, and which security, network, privacy or financial assets each one can reach. Teams that do not have this find that the assessment produces it for them, slowly, at the lab's hourly rate. The same table feeds GEC-4 (documentation of exposed interfaces) and GEC-5 (no unnecessary external interfaces).</p>

<h3>2. Passwords: no opt-out, no fleet default</h3>

<p>Because of the OJEU restriction on clauses 6.2.5.1 and 6.2.5.2, a provisioning flow that lets the user "skip" setting a password takes you off the self-declaration route. The firmware choices that stay on it: a unique per-device credential provisioned at manufacture, a mandatory user-set credential at first setup, or authentication that does not use passwords at all (certificates, pairing that establishes per-device keys). Pair that with AUM-6 brute-force protection on every path that accepts a credential — including the local web UI and any BLE provisioning service.</p>

<h3>3. Secure update is a chain, not a feature</h3>

<p>SUM-2 is satisfied by the whole chain: signing in your build infrastructure, verification on the device before the image is committed, and protection of the verification key. A signed OTA image checked by an application that can itself be replaced unsigned via UART is not a secure update mechanism. This is where <a href="/posts/secure-boot-isnt-just-turn-it-on/">a properly anchored secure boot</a> stops being a nice-to-have.</p>

<h3>4. Keys and secure storage</h3>

<p>CCK-3 targets the pattern every reverse-engineer looks for first: one key, compiled into the image, identical on every unit. Per-device keys — generated on-device or injected at provisioning — and storage that resists readout (SSM-3) are the fix. If your MCU has no secure element and no flash-readout protection you trust, that is a hardware question to raise now, not at the lab.</p>

<h3>5. Debug ports and unnecessary interfaces</h3>

<p>GEC-5 asks for no unnecessary external interfaces. Production units shipping with an open JTAG/SWD or root UART console are the obvious failure; the defensible positions are "disabled," "locked with documented access control," or "required for a stated reason and protected." Our notes on <a href="/posts/reading-jtag-output-locked-out/">what a locked-out JTAG probe actually tells you</a> are a useful check that "locked" means what you think.</p>

<h3>6. Known vulnerabilities at release</h3>

<p>GEC-1 requires up-to-date software and hardware with no publicly known exploitable vulnerabilities. You cannot claim that without knowing what is in the image, which in practice means a component inventory checked against vulnerability databases at release. The same <a href="/posts/sbom-for-embedded-firmware/">SBOM work</a> is required again under the CRA, so build it once.</p>

<h2>Worked examples</h2>

<h3>Wi-Fi smart plug with a cloud app</h3>

<p>Internet-connected, so 3(3)(d) and Part 1. It holds an account binding and usage data linked to a person, so it is capable of processing personal data and Part 2 applies. No payments, so Part 3 does not. Applicable mechanisms include ACM, AUM, SUM, SSM, SCM, CCK, GEC and CRY on every interface, plus LGM, DLM and UNM from Part 2. Whether NMM and TCM apply is answered through their decision trees and recorded — not skipped because the plug "is not a router." If setup forces a per-device credential and the update chain is signed and verified, the plug can be self-declared under Module A.</p>

<h3>BLE fitness band synced through a phone</h3>

<p>It has no IP stack, but its data reaches a cloud service via the phone app — the "via other equipment" case in 2022/30 Article 1. It is also wearable, which brings 3(3)(e) in on its own. Parts 1 and 2 apply. The interfaces to assess are the BLE GATT services, the app-to-cloud path where it carries the band's assets, and the band's own debug and charging-cradle contacts.</p>

<h3>Failure case: the "skip password" toy</h3>

<p>A connected children's toy whose companion app offers "continue without a password" and has no parental control over who can pair. Both OJEU restrictions bite: the password opt-out (clauses 6.2.5.1/6.2.5.2) and the EN 18031-2 parental or guardian access control restriction for toy equipment. Applying EN 18031 will not give presumption of conformity for either, so Module A is off the table and a notified body must assess. Either change the design — mandatory credential, parental control — or plan for EU-type examination time and cost.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — A real EN 18031 assessment you have been through or watched: which mechanism took the longest to document, which decision-tree branch the lab challenged, and what you would inventory earlier next time.</blockquote>

<h2>How RED hands over to the CRA</h2>

<p>RED cybersecurity has an end date. <a href="https://eur-lex.europa.eu/eli/reg_del/2026/339/oj/eng">Commission Delegated Regulation (EU) 2026/339</a>, published on 29 April 2026, states that "Delegated Regulation (EU) 2022/30 is repealed with effect from 11 December 2027" — the day the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Cyber Resilience Act</a> applies in full. Its recitals give the reasoning: CRA Annex I essential requirements include all the elements of RED Article 3(3)(d), (e) and (f), and radio equipment should not be subject to two parallel cybersecurity regimes. Radio equipment placed on the market between 1 August 2025 and 10 December 2027 remains subject to RED market surveillance for those requirements.</p>

<p>So the practical timeline is:</p>

<ul>
  <li><strong>1 August 2025 – 10 December 2027:</strong> RED 3(3)(d)(e)(f) applies; EN 18031 is the harmonised route.</li>
  <li><strong>11 September 2026:</strong> CRA Article 14 vulnerability and incident reporting already applies alongside RED — see the <a href="/posts/cyber-resilience-act-timeline/">CRA timeline</a>.</li>
  <li><strong>From 11 December 2027:</strong> new products are assessed against CRA Annex I, which is broader — it adds vulnerability handling obligations (Annex I Part II), a support period, and the <a href="/cra-checklist/">rest of the CRA checklist</a>.</li>
</ul>

<p>None of the EN 18031 engineering is wasted. Per-device credentials, signed updates, protected keys, minimised interfaces and a component inventory are all CRA Annex I obligations too. The difference is the frame: EN 18031 asks you to justify each mechanism per interface; the CRA wraps that in risk assessment, lifecycle and reporting duties. For how EN 18031 lines up against ETSI EN 303 645 and the CRA requirement by requirement, see <a href="/posts/en-303-645-vs-en-18031-vs-cra/">EN 303 645 vs EN 18031 vs CRA</a>. Teams shipping into industrial or automotive markets have parallel regimes: <a href="/posts/iec-62443-4-1-4-2-device-firmware/">IEC 62443-4-1/4-2</a> and <a href="/posts/iso-21434-un-r155-ecu-firmware/">ISO 21434 with UN R155</a>.</p>
`;
