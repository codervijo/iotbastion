import type { PostMeta } from "../posts";

// Primary source for every article/annex citation below.
const CRA = "https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng";

export const meta: PostMeta = {
  slug: "eu-cra-what-every-embedded-engineer-should-know",
  title: "Cyber Resilience Act (CRA) Compliance: An Embedded Engineer's Guide",
  excerpt:
    "What the EU Cyber Resilience Act asks of connected-device makers: scope, product classes, Annex I, Article 13 and 14 duties, fines and the key dates.",
  date: "May 5, 2026",
  dateISO: "2026-05-05",
  // Revised in 95c551e (2026-09-19): citations verified, retitled for Article 14 going live.
  // Revised 2026-12-07 (v2.F): retargeted as the CRA hub; scope, classes, Annex I,
  // Art 13/24, penalties added, each verified against the EUR-Lex text of Reg (EU) 2024/2847.
  updated: "December 7, 2026",
  updatedISO: "2026-12-07",
  pillar: "Compliance",
  faq: [
    {
      q: "Does the CRA apply to products I shipped before 11 December 2027?",
      a: "Mostly no, with one important exception. Under Article 69(2), products placed on the market before 11 December 2027 are only subject to the Regulation if they undergo a substantial modification from that date. But Article 69(3) makes the Article 14 reporting obligations apply to all in-scope products placed on the market before 11 December 2027, and Article 14 has applied since 11 September 2026. An actively exploited vulnerability in a device you shipped in 2022 is reportable today.",
    },
    {
      q: "Is my microcontroller-based product an 'important product' under Annex III?",
      a: "Only if its core functionality matches an Annex III category. Microcontrollers with security-related functionalities are themselves Class I, and tamper-resistant microcontrollers are Class II, but Article 7(1) says integrating such a component does not by itself make the product it goes into an important product. A smart thermostat built on a secure MCU is classified by what the thermostat does, not by its MCU. The technical descriptions of each category are in Commission Implementing Regulation (EU) 2025/2392.",
    },
    {
      q: "Can I self-assess CRA conformity, or do I need a notified body?",
      a: "Default-category products can use internal control (module A) under Article 32(1). Class I important products can also self-assess, but only if you fully apply harmonised standards, common specifications or a European cybersecurity certification scheme at assurance level 'substantial'; otherwise Article 32(2) requires a third-party procedure. Class II products always need a third-party procedure (Article 32(3)), and Annex IV critical products need certification or a Class II route (Article 32(4)).",
    },
    {
      q: "What are the fines for CRA non-compliance?",
      a: "Article 64(2): breaching the Annex I essential requirements or the Article 13 and 14 obligations can cost up to EUR 15 million or 2.5% of total worldwide annual turnover, whichever is higher. Other operator obligations go up to EUR 10 million or 2%, and supplying incorrect or misleading information to authorities up to EUR 5 million or 1%. Microenterprises and small enterprises are not fined for missing the 24-hour early-warning deadline, and open-source software stewards are not fined at all (Article 64(10)).",
    },
    {
      q: "Does the CRA apply to medical devices or vehicle ECUs?",
      a: "No. Article 2(2) excludes products covered by the Medical Devices Regulation (EU) 2017/745, the In Vitro Diagnostic Regulation (EU) 2017/746 and the vehicle type-approval Regulation (EU) 2019/2144. Products certified under the aviation Regulation (EU) 2018/1139, marine equipment under Directive 2014/90/EU, identical spare parts, and products made exclusively for national security or defence are also out of scope.",
    },
    {
      q: "Does the CRA apply to the open-source code in my firmware?",
      a: "Your obligations cover the whole product, including every open-source component you ship: Article 13(5) requires due diligence when integrating third-party and open-source components, and Article 13(6) requires you to report vulnerabilities you find in a component to whoever maintains it. The open-source project itself is only in scope if it is made available in the course of a commercial activity; foundations that steward open source for commercial use fall under the lighter Article 24 regime.",
    },
  ],
};

