import type { PostMeta } from "../posts";

// Legal duties: Art 3, 14, 15, 16, 64(10) of Reg (EU) 2024/2847 (EUR-Lex text).
// Platform behaviour: ENISA SRP launch notice (11 Sep 2026) and SRP FAQ (updated 17 Nov 2026).
const CRA = "https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng";
const SRP_FAQ =
  "https://www.enisa.europa.eu/topics/product-security/single-reporting-platform-srp/frequently-asked-questions";

export const meta: PostMeta = {
  slug: "enisa-single-reporting-platform-walkthrough",
  title: "ENISA Single Reporting Platform: CRA Article 14 Reporting, Step by Step",
  excerpt:
    "How CRA vulnerability reporting works on ENISA's Single Reporting Platform: what triggers it, the 24h/72h/final-report clocks, which CSIRT, and a runbook.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Compliance",
  faq: [
    {
      q: "Do I report to ENISA or to my national CSIRT?",
      a: "Both, with one submission. Article 14(7) requires the notification to go through the Single Reporting Platform using the electronic end-point of the CSIRT designated as coordinator in the member state of your main establishment, and it is simultaneously accessible to ENISA. ENISA's FAQ confirms only one notification is needed per actively exploited vulnerability or severe incident, even with several EU subsidiaries or a non-EU parent.",
    },
    {
      q: "What counts as an 'actively exploited vulnerability'?",
      a: "Article 3 defines it as a vulnerability for which there is reliable evidence that a malicious actor has exploited it in a system without permission of the system owner. A researcher's proof of concept or a CVE with a public exploit is not, on its own, evidence of malicious exploitation; telemetry, a customer compromise or a credible threat-intelligence report can be.",
    },
    {
      q: "What if I don't have the facts yet at the 24-hour mark?",
      a: "File anyway. The early warning only has to flag the actively exploited vulnerability and, where applicable, the member states where you know the product is available. The 72-hour notification carries the general information available at that point, and the final report the full description. The clocks run from awareness, not from completed analysis.",
    },
    {
      q: "Does the Single Reporting Platform have an API?",
      a: "No. ENISA's FAQ states that no Application Programming Interface will be provided at the initial release, so notifications are entered through the web portal by a named Assigned Representative using EU Login.",
    },
    {
      q: "Are small companies fined for missing the 24-hour deadline?",
      a: "No administrative fine applies to microenterprises and small enterprises for missing the 24-hour early-warning deadline for either vulnerabilities or incidents (Article 64(10)(a)). The 72-hour notification, final report and user-information duties still apply, as does the 24-hour duty itself.",
    },
    {
      q: "Can I stop my notification spreading to other member states while I patch?",
      a: "You can ask. Article 16(2) lets the coordinating CSIRT delay dissemination to other member states' CSIRTs in exceptional circumstances, on justified cybersecurity grounds and for no longer than strictly necessary, in particular at the manufacturer's request and in light of the sensitivity you indicate in the notification. It is the CSIRT's decision, not yours.",
    },
  ],
};

