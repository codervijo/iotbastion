import type { PostMeta } from "../posts";

// Every date below is taken from the EUR-Lex text of Reg (EU) 2024/2847 (Art 7(4),
// 14(9), 69, 70, 71 and the OJ header/footnotes), Implementing Reg (EU) 2025/2392,
// the Commission's CRA page, the Council register (COM(2022) 454), CEN-CENELEC, or ENISA.
const CRA = "https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng";

export const meta: PostMeta = {
  slug: "cyber-resilience-act-timeline",
  title: "Cyber Resilience Act Timeline: Every CRA Deadline, 2022–2030",
  excerpt:
    "The CRA timeline in one place: every Cyber Resilience Act date from proposal to full application on 11 December 2027, which have passed, and what firmware teams owe by each.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Compliance",
  faq: [
    {
      q: "What is the Cyber Resilience Act deadline?",
      a: "There are three application dates in Article 71(2) of Regulation (EU) 2024/2847. The rules on notifying conformity assessment bodies (Chapter IV) applied from 11 June 2026, the Article 14 reporting obligations from 11 September 2026, and everything else — Annex I requirements, manufacturer obligations, conformity assessment and CE marking — from 11 December 2027.",
    },
    {
      q: "Is CRA vulnerability reporting already mandatory?",
      a: "Yes. Article 14 has applied since 11 September 2026. Manufacturers must notify actively exploited vulnerabilities and severe incidents through ENISA's Single Reporting Platform, starting with an early warning within 24 hours of becoming aware. Under Article 69(3) this covers products placed on the market before 11 December 2027 as well.",
    },
    {
      q: "Do products already on the market before 11 December 2027 have to comply?",
      a: "Not with the full regime, unless they are substantially modified from that date (Article 69(2)). A substantial modification is a change that affects compliance with the Annex I Part I requirements or changes the intended purpose the product was assessed for. Article 14 reporting is the exception: it applies to those products regardless (Article 69(3)).",
    },
    {
      q: "Are the CRA harmonised standards available yet?",
      a: "CEN, CENELEC and ETSI accepted the Commission's standardisation request on 3 April 2025 and committed to deliver at least one year before the CRA applies. A standard only gives a presumption of conformity once its reference is published in the Official Journal; check the Commission's list of cited standards before relying on one for Class I self-assessment.",
    },
    {
      q: "What happens after 2027?",
      a: "The Regulation sets review dates: EU type-examination certificates issued under other harmonisation legislation for cybersecurity requirements remain valid until 11 June 2028 unless they expire earlier (Article 69(1)), the Commission reports on the Single Reporting Platform's effectiveness by 11 September 2028 (Article 70(2)), and the first full evaluation of the Regulation is due by 11 December 2030, then every four years (Article 70(1)).",
    },
  ],
};

