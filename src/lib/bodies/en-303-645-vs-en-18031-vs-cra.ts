import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "en-303-645-vs-en-18031-vs-cra",
  title: "ETSI EN 303 645 vs EN 18031 vs the CRA: What Applies, When, and What Carries Over",
  excerpt:
    "One voluntary standard, one harmonised standard, one regulation. A side-by-side of ETSI EN 303 645, EN 18031 and the Cyber Resilience Act — scope, legal status, requirements mapped row by row — and the shortest path for a team that already did EN 303 645.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Compliance",
  faq: [
    {
      q: "Does complying with ETSI EN 303 645 satisfy the RED cybersecurity requirements?",
      a: "Not by itself. The harmonised standards cited in the Official Journal for RED Article 3(3)(d), (e) and (f) are EN 18031-1, -2 and -3 (Implementing Decision (EU) 2025/138). EN 303 645 is not among them, so it gives no presumption of conformity under RED. Its work is still useful evidence, and much of it maps onto EN 18031 mechanisms.",
    },
    {
      q: "Is EN 303 645 still worth doing if we have to do EN 18031 anyway?",
      a: "If you have already done it, yes — the threat model, the provision-by-provision justifications in its Table B.1 and the engineering behind them carry over. If you are starting from zero for an EU radio product, start with EN 18031 because that is the route to presumption of conformity, and use EN 303 645 (which is free to download) as a readable reference for intent.",
    },
    {
      q: "Our product is wired Ethernet only. Which of the three apply?",
      a: "RED applies only to radio equipment, so the RED delegated act and EN 18031 are not your legal route. The Cyber Resilience Act applies to products with digital elements regardless of radio, with reporting obligations from 11 September 2026 and the essential requirements from 11 December 2027. EN 303 645 remains a voluntary baseline you can use in the meantime.",
    },
    {
      q: "Will EN 18031 work be wasted when the CRA takes over in December 2027?",
      a: "No. Delegated Regulation (EU) 2026/339 repeals the RED cybersecurity delegated act from 11 December 2027 because CRA Annex I includes all the elements of RED Article 3(3)(d), (e) and (f). The engineering you did for EN 18031 is CRA Annex I engineering; what the CRA adds is vulnerability handling, a support period, reporting and lifecycle duties.",
    },
  ],
};

