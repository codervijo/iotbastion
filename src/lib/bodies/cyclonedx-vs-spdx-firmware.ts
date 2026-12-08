import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "cyclonedx-vs-spdx-firmware",
  title: "CycloneDX vs SPDX for Firmware SBOMs Under the CRA",
  excerpt:
    "CycloneDX and SPDX compared for embedded firmware: governance, current versions, hardware and firmware component types, VEX, licence expressions, and what Yocto, Zephyr and Buildroot actually emit. Plus the same component in both formats.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Engineering",
  faq: [
    {
      q: "Is CycloneDX or SPDX required by the Cyber Resilience Act?",
      a: "Neither. Annex I Part II(1) asks for an SBOM in a commonly used and machine-readable format. Both qualify. Germany's BSI TR-03183-2 names both, with minimum versions of CycloneDX 1.6 and SPDX 3.0.1.",
    },
    {
      q: "Is SPDX 2.3 still acceptable?",
      a: "For the CRA text, nothing rules it out. For BSI TR-03183-2 version 2.1.0, no: it requires SPDX 3.0.1 or higher for a newly generated or updated SBOM. That matters because several embedded tools still emit SPDX 2.x by default, Zephyr's west spdx among them.",
    },
    {
      q: "Can I convert SPDX to CycloneDX without losing information?",
      a: "Not reliably. The CycloneDX CLI converts between CycloneDX and SPDX JSON 2.3, and its own documentation warns that conversion can lose information. Convert for consumption (for example, to load a Zephyr SBOM into Dependency-Track), but archive the original your build produced.",
    },
    {
      q: "Does Dependency-Track accept SPDX?",
      a: "Its documentation describes it as consuming and producing CycloneDX SBOMs and CycloneDX VEX. SPDX appears only as the licence-identifier standard. If your build emits SPDX, convert before upload.",
    },
    {
      q: "Which format handles a hardware component such as a chip or module better?",
      a: "Both can type an element as a device or firmware. CycloneDX has dedicated component types for firmware, device, device-driver and platform and a separate hardware BOM capability; SPDX 3.0 has device, deviceDriver, firmware and platform as software purposes. For a firmware SBOM either is adequate; CycloneDX goes further if you also want a hardware bill of materials.",
    },
  ],
};