export const body = `
<p>The Cyber Resilience Act has three deadlines that bind manufacturers, and two of them have already passed. Since <strong>11 June 2026</strong> the rules for notified bodies apply; since <strong>11 September 2026</strong> manufacturers must report actively exploited vulnerabilities and severe incidents under Article 14; and from <strong>11 December 2027</strong> the full regime applies &mdash; essential requirements, conformity assessment and CE marking. All three are fixed in <a href="${CRA}">Article 71 of Regulation (EU) 2024/2847</a>.</p>

<p>This page lays out every verifiable date on the CRA timeline, from the Commission's proposal to the first evaluation in 2030, marks which ones are behind us as of 7 December 2026, and says what a firmware team should have finished by each. For what the Regulation actually requires, start at the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Cyber Resilience Act compliance guide</a>.</p>

<h2>The full Cyber Resilience Act timeline</h2>

<table>
  <thead>
    <tr><th>Date</th><th>Milestone</th><th>Source</th><th>Status at 7 Dec 2026</th></tr>
  </thead>
  <tbody>
    <tr><td>15 September 2022</td><td>Commission proposes the Regulation, COM(2022) 454, procedure 2022/0272(COD)</td><td><a href="https://data.consilium.europa.eu/doc/document/ST-12429-2022-INIT/en/pdf">Council register</a></td><td>Past</td></tr>
    <tr><td>12 March 2024</td><td>European Parliament adopts its first-reading position</td><td>OJ text, footnote 2</td><td>Past</td></tr>
    <tr><td>10 October 2024</td><td>Council decision adopting the act</td><td>OJ text, footnote 2</td><td>Past</td></tr>
    <tr><td>23 October 2024</td><td>Signed at Strasbourg</td><td>OJ text</td><td>Past</td></tr>
    <tr><td>20 November 2024</td><td>Published in the Official Journal as Regulation (EU) 2024/2847</td><td><a href="${CRA}">EUR-Lex</a></td><td>Past</td></tr>
    <tr><td>10 December 2024</td><td>Entry into force, the twentieth day after publication</td><td>Art 71(1); <a href="https://digital-strategy.ec.europa.eu/en/policies/cyber-resilience-act">Commission</a></td><td>Past</td></tr>
    <tr><td>3 April 2025</td><td>CEN, CENELEC and ETSI accept the Commission's CRA standardisation request (M/606)</td><td><a href="https://www.cencenelec.eu/news-events/news/2025/newsletter/ots-62-cra/">CEN-CENELEC</a></td><td>Past</td></tr>
    <tr><td>28 November 2025</td><td>Commission adopts Implementing Regulation (EU) 2025/2392 &mdash; technical descriptions of the important (Annex III) and critical (Annex IV) product categories; published 1 December 2025</td><td><a href="https://eur-lex.europa.eu/eli/reg_impl/2025/2392/oj/eng">EUR-Lex</a></td><td>Past</td></tr>
    <tr><td>11 December 2025</td><td>Legal deadline for that implementing act (Art 7(4)) and for the delegated act on when CSIRTs may delay disseminating notifications (Art 14(9))</td><td>Art 7(4), 14(9)</td><td>Past</td></tr>
    <tr><td>21 December 2025</td><td>Implementing Regulation (EU) 2025/2392 enters into force (twentieth day after publication)</td><td>Its Art 3</td><td>Past</td></tr>
    <tr><td><strong>11 June 2026</strong></td><td>Chapter IV (Articles 35&ndash;51) applies: notification of conformity assessment bodies</td><td>Art 71(2)</td><td>Past</td></tr>
    <tr><td>27 July 2026</td><td>Commission publishes practical guidance on meeting CRA obligations</td><td><a href="https://digital-strategy.ec.europa.eu/en/policies/cyber-resilience-act">Commission</a></td><td>Past</td></tr>
    <tr><td><strong>11 September 2026</strong></td><td>Article 14 reporting applies; ENISA's Single Reporting Platform goes live the same day</td><td>Art 71(2); <a href="https://www.enisa.europa.eu/news/the-cra-single-reporting-platform-is-launched">ENISA</a></td><td>Past &mdash; in force</td></tr>
    <tr><td><strong>11 December 2027</strong></td><td>Full application: Annex I, manufacturer obligations, conformity assessment, CE marking, open-source steward obligations (Art 24)</td><td>Art 71(2)</td><td>Upcoming</td></tr>
    <tr><td>11 June 2028</td><td>EU type-examination certificates and approvals for cybersecurity requirements issued under other harmonisation legislation cease to be valid, unless they expire earlier or that legislation says otherwise</td><td>Art 69(1)</td><td>Upcoming</td></tr>
    <tr><td>11 September 2028</td><td>Commission report on the effectiveness of the Single Reporting Platform</td><td>Art 70(2)</td><td>Upcoming</td></tr>
    <tr><td>11 December 2030</td><td>First evaluation and review of the Regulation, then every four years</td><td>Art 70(1)</td><td>Upcoming</td></tr>
  </tbody>
</table>

<p>Two things are deliberately missing. The dates on which harmonised standards will be delivered and cited in the Official Journal have moved during 2026 and are set by Commission decisions rather than by the Regulation; we have not verified the current deadlines against a primary text, so they are not in the table. And whether the Article 14(9) delegated act was adopted on time is not stated on the Commission's CRA page; the table records only the legal deadline.</p>

<h2>11 June 2026: notified bodies</h2>

<p>Chapter IV is the machinery for third-party conformity assessment: how member states designate notifying authorities, what a conformity assessment body must demonstrate to be notified, and how notified bodies operate. It applied eighteen months ahead of the rest so that bodies would exist before products needed them.</p>

<p><strong>Who it affects:</strong> any team whose product is an important product in Class II, a critical product, or a Class I product assessed without fully applied harmonised standards. Those routes need a notified body, and a notified body's queue is finite.</p>

<p><strong>What should be done by now:</strong> every product classified by core functionality against Annex III and IV, using the technical descriptions in Implementing Regulation (EU) 2025/2392. If anything is Class II or critical, a notified body identified and a first conversation held. Learning in late 2027 that your product needs third-party assessment is the most expensive way to discover the classification.</p>

<h2>11 September 2026: the CRA reporting deadline</h2>

<p>This is the date most teams missed in planning. Article 71(2) makes Article 14 apply fifteen months before the rest, and Article 69(3) makes it apply to products already on the market. A device you shipped in 2021 and still sell, or merely still have in the field, is in scope for reporting today.</p>

<p>From that day, a manufacturer that becomes aware of an actively exploited vulnerability or a severe incident must send an early warning within 24 hours, a notification within 72 hours, and a final report later &mdash; to the coordinating CSIRT and ENISA simultaneously, through the <a href="/posts/enisa-single-reporting-platform-walkthrough/">ENISA Single Reporting Platform</a>.</p>

<p><strong>What should be done by now:</strong></p>

<ul>
  <li>A published vulnerability intake route and a named on-call triage owner with a backup.</li>
  <li>A written definition of &ldquo;actively exploited&rdquo; your triage owner applies without a meeting.</li>
  <li>Your coordinating CSIRT identified &mdash; the member state of main establishment, or for non-EU manufacturers the Article 14(7) fallback order.</li>
  <li>Named people who know how to register and file on the platform, with personal EU Login accounts and multi-factor authentication set up.</li>
  <li>A component inventory good enough to answer &ldquo;which SKUs and firmware versions contain this library&rdquo; within hours. The <a href="/posts/sbom-for-embedded-firmware/">SBOM for embedded firmware</a> post covers getting there.</li>
</ul>

<p>If none of this exists yet, the obligation is still live. Start with the intake route and the on-call name; they cost a day.</p>

<h2>11 December 2027: the Cyber Resilience Act's 2027 full-application date</h2>

<p>From this date a product with digital elements placed on the EU market must meet the Annex I essential requirements, carry an EU declaration of conformity and the CE marking, and be backed by technical documentation, a documented risk assessment and a declared support period. The key distinction is <em>placed on the market</em>, which Article 3 defines as the first making available on the Union market. Recital 38 makes clear that this works per unit, not per product line: the requirements &ldquo;apply to each individual product with digital elements when placed on the market, irrespective of whether the product with digital elements is manufactured as an individual unit or in series.&rdquo;</p>

<p>Article 69(2) is the transitional rule: products placed on the market before 11 December 2027 are subject to the Regulation only if they undergo a <em>substantial modification</em> from that date &mdash; a change that affects compliance with the Annex I Part I requirements or alters the intended purpose the product was assessed for. A firmware release that adds a new network-facing service is a candidate. A bug-fix update is the kind of change the Regulation expects you to keep shipping.</p>

<p><strong>What should be done by then, working backwards:</strong></p>

<table>
  <thead>
    <tr><th>By</th><th>Firmware-team deliverable</th></tr>
  </thead>
  <tbody>
    <tr><td>Now (late 2026)</td><td>Reporting runbook live; product classification done; support period decided per SKU and checked against component vendor support dates</td></tr>
    <tr><td>Early 2027</td><td>Gap assessment of each product against Annex I Part I, item by item; designs that need hardware changes (debug lockdown, secure boot, update path) identified while there is still a board spin left before December</td></tr>
    <tr><td>Mid 2027</td><td>Annex I Part II process running for real: CVD policy, SBOM per release, regular security testing, public advisories for fixed vulnerabilities</td></tr>
    <tr><td>Before the first unit ships after 11 Dec 2027</td><td>Risk assessment and technical documentation complete; conformity assessment done (self or notified body); declaration of conformity signed; CE marking and support-period end date on the product, packaging or point of sale</td></tr>
  </tbody>
</table>

<p>The item-level version of that list is the <a href="/cra-checklist/">Cyber Resilience Act compliance checklist</a>.</p>

<h2>Harmonised standards: the date that isn't fixed</h2>

<p>The CRA lets a Class I important product be self-assessed only if the manufacturer fully applies harmonised standards, common specifications or a European cybersecurity certification scheme at assurance level &lsquo;substantial&rsquo; (Article 32(2)). For default-category products, harmonised standards are optional but give a presumption of conformity. Either way, the standards' timetable matters as much as the Regulation's.</p>

<p>What is verifiable: CEN, CENELEC and ETSI accepted the standardisation request on 3 April 2025 and committed to deliver &ldquo;at least one year before the CRA enters into application.&rdquo; A standard only creates a presumption of conformity once its reference is published in the Official Journal, so track the citation, not the delivery. In the meantime, the nearest existing standards are the practical evidence base: <a href="/posts/en-18031-red-cybersecurity-firmware/">EN 18031 for radio equipment</a>, <a href="/posts/iec-62443-4-1-4-2-device-firmware/">IEC 62443-4-1 and 4-2 for industrial devices</a>, and the comparison in <a href="/posts/en-303-645-vs-en-18031-vs-cra/">EN 303 645 vs EN 18031 vs the CRA</a>.</p>

<h2>Where teams get the timeline wrong</h2>

<ul>
  <li><strong>&ldquo;We have until December 2027.&rdquo;</strong> For design and documentation, yes. For reporting, no: Article 14 has applied since 11 September 2026, including to the installed base.</li>
  <li><strong>&ldquo;Products launched before 2027 are grandfathered.&rdquo;</strong> Units of a product line placed on the market from 11 December 2027 must comply, even if the first unit shipped years earlier (recital 38). Article 69(2) protects units already placed, not the design.</li>
  <li><strong>&ldquo;We'll wait for the standards.&rdquo;</strong> If the standard you need is not cited in time, a Class I product loses the self-assessment route and needs a notified body &mdash; the slowest path, starting late.</li>
  <li><strong>&ldquo;The support period starts in 2027.&rdquo;</strong> It starts when each product is placed on the market and must be at least five years unless the expected use time is shorter (Article 13(8)). Vendor end-of-life dates for the MCU and radio stack need to sit inside it.</li>
</ul>
`;