export const body = `
<p>ENISA's <strong>Single Reporting Platform</strong> (SRP) is the portal through which manufacturers meet their Cyber Resilience Act reporting duty. Since <strong>11 September 2026</strong>, Article 14 of <a href="${CRA}">Regulation (EU) 2024/2847</a> requires a manufacturer that becomes aware of an actively exploited vulnerability in its product, or a severe incident affecting the product's security, to file an early warning within 24 hours, a notification within 72 hours, and a final report later. One submission on the SRP reaches both the CSIRT designated as coordinator for your member state and ENISA.</p>

<p>This walkthrough covers what triggers a report, what each stage must contain, how the platform's accounts and roles work according to what ENISA has published, and an internal runbook that gets a firmware team from &ldquo;report received&rdquo; to &ldquo;early warning filed&rdquo; inside the window. For where reporting sits in the wider Regulation, see the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Cyber Resilience Act compliance guide</a>.</p>

<h2>What is public about the platform, and what isn't</h2>

<p>ENISA announced the platform's &ldquo;initial operating capability&rdquo; on 11 September 2026, at <a href="https://portal.cra-srp.enisa.europa.eu/">portal.cra-srp.enisa.europa.eu</a>. It publishes an <a href="${SRP_FAQ}">SRP FAQ</a> (updated 17 November 2026 at the time of writing), a factsheet, user guidance, an Assigned Representative user manual, a field glossary and a video tutorial. Everything below about the platform's behaviour comes from those pages. What ENISA has <em>not</em> described publicly in the FAQ: how attachments are handled, whether information is marked with TLP-style labels, and any test or sandbox environment. Treat anything you read elsewhere on those points as unconfirmed.</p>

<p>Points the FAQ states directly, and that should shape your preparation:</p>

<ul>
  <li><strong>Only mandatory reporting is live.</strong> The SRP &ldquo;has not yet implemented the voluntary reporting functionality&rdquo; under Article 15; voluntary reports of vulnerabilities, threats and near misses are planned for a later phase.</li>
  <li><strong>English only.</strong> &ldquo;Since its launch, the platform is available in English only.&rdquo;</li>
  <li><strong>No API.</strong> &ldquo;No Application Programming Interface (API) will be provided at the initial release of the SRP.&rdquo; Everything is typed into the web interface by a person.</li>
  <li><strong>The 72-hour countdown is displayed wrongly.</strong> The FAQ notes that the 72-hour counter currently shows a due time 48 hours after you submit the early warning, not 72 hours after awareness, and that a later release will calculate from the awareness date. The legal deadline is the one in Article 14, not the one on screen.</li>
</ul>

<h2>What triggers a CRA report</h2>

<p>Two events, defined in the Regulation, and nothing else is mandatory:</p>

<table>
  <thead>
    <tr><th>Trigger</th><th>Definition</th><th>Legal basis</th></tr>
  </thead>
  <tbody>
    <tr><td>Actively exploited vulnerability</td><td>&ldquo;a vulnerability for which there is reliable evidence that a malicious actor has exploited it in a system without permission of the system owner&rdquo;</td><td>Art 3; Art 14(1)</td></tr>
    <tr><td>Severe incident having an impact on the security of the product</td><td>An incident that negatively affects, or could affect, the product's ability to protect the availability, authenticity, integrity or confidentiality of sensitive or important data or functions; or that has led or could lead to malicious code being introduced or executed in the product or in a user's network and information systems</td><td>Art 14(3), (5)</td></tr>
  </tbody>
</table>

<p>Three cases that commonly confuse triage:</p>

<ul>
  <li><strong>A researcher reports a remote code execution bug with a working proof of concept.</strong> Serious, and a coordinated disclosure case under your Annex I Part II policy &mdash; but on those facts alone there is no evidence of malicious exploitation, so no Article 14 report yet. Re-evaluate the moment exploitation is seen.</li>
  <li><strong>A customer's device fleet is found running a cryptominer that got in through your web UI's authentication bypass.</strong> That is an actively exploited vulnerability. The 24-hour clock runs from when the manufacturer became aware of it, not from when the root cause was confirmed.</li>
  <li><strong>Your firmware signing key is exposed through a compromised build server.</strong> Even before any malicious image is found in the field, this is capable of leading to malicious code being executed on the product &mdash; a severe incident under Article 14(5)(b).</li>
</ul>

<h2>The three reports and what each must contain</h2>

<table>
  <thead>
    <tr><th>Stage</th><th>Deadline</th><th>Actively exploited vulnerability (Art 14(2))</th><th>Severe incident (Art 14(4))</th></tr>
  </thead>
  <tbody>
    <tr><td>Early warning</td><td>Without undue delay, and within 24 hours of becoming aware</td><td>The vulnerability; where applicable, the member states where you know the product has been made available</td><td>The incident; at least whether it is suspected of being caused by unlawful or malicious acts; where applicable, the member states concerned</td></tr>
    <tr><td>Notification</td><td>Without undue delay, and within 72 hours of becoming aware</td><td>General information about the product, the general nature of the exploit and the vulnerability, corrective or mitigating measures taken and those users can take; how sensitive you consider the information</td><td>Nature of the incident, an initial assessment, corrective or mitigating measures taken and those users can take; sensitivity</td></tr>
    <tr><td>Final report</td><td>Vulnerability: no later than 14 days after a corrective or mitigating measure is available. Incident: within one month after the 72-hour notification</td><td>Description including severity and impact; where available, information on the malicious actor; details of the security update or other corrective measures</td><td>Detailed description including severity and impact; type of threat or root cause; applied and ongoing mitigation measures</td></tr>
  </tbody>
</table>

<p>Each later stage is required &ldquo;unless the relevant information has already been provided&rdquo; &mdash; if your 24-hour early warning already contains everything the 72-hour notification needs, the Regulation does not demand a duplicate. The coordinating CSIRT can also ask for an <strong>intermediate report</strong> on status updates at any point (Art 14(6)).</p>

<p>Two details are easy to miss. The vulnerability final report runs from when a fix or mitigation is <em>available</em>, so if the fix takes four months, the final report is due fourteen days after month four, not fourteen days after the 72-hour notification. And the &ldquo;sensitivity&rdquo; you indicate matters: under Article 16(2) it is one of the things the CSIRT weighs when deciding whether to delay passing your notification to other member states' CSIRTs.</p>

<h2>Which CSIRT is your coordinator</h2>

<p>You file through the end-point of the CSIRT designated as coordinator in the member state of your <strong>main establishment</strong> in the Union. Article 14(7) defines that as where decisions related to the cybersecurity of your products are predominantly taken; if that cannot be determined, the member state where you have the establishment with the most employees in the Union.</p>

<p>A manufacturer with no main establishment in the Union uses the first of these that applies, based on the information available to it:</p>

<ol>
  <li>the member state of the authorised representative acting for the highest number of your products;</li>
  <li>else the member state of the importer placing the highest number of your products on the market;</li>
  <li>else the member state of the distributor making the highest number of your products available;</li>
  <li>else the member state where the highest number of your users are located.</li>
</ol>

<p>ENISA's FAQ warns that if you select the wrong coordinator, &ldquo;the notification may be invalidated and will need to be resubmitted to the correct CDaC&rdquo; (CSIRT designated as coordinator). Work this out before you need it and write the answer in the runbook.</p>

<p>After you submit, the coordinating CSIRT disseminates the notification through the platform to the CSIRTs of every member state where you indicated the product is available (Art 16(2)). That is why the early warning asks which member states you sell into.</p>

<h2>Accounts and roles on the SRP</h2>

<p>According to ENISA's FAQ, the platform works through <strong>Assigned Representatives</strong> (ARs) acting for a manufacturer:</p>

<ul>
  <li>Each AR needs a personal <strong>EU Login</strong> account with multi-factor authentication. Accounts are personal; do not share one.</li>
  <li>A manufacturer has one <strong>Primary AR</strong> and up to 20 <strong>Secondary ARs</strong>. The Primary AR registers, selects the coordinating CSIRT and creates the manufacturer association; Secondary ARs join on the Primary's invitation, which the Primary can send only once verified.</li>
  <li>Verification runs in parallel with reporting: an AR whose manufacturer association is not yet verified may still submit up to 20 notifications. ENISA advises manufacturers to &ldquo;register and initiate the validation process only when they need to submit a notification&rdquo;.</li>
  <li>Drafts are stored in the individual AR's account and are not visible to other ARs; submitted notifications are visible to the manufacturer's other ARs.</li>
</ul>

<p>The practical reading: you are not expected to pre-register on the SRP, but you should have EU Login accounts with MFA already set up for the people who will file, the AR user manual read, and the manufacturer details (legal name, main establishment, coordinating CSIRT) written down. And because drafts are private to one AR, the person who starts a report should be the person who submits it &mdash; a hand-over at shift change means re-entering it.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> &mdash; If you have registered as an Assigned Representative or filed a notification on the SRP, describe it: how long EU Login + registration took, which screens or fields slowed you down, and anything the AR manual did not prepare you for. Only first-hand detail; leave this out if you have not used the platform.</blockquote>

<h2>Telling your users</h2>

<p>Reporting to authorities is half of Article 14. Under Article 14(8), once you are aware of an actively exploited vulnerability or severe incident, you must inform the impacted users &mdash; and where appropriate all users &mdash; and, where necessary, tell them what risk-mitigation and corrective measures they can deploy, where appropriate in a structured, machine-readable format that is easily processed automatically. If you do not inform users in a timely manner, the notified CSIRTs may do it themselves.</p>

<p>For a device maker this means the customer notification path has to exist before the incident: a security advisory page, a mailing list or customer-portal channel for B2B customers, and ideally machine-readable advisories (CSAF is the common format) that integrators can consume. It also interacts with Annex I Part II, point 4: once a fix is available you must publicly disclose information about the fixed vulnerability anyway.</p>

<h2>A practical internal runbook</h2>

<p>The legal text gives you deadlines. This is one way to meet them with a small firmware organisation. Times are measured from awareness.</p>

<table>
  <thead>
    <tr><th>When</th><th>Step</th><th>Owner</th></tr>
  </thead>
  <tbody>
    <tr><td>Hour 0</td><td>Report lands in the published security intake (security address, web form, support escalation). Auto-acknowledge, open a ticket, page the triage owner. Record the awareness timestamp; it is the one the regulator will use.</td><td>Intake / on-call</td></tr>
    <tr><td>Hours 0&ndash;6</td><td>Triage against the written decision rule: is there reliable evidence of malicious exploitation, or does the event meet the Art 14(5) severity test? Identify affected products and firmware versions from the SBOM.</td><td>Triage owner + product firmware lead</td></tr>
    <tr><td>Hours 6&ndash;12</td><td>Decision to report, taken by the named approver. List the member states where the affected products are sold. Choose the sensitivity level and decide whether to request delayed dissemination.</td><td>Approver (and legal, if available)</td></tr>
    <tr><td>Hours 12&ndash;20</td><td>Assigned Representative logs in via EU Login, registers or confirms the manufacturer association, drafts and submits the early warning to the pre-determined coordinating CSIRT. Leave a margin; do not file at hour 23.</td><td>AR</td></tr>
    <tr><td>Hours 24&ndash;72</td><td>Gather the 72-hour content: product details, nature of the exploit, measures taken, mitigations users can apply. File the notification. Start the user communication under Art 14(8).</td><td>AR + firmware lead + customer comms</td></tr>
    <tr><td>Until a fix exists</td><td>Develop the fix or mitigation. Answer any intermediate-report request from the CSIRT. Keep a log of what was known when.</td><td>Firmware team</td></tr>
    <tr><td>Fix available + 14 days (vulnerability) / 72-hour notification + 1 month (incident)</td><td>File the final report. Publish the advisory for the fixed vulnerability (Annex I Part II, point 4). Feed root cause back into the risk assessment.</td><td>AR + firmware lead</td></tr>
  </tbody>
</table>

<p>Everything that makes that table survivable has to be done in advance: the intake route, the decision rule, the coordinating-CSIRT answer, EU Login accounts with MFA for at least two people, and a component inventory that turns &ldquo;is libfoo 1.2 in our products&rdquo; into a minutes-long query. That last one is what <a href="/posts/sbom-for-embedded-firmware/">an SBOM for embedded firmware</a> is for. The <a href="/cra-checklist/">CRA compliance checklist</a> covers the Annex I Part II process items that sit around this runbook, and the <a href="/posts/cyber-resilience-act-timeline/">CRA timeline</a> shows why reporting arrived fifteen months before the rest.</p>

<h2>Fines and the small-company derogation</h2>

<p>Article 14 obligations fall under the top penalty tier in Article 64(2): up to EUR 15,000,000 or 2.5% of total worldwide annual turnover, whichever is higher. Article 64(10)(a) exempts microenterprises and small enterprises from administrative fines for missing the 24-hour early-warning deadline only &mdash; not the 72-hour notification, not the final report, and not the duty to inform users. Open-source software stewards, who carry a reduced form of the reporting duty under Article 24(3), are exempt from fines altogether.</p>
`;