export const body = `
<p><strong>For most firmware teams shipping into the EU, CycloneDX is the more practical primary SBOM format</strong>: it has first-class firmware and device component types, a pedigree model for patched forks, native VEX, and it is what Dependency-Track ingests. SPDX is equally acceptable under the Cyber Resilience Act and is what Yocto and Zephyr emit natively, so if your build system speaks SPDX, keep that as the build record and convert for monitoring. If you are building to Germany's BSI TR-03183-2, the version matters more than the format: CycloneDX 1.6+ or SPDX 3.0.1+.</p>

<p>This is the format question behind the <a href="/posts/sbom-for-embedded-firmware/">SBOM for embedded firmware</a> guide, which covers what goes in the inventory and how to generate it. Here the question is narrower: same inventory, which container.</p>

<h2>What CycloneDX and SPDX are</h2>

<p><strong>CycloneDX</strong> is a bill-of-materials standard developed by OWASP and Ecma International (Technical Committee TC54). Its orientation is security and supply-chain risk, and its scope covers software, hardware devices, machine-learning models and cryptographic assets as well as plain libraries. The <a href="https://cyclonedx.org/specification/overview/">current version is 1.7</a>, released 21 October 2025, and it is standardised as <a href="https://ecma-international.org/publications-and-standards/standards/ecma-424/">ECMA-424</a>, whose 2nd edition (December 2025) defines CycloneDX 1.7.</p>

<p><strong>SPDX</strong> (Software Package Data Exchange) is an <a href="https://spdx.dev/about/overview/">open-source project hosted by the Linux Foundation</a>. It began as a licence-compliance format and its licence identifiers became the de facto standard everywhere — CycloneDX uses them too. SPDX 2.2.1 was published as the international standard ISO/IEC 5962:2021. The current specification is <a href="https://spdx.github.io/spdx-spec/v3.0.1/">SPDX 3.0.1</a>, a substantial redesign around profiles (Core, Software, Security, SimpleLicensing, ExpandedLicensing, Build, AI, Dataset, Lite and others).</p>

<h2>CycloneDX vs SPDX: the comparison table</h2>

<table>
  <thead>
    <tr><th></th><th>CycloneDX</th><th>SPDX</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>Governance</td>
      <td>OWASP and Ecma International TC54</td>
      <td>Linux Foundation project</td>
    </tr>
    <tr>
      <td>Formal standard</td>
      <td>ECMA-424 (2nd edition, Dec 2025 = CycloneDX 1.7)</td>
      <td>ISO/IEC 5962:2021 (= SPDX 2.2.1)</td>
    </tr>
    <tr>
      <td>Current version</td>
      <td>1.7 (October 2025)</td>
      <td>3.0.1; 2.3 still widely emitted</td>
    </tr>
    <tr>
      <td>Serialisations</td>
      <td>JSON, XML, Protocol Buffers</td>
      <td>3.0: JSON-LD. 2.3: tag-value, JSON, YAML, RDF/XML, spreadsheet</td>
    </tr>
    <tr>
      <td>Firmware / hardware component types</td>
      <td>Component types include <code>firmware</code>, <code>device</code>, <code>device-driver</code>, <code>platform</code>, <code>operating-system</code>, <code>file</code></td>
      <td>2.3 primary package purpose includes <code>FIRMWARE</code>, <code>DEVICE</code>, <code>OPERATING-SYSTEM</code>, <code>FILE</code>; 3.0 software purpose adds <code>deviceDriver</code>, <code>platform</code>, <code>filesystemImage</code></td>
    </tr>
    <tr>
      <td>Patched forks</td>
      <td><code>pedigree</code> with ancestors, patches typed <code>backport</code> / <code>cherry-pick</code> / <code>monkey</code> / <code>unofficial</code>, and the issues each patch resolves</td>
      <td>Relationships such as <code>PATCH_FOR</code> and <code>PATCH_APPLIED</code> (2.3)</td>
    </tr>
    <tr>
      <td>Static linking</td>
      <td>Expressed through the dependency graph</td>
      <td>Explicit <code>STATIC_LINK</code> relationship type (2.3)</td>
    </tr>
    <tr>
      <td>Vulnerabilities / VEX</td>
      <td>Native <code>vulnerabilities</code> object with analysis state and justification; usable as a standalone VEX document</td>
      <td>3.0 Security profile: VEX assessment relationships (affected, not affected, fixed, under investigation). 2.3: links to published advisories via security external references; no native VEX structure</td>
    </tr>
    <tr>
      <td>Licence expressions</td>
      <td>SPDX licence IDs and expressions</td>
      <td>SPDX licence IDs and expressions (it defines them)</td>
    </tr>
    <tr>
      <td>BSI TR-03183-2 v2.1.0 minimum</td>
      <td>1.6</td>
      <td>3.0.1</td>
    </tr>
  </tbody>
</table>

<p>Read the hardware row carefully, because it is where vendor comparisons overstate the gap. Both formats can say "this element is firmware" or "this element is a device". The real CycloneDX advantages for embedded are elsewhere: pedigree for patched forks, a single native VEX model, and the monitoring tools that consume it.</p>

<h2>What embedded build systems actually emit</h2>

<p>For firmware the format decision is often made for you by the build system, so start here rather than at the spec.</p>

<table>
  <thead>
    <tr><th>Tool</th><th>Native output</th><th>Notes</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>Yocto / OpenEmbedded</td>
      <td>SPDX (JSON), on by default via <code>create-spdx</code></td>
      <td><a href="https://docs.yoctoproject.org/dev/dev-manual/sbom.html">Yocto SBOM docs</a>; image SBOM is <code>IMAGE-MACHINE.spdx.json</code></td>
    </tr>
    <tr>
      <td>Zephyr (<code>west spdx</code>)</td>
      <td>SPDX 2.3 by default; 2.2, 3.0 and experimental 3.1 selectable</td>
      <td><a href="https://docs.zephyrproject.org/latest/develop/west/zephyr-cmds.html">Zephyr west docs</a>; use <code>--spdx-version 3.0</code> to get JSON-LD</td>
    </tr>
    <tr>
      <td>Buildroot</td>
      <td>CycloneDX via <code>make show-info | utils/generate-cyclonedx</code></td>
      <td><a href="https://buildroot.org/downloads/manual/manual.html">Buildroot manual</a></td>
    </tr>
    <tr>
      <td>syft</td>
      <td>CycloneDX or SPDX</td>
      <td>Package-ecosystem scanner; useful on a Linux rootfs, not a bare-metal image</td>
    </tr>
    <tr>
      <td>cdxgen</td>
      <td>CycloneDX</td>
      <td>OWASP project; manifest and lockfile driven</td>
    </tr>
    <tr>
      <td>Dependency-Track</td>
      <td>Consumes CycloneDX SBOM and VEX</td>
      <td><a href="https://docs.dependencytrack.org/">Dependency-Track docs</a></td>
    </tr>
  </tbody>
</table>

<p>Note the collision in the Zephyr row. The default output, SPDX 2.3, is below the SPDX 3.0.1 floor in <a href="https://www.bsi.bund.de/dok/TR-03183-en">BSI TR-03183-2</a> version 2.1.0. If you are building to that guideline, pass <code>--spdx-version 3.0</code> or convert to CycloneDX 1.6+.</p>

<h2>The same component in both formats</h2>

<p>An <strong>illustrative</strong> entry for Mbed TLS 3.6.2 as linked into a firmware image, once in each format. The hash is a placeholder. These are fragments, not complete documents.</p>

<h3>CycloneDX 1.6 (JSON)</h3>

<pre><code class="language-json">{
  "type": "library",
  "bom-ref": "mbedtls",
  "name": "mbedtls",
  "version": "3.6.2",
  "purl": "pkg:github/Mbed-TLS/mbedtls@v3.6.2",
  "licenses": [{ "expression": "Apache-2.0 OR GPL-2.0-or-later" }],
  "hashes": [
    { "alg": "SHA-512", "content": "&lt;sha-512 of the source archive&gt;" }
  ]
}
</code></pre>

<h3>SPDX 2.3 (JSON)</h3>

<pre><code class="language-json">{
  "SPDXID": "SPDXRef-Package-mbedtls",
  "name": "mbedtls",
  "versionInfo": "3.6.2",
  "primaryPackagePurpose": "LIBRARY",
  "downloadLocation": "https://github.com/Mbed-TLS/mbedtls",
  "licenseDeclared": "Apache-2.0 OR GPL-2.0-or-later",
  "licenseConcluded": "NOASSERTION",
  "checksums": [
    { "algorithm": "SHA512", "checksumValue": "&lt;sha-512 of the source archive&gt;" }
  ],
  "externalRefs": [
    {
      "referenceCategory": "PACKAGE-MANAGER",
      "referenceType": "purl",
      "referenceLocator": "pkg:github/Mbed-TLS/mbedtls@v3.6.2"
    }
  ]
}
</code></pre>

<p>The differences are visible even at this size. SPDX makes you state where the package came from (<code>downloadLocation</code>) and separates the licence the project declares from the licence you concluded after review — useful for legal, noise for a security engineer. CycloneDX is terser and puts the purl, which is what vulnerability databases match on, at the top level. In SPDX the link to the firmware image is a separate relationship (<code>CONTAINS</code>, <code>DEPENDS_ON</code> or <code>STATIC_LINK</code>); in CycloneDX it lives in the <code>dependencies</code> array.</p>

<p>In SPDX 3.0.1 the same package is a <code>software_Package</code> element in a JSON-LD graph, with licences and relationships as separate elements linked by ID. It is more expressive and considerably harder to read by eye, which matters less than it sounds: nobody reads either format by eye at scale.</p>

<h2>Which to pick for firmware under the CRA</h2>

<p>The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Cyber Resilience Act</a> does not choose for you: Annex I Part II(1) asks for "a commonly used and machine-readable format", and both qualify. So decide on the engineering:</p>

<ul>
  <li><strong>Your build system emits SPDX (Yocto, Zephyr):</strong> keep the native SPDX as the archived build record — it is the closest thing to the build's own account of itself. Convert to CycloneDX for Dependency-Track and VEX. If BSI conformance matters, make sure the SPDX is 3.0.1.</li>
  <li><strong>Buildroot, or a hand-assembled SBOM for a bare-metal / RTOS build:</strong> CycloneDX. Buildroot already emits it, and if you are writing the generator yourself, pedigree and the <code>firmware</code> type do the most work for the least schema.</li>
  <li><strong>A customer contract specifies a format:</strong> give them that one. A contractual requirement outweighs every row in the table above.</li>
  <li><strong>Licence compliance is the main driver</strong> (for example, distributing GPL components in a Linux image): SPDX's concluded-vs-declared licence model and file-level detail are stronger.</li>
</ul>

<p>Whatever you pick, the content requirements are identical — supplier, name, version, hash, dependency relationships, known unknowns. A complete SPDX document beats an incomplete CycloneDX one every time. The format is the least important decision in your SBOM programme; the depth of the inventory is the most important. The rest of the Annex I list is on the <a href="/cra-checklist/">CRA compliance checklist</a>.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Which format you chose for your own firmware and the one thing that decided it (a customer requirement, Dependency-Track, your build system's default). One short paragraph; readers want to know which way a practitioner actually went.</blockquote>

<h2>Converting between CycloneDX and SPDX</h2>

<p>Two maintained options:</p>

<ul>
  <li><strong><a href="https://github.com/CycloneDX/cyclonedx-cli">CycloneDX CLI</a></strong> — <code>cyclonedx convert</code> handles CycloneDX XML, JSON, Protobuf, CSV and SPDX JSON 2.3. Its README warns that converting between SPDX and CycloneDX "can result in the loss of some information". It does not cover SPDX 3.0.</li>
  <li><strong><a href="https://github.com/protobom/protobom">protobom</a></strong> — a format-neutral library that reads and writes SPDX 2.2 and 2.3 (JSON and tag-value), SPDX 3.0.1 (JSON-LD) and CycloneDX 1.2 through 1.7 (JSON). Useful if you are writing your own pipeline.</li>
</ul>

<p>What tends to get lost is predictable: CycloneDX pedigree and VEX analysis have no exact SPDX 2.3 counterpart, and SPDX's concluded licences, file-level entries and fine-grained relationship types (static link vs dynamic link vs build tool) flatten in CycloneDX. Two rules keep conversion safe: always archive the original your build produced, and treat the converted copy as a derived view for a specific consumer, regenerated from the original rather than edited.</p>

<h2>Where SBOM formats meet real vulnerabilities</h2>

<p>The reason any of this matters is the advisory that arrives on a stack you did not know you shipped. <a href="/posts/teardown-ripple20-treck/">Ripple20</a> and <a href="/posts/teardown-urgent-11-ipnet/">URGENT/11</a> were both TCP/IP-stack vulnerability sets that reached products through layers of suppliers. An SBOM in either format, with the network stack listed and hashed, turns that kind of disclosure into a lookup. Without one, the format debate is academic.</p>
`;