export const body = `
<p><strong>ETSI EN 303 645 is a voluntary baseline standard for consumer IoT security; EN 18031 is the harmonised standard for the cybersecurity requirements of the EU Radio Equipment Directive, mandatory in effect for internet-connected radio equipment since 1 August 2025; the Cyber Resilience Act (CRA) is a regulation that replaces the RED cybersecurity regime on 11 December 2027 and covers products with digital elements whether or not they have a radio.</strong> They overlap heavily in content and differ sharply in legal weight. If you have done EN 303 645, most of the engineering carries over; what changes is how you have to justify it and to whom.</p>

<p>This post puts the three side by side. For the detail of EN 18031 itself — the mechanism list, decision trees and OJEU restrictions — see <a href="/posts/en-18031-red-cybersecurity-firmware/">EN 18031 explained for firmware engineers</a>. For the CRA, see <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">what every embedded engineer should know about the CRA</a>.</p>

<h2>The short version</h2>

<table>
  <thead>
    <tr><th></th><th>ETSI EN 303 645</th><th>EN 18031-1/-2/-3</th><th>Cyber Resilience Act</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>What it is</strong></td><td>European Standard from ETSI TC CYBER. Current version V3.1.3 (2024-09).</td><td>European Standards from CEN/CENELEC JTC 13, published 2024.</td><td>Regulation (EU) 2024/2847 — law, directly applicable in every member state.</td></tr>
    <tr><td><strong>Legal status</strong></td><td>Voluntary. Not cited as harmonised for RED.</td><td>Harmonised under RED by Implementing Decision (EU) 2025/138, with restrictions. Applying it gives presumption of conformity with RED Art 3(3)(d)/(e)/(f).</td><td>Mandatory for in-scope products placed on the EU market.</td></tr>
    <tr><td><strong>Scope</strong></td><td>Consumer IoT devices connected to network infrastructure, and their interactions with associated services. Industrial and healthcare devices out of scope.</td><td>Radio equipment in scope of Delegated Regulation 2022/30: internet-connected; plus childcare, toys and wearables for privacy; plus money-transferring equipment for fraud.</td><td>Products with digital elements, radio or not, consumer or not — with sector exclusions.</td></tr>
    <tr><td><strong>Applies from</strong></td><td>Whenever you choose to apply it.</td><td>RED cybersecurity requirements: 1 August 2025 to 10 December 2027.</td><td>Reporting (Art 14): 11 September 2026. Full application: 11 December 2027.</td></tr>
    <tr><td><strong>Structure</strong></td><td>Provisions in 13 categories (clause 5) plus data protection (clause 6), each "shall" (mandatory within the standard) or "should" (recommendation).</td><td>Mechanisms (ACM, AUM, SUM, SSM, SCM…), each with a decision tree and assessment criteria, assessed per asset and interface.</td><td>Essential requirements in Annex I: Part I product properties, Part II vulnerability handling.</td></tr>
    <tr><td><strong>Conformity</strong></td><td>No legal conformity route of its own; self-assessment or third-party assessment, as customers or schemes demand.</td><td>Module A self-declaration if applied in full and no restriction applies; otherwise a notified body (RED Art 17).</td><td>Self-assessment for most products; third-party assessment for certain important and critical product categories.</td></tr>
    <tr><td><strong>Cost to read</strong></td><td><a href="https://www.etsi.org/deliver/etsi_en/303600_303699/303645/03.01.03_60/en_303645v030103p.pdf">Free from ETSI</a>.</td><td>Paid, via national standards bodies.</td><td><a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Free on EUR-Lex</a>.</td></tr>
  </tbody>
</table>

<h2>Scope: who each one is actually for</h2>

<p><strong>EN 303 645</strong> defines its own scope in clause 1: "consumer IoT devices that are connected to network infrastructure (such as the Internet or home network) and their interactions with associated services." Its examples — toys and baby monitors, smoke detectors and door locks, gateways and hubs, cameras and smart speakers, wearable health trackers, appliances — read like a product catalogue for a smart-home retailer. Devices primarily intended for manufacturing, healthcare or other industrial applications are explicitly out of scope.</p>

<p><strong>EN 18031</strong> inherits its scope from law, not from a market definition. <a href="https://eur-lex.europa.eu/eli/reg_del/2022/30/oj/eng">Delegated Regulation (EU) 2022/30</a> applies RED Article 3(3)(d) to any radio equipment that can communicate over the internet, directly or via other equipment; (e) to internet-connected, childcare, toy and wearable radio equipment capable of processing personal, traffic or location data; and (f) to internet-connected radio equipment that can transfer money or monetary value. Consumer or industrial does not matter. Radio does: a wired-only device is outside RED entirely.</p>

<p><strong>The CRA</strong> is the widest of the three: products with digital elements, with or without radio, consumer or professional, with exclusions for sectors that have their own regimes (medical devices, motor vehicles, aviation, among others). Its <a href="/posts/cyber-resilience-act-timeline/">timeline</a> has two dates that matter to device makers: 11 September 2026 for Article 14 reporting and 11 December 2027 for everything else.</p>

<h2>Requirements side by side</h2>

<p>The mapping below aligns EN 303 645 provision categories (clause numbers from <a href="https://www.etsi.org/deliver/etsi_en/303600_303699/303645/03.01.03_60/en_303645v030103p.pdf">V3.1.3</a>) with the EN 18031-1 mechanisms (from the <a href="https://normy.normoff.gov.sk/norma/139453/nahlad">EN 18031-1:2024 contents</a>) and the CRA Annex I points (<a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation 2024/2847</a>). It is our editorial alignment by subject, not an official correspondence table — the three documents do not draw their boundaries in the same places.</p>

<table>
  <thead>
    <tr><th>Topic</th><th>EN 303 645 (V3.1.3)</th><th>EN 18031</th><th>CRA Annex I</th></tr>
  </thead>
  <tbody>
    <tr><td>Default passwords / credentials</td><td>5.1 No universal default passwords</td><td>[AUM] incl. AUM-5 password strength, AUM-6 brute force; [CCK-3] no static default keys</td><td>Part I (2)(b) secure by default; (d) protection from unauthorised access</td></tr>
    <tr><td>Vulnerability reporting</td><td>5.2 Implement a means to manage reports of vulnerabilities</td><td>No direct mechanism (product-focused standard)</td><td>Part II (5) CVD policy, (6) contact address; Art 14 reporting</td></tr>
    <tr><td>Updates</td><td>5.3 Keep software updated</td><td>[SUM] SUM-1 to SUM-3</td><td>Part I (2)(c) security updates, automatic by default with opt-out; Part II (7), (8)</td></tr>
    <tr><td>Stored secrets</td><td>5.4 Securely store sensitive security parameters</td><td>[SSM], [CCK]</td><td>Part I (2)(e) confidentiality, (f) integrity</td></tr>
    <tr><td>Communication</td><td>5.5 Communicate securely</td><td>[SCM] SCM-1 to SCM-4 (incl. replay protection), [CRY]</td><td>Part I (2)(e), (f)</td></tr>
    <tr><td>Attack surface</td><td>5.6 Minimize exposed attack surfaces</td><td>[GEC-2] to [GEC-5], [ACM]</td><td>Part I (2)(j) limit attack surfaces incl. external interfaces</td></tr>
    <tr><td>Software integrity / boot</td><td>5.7 Ensure software integrity</td><td>[SUM], [SSM-2]</td><td>Part I (2)(f) integrity; (k) exploitation mitigation</td></tr>
    <tr><td>Personal data</td><td>5.8 Ensure that personal data is secure; clause 6 data protection</td><td>EN 18031-2: mechanisms applied to privacy assets</td><td>Part I (2)(e), (g) data minimisation</td></tr>
    <tr><td>Resilience</td><td>5.9 Make systems resilient to outages</td><td>[RLM], and [NMM]/[TCM] where applicable</td><td>Part I (2)(h) availability, (i) don't degrade other networks</td></tr>
    <tr><td>Telemetry / logging</td><td>5.10 Examine system telemetry data</td><td>EN 18031-2/-3: [LGM] logging</td><td>Part I (2)(l) record and monitor internal activity, with opt-out</td></tr>
    <tr><td>Deletion</td><td>5.11 Make it easy for users to delete user data</td><td>EN 18031-2: [DLM] deletion</td><td>Part I (2)(m) securely delete all data and settings</td></tr>
    <tr><td>Installation and maintenance</td><td>5.12 Make installation and maintenance of devices easy</td><td>No direct mechanism</td><td>Indirectly, via Annex II information and instructions to the user</td></tr>
    <tr><td>Input validation</td><td>5.13 Validate input data</td><td>[GEC-6] input validation</td><td>Part I (2)(k) and the risk-based requirements generally</td></tr>
    <tr><td>Known vulnerabilities / SBOM</td><td>No dedicated category</td><td>[GEC-1] no publicly known exploitable vulnerabilities</td><td>Part I (2)(a) no known exploitable vulnerabilities; Part II (1) SBOM</td></tr>
    <tr><td>Support period</td><td>5.3-13: publish the defined support period</td><td>Not addressed</td><td>Art 13(8): at least five years, or the expected use time if shorter</td></tr>
  </tbody>
</table>

<p>Two things stand out. First, EN 18031 is narrower than both neighbours on <em>process</em>: it is about properties of the equipment, so vulnerability disclosure, support periods and update policy sit outside it. Second, the CRA is the superset. Its Annex I Part II — <a href="/posts/sbom-for-embedded-firmware/">SBOM</a>, coordinated disclosure, free and timely security updates — has no counterpart in EN 18031 and only a partial one in EN 303 645.</p>

<h2>Where the overlap hides real differences</h2>

<p>Mapping by topic makes the three look closer than they are. Three places where a team that "already covers it" finds out otherwise:</p>

<h3>"Should" is not optional everywhere</h3>

<p>EN 303 645 separates mandatory provisions from recommendations, and provision 5.0-1 requires a recorded justification only for recommendations considered not applicable or not fulfilled. Secure boot is a recommendation there: "The consumer IoT device should verify its software using secure boot mechanisms" (5.7-1). EN 18031 has no such tiering — every mechanism goes through its decision tree, and an update chain that can be bypassed by unsigned code is a weak point the functional assessments are designed to find. Under the CRA the question becomes whether your risk assessment supports leaving it out. See <a href="/posts/secure-boot-isnt-just-turn-it-on/">why secure boot isn't "just turn it on"</a> before deciding either way.</p>

<h3>Passwords: unique isn't the whole story</h3>

<p>EN 303 645 5.1-1 requires passwords, in any state other than factory default, to be "unique per device or defined by the user." EN 18031 goes further in assessment detail (AUM-1 to AUM-6), and the OJEU citation removes presumption of conformity where the user is allowed not to set and use any password. A design that passed EN 303 645 with "user may set a password" can fail the RED route on that restriction.</p>

<h3>Granularity</h3>

<p>EN 303 645 Table B.1 records one justification per provision for the device. EN 18031 walks each decision tree per asset and per interface. A device with a local web UI, a cloud connection, a BLE provisioning service and an exposed debug header is four different answers to "does access control apply, and is it appropriate?" — not one.</p>

<h2>Which applies to your product, and when</h2>

<table>
  <thead>
    <tr><th>Product</th><th>Before 11 Dec 2027</th><th>From 11 Dec 2027</th></tr>
  </thead>
  <tbody>
    <tr><td>Wi-Fi/BLE/cellular consumer device, internet-connected</td><td>RED Art 3(3)(d), plus (e) if it processes personal data; EN 18031-1/-2 as harmonised route. CRA Art 14 reporting from 11 Sep 2026.</td><td>CRA in full. RED cybersecurity delegated act repealed for new products.</td></tr>
    <tr><td>Radio device that transfers money or monetary value</td><td>As above plus 3(3)(f) and EN 18031-3 — note the secure-update restriction on clause 6.3.2.4 means a notified body for that part.</td><td>CRA in full.</td></tr>
    <tr><td>Wired-only (Ethernet, PLC) consumer device</td><td>Not RED. CRA Art 14 reporting from 11 Sep 2026. EN 303 645 as voluntary baseline.</td><td>CRA in full.</td></tr>
    <tr><td>Industrial radio device (e.g. wireless sensor gateway)</td><td>RED 3(3)(d) if internet-connected; EN 18031-1. EN 303 645 does not cover industrial devices — see <a href="/posts/iec-62443-4-1-4-2-device-firmware/">IEC 62443-4-1/4-2</a>.</td><td>CRA in full.</td></tr>
    <tr><td>Vehicle ECU under type-approval</td><td>Excluded from RED 3(3)(e)/(f) by 2022/30 Art 2; 3(3)(d) still applies if the radio equipment is internet-connected. See <a href="/posts/iso-21434-un-r155-ecu-firmware/">ISO 21434 and UN R155</a>.</td><td>Vehicles under Regulation 2019/2144 are excluded from the CRA.</td></tr>
  </tbody>
</table>

<p>The handover date comes from <a href="https://eur-lex.europa.eu/eli/reg_del/2026/339/oj/eng">Delegated Regulation (EU) 2026/339</a>: "Delegated Regulation (EU) 2022/30 is repealed with effect from 11 December 2027." Its recitals state that CRA Annex I includes all the elements of the RED requirements, and that radio equipment placed on the market between 1 August 2025 and 10 December 2027 remains subject to RED market surveillance.</p>

<h2>A practical path if you already did EN 303 645</h2>

<ol>
  <li><strong>Reuse Table B.1 as your starting evidence.</strong> Your provision-by-provision justifications are the raw material for EN 18031's conceptual assessment. Re-cut them per interface and per asset to match the decision-tree structure.</li>
  <li><strong>Build the interface and asset inventory.</strong> EN 303 645 doesn't demand one in this form; EN 18031 cannot be applied without one. List every network service, radio interface and physical port, and the security, network, privacy or financial assets each one reaches.</li>
  <li><strong>Close the restriction gaps first.</strong> Remove any "skip password" path; for toys and childcare products, ensure parental or guardian access control; if you handle payments, budget for a notified body on EN 18031-3. These are the items that decide Module A versus a notified body, so they belong at the top of the list.</li>
  <li><strong>Upgrade "should" to "done" where EN 18031 assesses it.</strong> Signed updates with on-device verification, per-device keys (CCK-3), brute-force protection (AUM-6), replay protection on custom protocols (SCM-4).</li>
  <li><strong>Add what neither standard gives you, for the CRA.</strong> A machine-readable SBOM, a coordinated vulnerability disclosure policy with a working intake route, a support period of at least five years or the expected use time, and a staffed process for the 24-hour Article 14 early warning — already in force. The <a href="/cra-checklist/">CRA checklist</a> walks through these.</li>
</ol>

<blockquote class="fill-me"><strong>‹FILL›</strong> — If you have taken a product from an EN 303 645 assessment to EN 18031: which provisions mapped cleanly, which needed rework, and roughly how much of the original evidence survived.</blockquote>

<p>The order matters. EN 303 645 is where many teams learned the vocabulary; EN 18031 is what gets an EU radio product through RED today; the CRA is where every product with digital elements ends up from December 2027. Work done for the first two is not thrown away — it is the Annex I Part I half of the CRA, already built.</p>
`;