export const body = `
<p>The <strong>Cyber Resilience Act</strong> &mdash; <a href="${CRA}">Regulation (EU) 2024/2847</a> &mdash; is the EU law that makes cybersecurity a condition of selling hardware and software in the single market. It applies to &ldquo;products with digital elements&rdquo; that can connect to a device or network, which covers nearly every connected embedded product. <strong>CRA compliance</strong> means meeting the Annex I essential requirements, running a vulnerability-handling process for a support period of at least five years, passing the right conformity assessment, CE-marking the product &mdash; and reporting actively exploited vulnerabilities within 24 hours. The reporting duty has applied since <strong>11 September 2026</strong>; everything else applies from <strong>11 December 2027</strong>.</p>

<p>This page is the map. Each section summarises one part of the Regulation from the firmware side and links to the page on this site that goes deep on it.</p>

<p>There are two dates in the Cyber Resilience Act and most teams have only internalised the second one. Full conformity &mdash; the essential requirements, the conformity assessment, the CE marking on products with digital elements &mdash; applies from <strong>11 December 2027</strong>. That is the date in the slide deck.</p>

<p>The date that already changed your week is <strong>11 September 2026</strong>. The reporting obligations under Article 14 went live that day, and they are in force now. Reporting does not require a conformity assessment, a notified body, or a redesign. It requires you to notice an actively exploited vulnerability in your own product and tell two authorities about it within one day. Almost nobody is staffed for that, and it landed fifteen months ahead of the regime everyone is planning for. The full sequence of dates, including the ones already behind us, is in the <a href="/posts/cyber-resilience-act-timeline/">Cyber Resilience Act timeline</a>.</p>

<h2>What the Cyber Resilience Act covers &mdash; and what it doesn't</h2>

<p>Article 2(1) sets the scope in one sentence: products with digital elements made available on the market &ldquo;the intended purpose or reasonably foreseeable use of which includes a direct or indirect logical or physical data connection to a device or network.&rdquo; Article 3 defines a product with digital elements as a software or hardware product <em>and its remote data processing solutions</em>, including components placed on the market separately. Two consequences matter for embedded teams:</p>

<ul>
  <li><strong>&ldquo;Indirect&rdquo; and &ldquo;physical&rdquo; are doing real work.</strong> A device that only ever talks to a gateway over a serial link still has a data connection. Being off the internet is not an exemption.</li>
  <li><strong>Your cloud backend can be in scope.</strong> Remote data processing is part of the product when it is designed by you (or under your responsibility) and the product cannot perform one of its functions without it. The companion app and the provisioning service usually qualify.</li>
</ul>

<p>The exclusions are narrow and sector-based. Article 2 carves out products already regulated by:</p>

<table>
  <thead>
    <tr><th>Excluded</th><th>Legal basis</th><th>Typical embedded example</th></tr>
  </thead>
  <tbody>
    <tr><td>Medical devices and in vitro diagnostics</td><td>Art 2(2): Reg (EU) 2017/745, 2017/746</td><td>Insulin pump, diagnostic analyser</td></tr>
    <tr><td>Motor vehicles, their systems and components</td><td>Art 2(2): Reg (EU) 2019/2144</td><td>Automotive ECU (covered instead by UN R155 type approval)</td></tr>
    <tr><td>Certified aviation products</td><td>Art 2(3): Reg (EU) 2018/1139</td><td>Avionics LRU</td></tr>
    <tr><td>Marine equipment</td><td>Art 2(4): Directive 2014/90/EU</td><td>Shipborne navigation equipment</td></tr>
    <tr><td>Identical spare parts</td><td>Art 2(6)</td><td>Replacement board built to the original specification</td></tr>
    <tr><td>National security / defence / classified</td><td>Art 2(7)</td><td>Products developed or modified exclusively for those purposes</td></tr>
  </tbody>
</table>

<p>Industrial controllers, gateways, smart-home devices, wearables outside the medical regulations, routers, consumer IoT and the firmware that runs them are all in. If you sell a component separately &mdash; a radio module with its own firmware, a software stack &mdash; that component is a product with digital elements in its own right.</p>

<h2>Product classes and conformity assessment routes</h2>

<p>The CRA sorts products into four tiers by the function they perform, and the tier decides who gets to declare conformity. Classification follows the product's <em>core functionality</em>, and the Commission has published the technical description of every category in <a href="https://eur-lex.europa.eu/eli/reg_impl/2025/2392/oj/eng">Implementing Regulation (EU) 2025/2392</a>.</p>

<table>
  <thead>
    <tr><th>Tier</th><th>Where listed</th><th>Embedded-relevant examples</th><th>Conformity route (Art 32)</th></tr>
  </thead>
  <tbody>
    <tr><td>Default</td><td>Anything not in Annex III or IV</td><td>Most sensors, industrial I/O, appliances, many gateways</td><td>Internal control (module A) &mdash; self-assessment</td></tr>
    <tr><td>Important, Class I</td><td>Annex III, Class I (Art 7)</td><td>Boot managers; operating systems; routers, modems and switches; microcontrollers and microprocessors with security-related functionalities; smart-home products with security functions (door locks, cameras, alarms); connected toys with social or tracking features; health-monitoring wearables outside the MDR</td><td>Module A <em>only</em> if harmonised standards, common specifications or a certification scheme at &lsquo;substantial&rsquo; are fully applied; otherwise EU-type examination (B+C) or full quality assurance (H)</td></tr>
    <tr><td>Important, Class II</td><td>Annex III, Class II (Art 7)</td><td>Tamper-resistant microcontrollers and microprocessors; firewalls and IDS/IPS; hypervisors and container runtimes</td><td>Third party: B+C, H, or a certification scheme at &lsquo;substantial&rsquo;</td></tr>
    <tr><td>Critical</td><td>Annex IV (Art 8)</td><td>Hardware devices with security boxes; smart meter gateways; smartcards and secure elements</td><td>European cybersecurity certification where a delegated act requires it; otherwise a Class II route</td></tr>
  </tbody>
</table>

<p>The trap is reading the component list as if it applied to the product. Article 7(1) is explicit: integrating a product that has the core functionality of an Annex III category &ldquo;shall not in itself render the product in which it is integrated subject to&rdquo; the stricter procedures. A smart plug built on a secure MCU is a default-category smart plug. The MCU vendor is the one with the Class I problem.</p>

<p>Firmware teams should also read the boot manager and operating system entries carefully. If you sell a bootloader or an RTOS as a product in its own right, you are the manufacturer of a Class I product. If those components are internal to your device, they are part of a product classified by what the device does.</p>

<p>Harmonised standards are what make the Class I self-assessment route usable, and they are still being written under the Commission's standardisation request to CEN, CENELEC and ETSI. Until they are cited in the Official Journal, existing standards are the best evidence available: <a href="/posts/en-18031-red-cybersecurity-firmware/">EN 18031 under the Radio Equipment Directive</a> is the nearest relative for wireless products, <a href="/posts/iec-62443-4-1-4-2-device-firmware/">IEC 62443-4-1 and 4-2</a> map well onto both Annex I parts for industrial devices, and <a href="/posts/en-303-645-vs-en-18031-vs-cra/">EN 303 645 vs EN 18031 vs the CRA</a> shows where each one stops.</p>

<h2>CRA requirements: the Annex I essentials</h2>

<p>Annex I is the technical heart of the Regulation, and it splits into two parts that engineers tend to read unevenly. Part I is product properties &mdash; the things you design in. Part II is vulnerability handling &mdash; the process you run for the life of the product.</p>

<h3>Part I &mdash; product properties</h3>

<p>Point (1) sets the principle: products must be designed, developed and produced to ensure &ldquo;an appropriate level of cybersecurity based on the risks.&rdquo; Point (2) then lists thirteen properties, each applied &ldquo;on the basis of the cybersecurity risk assessment&rdquo; and &ldquo;where applicable&rdquo;. In firmware terms:</p>

<ul>
  <li><strong>(a)</strong> no known exploitable vulnerabilities at the moment of placing on the market &mdash; which presupposes you know what is in the image;</li>
  <li><strong>(b)</strong> secure by default configuration, with a way to reset to the original state &mdash; no shared default credentials;</li>
  <li><strong>(c)</strong> vulnerabilities addressable through security updates, including automatic updates enabled by default with an opt-out, where applicable;</li>
  <li><strong>(d)</strong> protection from unauthorised access &mdash; authentication on every interface that matters, including the debug and service ones;</li>
  <li><strong>(e)</strong> and <strong>(f)</strong> confidentiality and integrity of stored and transmitted data, commands, programs and configuration &mdash; signed firmware and authenticated configuration live here;</li>
  <li><strong>(g)</strong> data minimisation;</li>
  <li><strong>(h)</strong> and <strong>(i)</strong> availability of essential functions, including resilience against denial of service, and not degrading other devices or networks;</li>
  <li><strong>(j)</strong> limited attack surface, including external interfaces &mdash; the clause that should make you look hard at what JTAG and UART expose on a production unit;</li>
  <li><strong>(k)</strong> exploitation mitigation mechanisms;</li>
  <li><strong>(l)</strong> security-relevant logging and monitoring, with a user opt-out;</li>
  <li><strong>(m)</strong> secure, permanent removal of all data and settings by the user.</li>
</ul>

<h3>Part II &mdash; vulnerability handling</h3>

<p>Part II is what determines whether you can meet a 24-hour clock at all. Manufacturers must:</p>

<ul>
  <li><strong>Know what is in the product.</strong> Identify and document vulnerabilities and components, <em>&ldquo;including by drawing up a software bill of materials in a commonly used and machine-readable format covering at the very least the top-level dependencies of the products&rdquo;</em> (Part II, point 1). How to produce one for a firmware image is in <a href="/posts/sbom-for-embedded-firmware/">SBOM for embedded firmware</a>.</li>
  <li><strong>Remediate without delay</strong>, including by security updates which, where technically feasible, are delivered separately from functionality updates (point 2).</li>
  <li><strong>Test and review regularly</strong> &mdash; not once at certification (point 3).</li>
  <li><strong>Disclose fixed vulnerabilities publicly</strong> once an update is available: description, affected products, impact, severity and remediation (point 4).</li>
  <li><strong>Have and enforce a coordinated vulnerability disclosure policy</strong> (point 5), and <strong>publish a contact address</strong> for reporting vulnerabilities (point 6).</li>
  <li><strong>Distribute updates securely</strong>, automatically where applicable for security updates (point 7).</li>
  <li><strong>Disseminate security updates without delay and free of charge</strong>, unless otherwise agreed with a business user for a tailor-made product, with advisory messages to users (point 8).</li>
</ul>

<p>The SBOM requirement is the load-bearing one for reporting speed. When a CVE lands against a compression library, the question is &ldquo;are we affected, in which SKUs, at which firmware versions.&rdquo; Without a component inventory that answer takes days. With one it takes minutes. Treating the SBOM as an audit artifact rather than an operational index is the most common way teams satisfy the letter and miss the point.</p>

<p>Every Annex I item, Part I and Part II, is turned into a checkable list on the <a href="/cra-checklist/">Cyber Resilience Act compliance checklist</a>.</p>

<h2>Manufacturer obligations under Article 13</h2>

<p>Annex I says what the product must be. <a href="${CRA}">Article 13</a> says what the manufacturer must do, and much of it is paperwork with a long tail:</p>

<ul>
  <li><strong>Cybersecurity risk assessment</strong> (13(2)&ndash;(4)) &mdash; documented, used through planning, design, production and maintenance, updated during the support period, and included in the technical documentation. It is also how you justify every &ldquo;where applicable&rdquo; in Annex I Part I.</li>
  <li><strong>Due diligence on third-party components</strong> (13(5)), including open source, and <strong>reporting vulnerabilities you find in a component</strong> to whoever maintains it (13(6)).</li>
  <li><strong>A support period</strong> (13(8)) reflecting how long the product is expected to be in use, and at least five years unless the expected use time is shorter. The end date, at least month and year, must be clear at the time of purchase (13(19)).</li>
  <li><strong>Keep each security update available</strong> for at least 10 years after issue or for the rest of the support period, whichever is longer (13(9)).</li>
  <li><strong>Technical documentation</strong> per Article 31 and Annex VII, a conformity assessment per Article 32, an EU declaration of conformity and the CE marking (13(12)); keep the documentation and declaration for at least 10 years or the support period, whichever is longer (13(13)).</li>
  <li><strong>A single point of contact</strong> for users, including for vulnerability reports, that is not limited to automated tools (13(17)), and the Annex II user information shipped with the product (13(18)).</li>
</ul>

<h2>What bites firmware specifically</h2>

<p>Three provisions land harder on embedded products than on software:</p>

<p><strong>The support period.</strong> Article 13(8) puts it plainly: the support period shall be at least five years, and where the product is expected to be in use for less than five years, the support period corresponds to that expected use time. For a device with a ten-year field life, whose main MCU goes end-of-life in year three and whose radio module vendor stops publishing patches in year four, this is a supply-chain commitment masquerading as a security requirement. Your support obligation does not expire when your vendor's does.</p>

<p><strong>Updateability.</strong> Nothing in the text says &ldquo;you must implement OTA.&rdquo; But Annex I requires that vulnerabilities can be addressed through security updates and that updates are distributed without delay, across a support period measured in years. That is very difficult to meet on a product that requires a technician and a cable. Devices designed without a field update path are the ones where this regime is genuinely expensive.</p>

<p><strong>Immutable boot code.</strong> If a vulnerability is in ROM or in a region your own secure boot will not let you rewrite, your corrective measure may be mitigation rather than a fix &mdash; and you still have to report it, explain it, and live with it for the support period. Worth knowing before you fuse anything.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> &mdash; How this actually landed in your organisation: who first raised the CRA internally, whether it came from engineering or from sales losing an EU deal, and what the first concrete change was. One or two paragraphs. Readers are trying to calibrate whether their own company's reaction is normal.</blockquote>

<h2>Article 14: vulnerability and incident reporting</h2>

<p>The reporting duty has three clocks, and they run from the moment you become aware, not from the moment you finish investigating:</p>

<ol>
  <li><strong>24 hours</strong> &mdash; an early warning of an actively exploited vulnerability, naming where known the member states where the product is available (Art 14(2)(a)).</li>
  <li><strong>72 hours</strong> &mdash; a vulnerability notification with general information about the product, the nature of the exploit, and corrective or mitigating measures taken and available to users (Art 14(2)(b)).</li>
  <li><strong>14 days after a corrective or mitigating measure is available</strong> &mdash; a final report covering severity and impact, any information on the malicious actor, and the details of the fix (Art 14(2)(c)).</li>
</ol>

<p>Severe incidents having an impact on the security of the product run a parallel set: the same 24-hour early warning and 72-hour notification, but a final report due within <strong>one month</strong> of the 72-hour incident notification (Art 14(4)). An incident is severe if it affects the product's ability to protect the availability, authenticity, integrity or confidentiality of sensitive or important data or functions, or has led or could lead to malicious code running on the product or on the user's systems (Art 14(5)).</p>

<p>Both go simultaneously to the CSIRT designated as coordinator in your member state of main establishment and to ENISA, through ENISA's Single Reporting Platform (Art 14(7)). You must also inform impacted users, and where appropriate all users, together with the mitigations they can apply (Art 14(8)). The platform itself &mdash; accounts, roles, which CSIRT to pick, what each stage asks for &mdash; is covered step by step in the <a href="/posts/enisa-single-reporting-platform-walkthrough/">ENISA Single Reporting Platform walkthrough</a>.</p>

<h3>Why 24 hours is a process problem, not a paperwork problem</h3>

<p>Twenty-four hours is shorter than most embedded escalation paths. Consider what has to happen inside that window: a report arrives somewhere, someone recognises it as an actively exploited vulnerability rather than a support ticket, someone confirms the affected product and versions, and someone with authority files the notification.</p>

<p>For a typical hardware company the failure mode is not the filing. It is that the report lands in a shared inbox on a Friday, and the person who can distinguish &ldquo;customer misconfigured the device&rdquo; from &ldquo;someone is exploiting our update channel in the field&rdquo; is an engineer who does not read that inbox.</p>

<p>So the deliverable here is not a document. It is:</p>

<ul>
  <li>A published intake route that a security researcher can find without knowing anyone at your company.</li>
  <li>A named person on call for triage, with a named backup, who can tell a bug from an attack.</li>
  <li>A pre-agreed decision rule for what counts as actively exploited, written before you are under the clock. The Regulation's definition is &ldquo;reliable evidence that a malicious actor has exploited it in a system without permission of the system owner&rdquo; (Art 3) &mdash; a proof of concept from a researcher is not, by itself, that.</li>
  <li>People who already know how to file on the reporting platform, and a filled-in notification template. Discovering at hour 20 that nobody knows which account or which CSIRT to use is an avoidable way to miss the deadline.</li>
</ul>

<h2>Open-source software stewards (Article 24)</h2>

<p>The CRA draws a line between open source that is part of a commercial product and the projects themselves. Non-commercial open source is not &ldquo;made available on the market&rdquo; and is outside the Regulation. A <em>manufacturer</em> who ships open source in a product carries full responsibility for it &mdash; the Article 13(5) due diligence and 13(6) upstream-reporting duties above.</p>

<p>In between sits the <strong>open-source software steward</strong>: a legal person, other than a manufacturer, that systematically supports the development of free and open-source software intended for commercial activities and ensures its viability &mdash; typically a foundation. Article 24 gives stewards a light-touch regime: a documented cybersecurity policy that fosters secure development, vulnerability handling and voluntary reporting; cooperation with market surveillance authorities; and the Article 14 reporting duties only to the extent they are involved in development, or where a severe incident hits infrastructure they provide for development. Article 64(10)(b) exempts stewards from administrative fines entirely.</p>

<p>For a firmware team the practical point runs the other way: the RTOS, TCP/IP stack and TLS library you pull from upstream are your responsibility once they are in your image, whatever regime their maintainers fall under.</p>

<h2>Penalties</h2>

<p>Member states set the penalty rules, but <a href="${CRA}">Article 64</a> fixes the ceilings for administrative fines, each the higher of a fixed amount or a share of total worldwide annual turnover for the preceding financial year:</p>

<table>
  <thead>
    <tr><th>Infringement</th><th>Maximum fine</th></tr>
  </thead>
  <tbody>
    <tr><td>Annex I essential requirements; Article 13 and 14 obligations (Art 64(2))</td><td>EUR 15,000,000 or 2.5%</td></tr>
    <tr><td>Other listed obligations &mdash; authorised representatives, importers, distributors, the EU declaration of conformity, CE marking, technical documentation, conformity assessment, notified bodies (Art 64(3))</td><td>EUR 10,000,000 or 2%</td></tr>
    <tr><td>Incorrect, incomplete or misleading information to notified bodies or market surveillance authorities (Art 64(4))</td><td>EUR 5,000,000 or 1%</td></tr>
  </tbody>
</table>

<p>Two derogations in Article 64(10): microenterprises and small enterprises are not fined for missing the 24-hour early-warning deadline, and open-source software stewards are not fined for any infringement. Fines are also not the only tool: under Article 54 a market surveillance authority can require you to bring a non-compliant product into compliance, withdraw it or recall it, and can restrict or prohibit it on its national market if you do not act.</p>

<h2>Key CRA dates</h2>

<table>
  <thead>
    <tr><th>Date</th><th>What happens</th><th>Status at 7 December 2026</th></tr>
  </thead>
  <tbody>
    <tr><td>10 December 2024</td><td>Regulation enters into force (Art 71(1))</td><td>Past</td></tr>
    <tr><td>11 June 2026</td><td>Chapter IV &mdash; notification of conformity assessment bodies &mdash; applies</td><td>Past</td></tr>
    <tr><td>11 September 2026</td><td>Article 14 reporting applies, for products already on the market too</td><td>Past &mdash; in force</td></tr>
    <tr><td>11 December 2027</td><td>Everything else applies: Annex I, Article 13, conformity assessment, CE marking</td><td>Upcoming</td></tr>
  </tbody>
</table>

<p>The <a href="/posts/cyber-resilience-act-timeline/">full CRA timeline</a> adds the legislative history, the implementing acts and what a firmware team should have finished by each date.</p>

<h2>What to do on Monday</h2>

<ul>
  <li>Write down, in one page, who gets paged when a vulnerability report arrives, and who files if that person is on holiday. This is the highest-value hour available to you while Article 14 is already live.</li>
  <li>Publish a disclosure route &mdash; a security address and a policy page. It takes a morning and it is a prerequisite for everything else.</li>
  <li>Pick one shipping product and try to answer &ldquo;what third-party code is in this image, at what version.&rdquo; However long it takes is your reporting latency today.</li>
  <li>For each shipping SKU, write the support-period end date next to the vendor-support end date for its critical parts. Where the first is later than the second, you have found the real work.</li>
  <li>Classify each product: default, Class I, Class II or critical, by core functionality. If anything lands in Class II or critical, start the notified-body conversation now, not in 2027.</li>
</ul>
`;
