import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "sbom-for-embedded-firmware",
  title: "SBOM for Embedded Firmware: CRA Requirements, Example and Tools",
  excerpt:
    "What an SBOM is, what the Cyber Resilience Act actually asks for, why a pip-freeze-style list misses half of a firmware image, a CycloneDX example for an RTOS build, and which tools generate one from Yocto, Zephyr and Buildroot.",
  date: "May 12, 2026",
  dateISO: "2026-05-12",
  updated: "December 7, 2026",
  updatedISO: "2026-12-07",
  pillar: "Compliance",
  faq: [
    {
      q: "Does the CRA require the SBOM to include transitive dependencies?",
      a: "The legal floor in Annex I Part II(1) is an SBOM covering at the very least the top-level dependencies of the product. Germany's BSI TR-03183-2 goes further and requires recursive dependency resolution for everything inside the scope of delivery. For operational vulnerability handling you want the deeper inventory anyway, because the component that bites you is rarely top-level.",
    },
    {
      q: "Do I have to publish my SBOM under the CRA?",
      a: "No. Recital 77 states that manufacturers should not be obliged to make the SBOM public. It belongs in the technical documentation (Annex VII), and Annex VII point 8 has you provide it to a market surveillance authority further to a reasoned request.",
    },
    {
      q: "Which format does the CRA require, CycloneDX or SPDX?",
      a: "Neither by name. The Regulation says a commonly used and machine-readable format. CycloneDX and SPDX are the two that qualify in practice, and BSI TR-03183-2 accepts CycloneDX 1.6 or higher and SPDX 3.0.1 or higher.",
    },
    {
      q: "How do I put a binary blob from my silicon vendor in an SBOM?",
      a: "Record what you can verify: supplier, the filename and build identifier as delivered, and a cryptographic hash of the exact file you linked. If the vendor provides its own SBOM for the blob, reference or merge it. Mark the blob's dependency list as incomplete rather than leaving it silently empty.",
    },
    {
      q: "Can syft or cdxgen generate an SBOM for a bare-metal or RTOS image?",
      a: "Only partially. Both are designed around package metadata, lockfiles and manifests. A statically linked RTOS image has none of those, so they will see what your build tool declared and little else. Generate from the build system instead and use scanners as a cross-check.",
    },
    {
      q: "Should vulnerability information go inside the SBOM?",
      a: "Keep it separate. The SBOM describes a fixed build; vulnerability status changes daily. BSI TR-03183-2 explicitly says a conformant SBOM must not contain vulnerability information. Publish exploitability statements as a separate VEX document that references the SBOM's components.",
    },
  ],
};

export const body = `
<p>A <strong>software bill of materials (SBOM)</strong> is a machine-readable inventory of every component in a piece of software: what it is, who supplied it, which exact version you shipped, and what depends on what. The CRA defines it in Article 3(39) as "a formal record containing details and supply chain relationships" of the components in a product. For firmware, the point of having one is to answer "are we affected?" in minutes when an advisory drops, and under the Cyber Resilience Act it is also a required part of your technical documentation.</p>

<p>Ask a backend team for an SBOM and you get a clean answer in about four seconds, because a package manager already knows. Every dependency was declared, resolved, versioned and locked by a tool whose entire job is knowing what is installed.</p>

<p>Firmware has no such tool, because firmware has no such moment. An image is not installed, it is linked. What ends up in flash arrived through half a dozen mechanisms, most of which leave no record, and a list generated from the one mechanism that does keep records will describe a small fraction of what you shipped.</p>

<h2>What is actually in the image</h2>

<p>Walk a typical connected-product image and count the origins:</p>

<ul>
  <li><strong>An RTOS</strong>, very likely a fork — vendor-patched, or locally patched for a scheduling bug three years ago.</li>
  <li><strong>The silicon vendor's HAL and board-support package</strong>, vendored into your tree as source, with no version anywhere except a comment in a header.</li>
  <li><strong>Radio and connectivity stacks</strong>, often precompiled binary blobs under NDA, shipped as a .a with a filename that encodes a version the vendor does not publish notes for.</li>
  <li><strong>A TCP/IP stack</strong>, which may have been licensed from a third party and rebranded by the module vendor — the supply-chain pattern behind <a href="/posts/teardown-ripple20-treck/">Ripple20 in the Treck stack</a> and <a href="/posts/teardown-urgent-11-ipnet/">URGENT/11 in IPnet</a>, where the hard part was finding out who had shipped the stack at all.</li>
  <li><strong>A crypto library</strong>, configured down with a dozen build flags, which means the CVE that applies to the upstream project may or may not apply to your build.</li>
  <li><strong>Toolchain runtime</strong> — libgcc, a C library such as newlib or picolibc — linked in, third-party, and almost never listed.</li>
  <li><strong>ROM code</strong> you did not write, cannot patch, and are nonetheless shipping.</li>
  <li><strong>Bootloader</strong>, possibly a different project with a different licence and its own dependency set.</li>
</ul>

<p>A dependency-manager-style list captures, at best, the middleware you fetched with a package tool. Everything vendored, every blob and the entire toolchain runtime are invisible to it. That is the gap an auditor walks into.</p>

<h3>The blob problem</h3>

<p>A binary you cannot inspect still has to appear in the inventory, and you will not get a component version from it by scanning. The honest entry records what you actually know: the supplier, the filename and build identifier as delivered, a cryptographic hash of the exact artifact you linked, and the date and channel you received it on. A hash is not a version, but it is verifiable and it is true, which puts it well ahead of a guessed version string.</p>

<p>This also gives you something operationally useful. When the vendor eventually publishes an advisory, the question "did we ship the affected build" becomes a hash comparison rather than an archaeology project.</p>

<h2>What the CRA actually requires for an SBOM</h2>

<p>The SBOM obligation sits in the vulnerability-handling requirements. <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a>, Annex I Part II point (1), requires manufacturers to "identify and document vulnerabilities and components contained in products with digital elements, including by drawing up a software bill of materials in a commonly used and machine-readable format covering at the very least the top-level dependencies of the products."</p>

<p>Read it clause by clause, because each clause settles an argument you will otherwise have internally:</p>

<ul>
  <li><strong>"Commonly used and machine-readable"</strong> — no format is named. A spreadsheet is not machine-readable in the sense anyone means; CycloneDX and SPDX are the realistic choices.</li>
  <li><strong>"At the very least the top-level dependencies"</strong> — that is the floor, not the target. More on why below.</li>
  <li><strong>Where it lives</strong> — Annex VII, which lists the technical documentation, includes the SBOM in the description of the vulnerability-handling process (point 2(b)), and point 8 covers "where applicable, the software bill of materials, further to a reasoned request from a market surveillance authority".</li>
  <li><strong>Public or not</strong> — Recital 77 is explicit: "Manufacturers should not be obliged to make the SBOM public." You can share it with customers; you do not have to.</li>
</ul>

<p>Two things follow, and they pull in opposite directions. First, the bar is lower than the SBOM discourse implies — top-level dependencies, machine-readable, that is the floor. Second, "at the very least" is doing real work in that sentence, and a top-level-only SBOM will not answer the question the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Article 14 reporting clock</a> asks you. Vulnerabilities do not respect dependency depth. The compression library that becomes your emergency is three levels down, statically linked, and not top-level anything.</p>

<p>So there are two documents in play and it is worth being deliberate about which you are building: the compliance artifact, which satisfies the text, and the operational inventory, which lets you answer an exposure question in minutes. Build the second and the first falls out of it. Build only the first and you will build the second anyway, in an emergency, at three in the morning.</p>

<p>The SBOM is one line of Annex I. The rest of the list is on the <a href="/cra-checklist/">CRA compliance checklist</a>.</p>

<h2>What goes in each entry: NTIA and BSI TR-03183-2</h2>

<p>The CRA says "SBOM" without listing fields. Two documents fill that gap, and an auditor is likely to have read at least one of them.</p>

<h3>NTIA minimum elements</h3>

<p>The US <a href="https://www.ntia.gov/report/2021/minimum-elements-software-bill-materials-sbom">NTIA "Minimum Elements for a Software Bill of Materials"</a> (July 2021) is the baseline most tools are built against. Its data fields are: supplier, component name, version of the component, other unique identifiers, dependency relationship, author of SBOM data, and timestamp. It also names practices: frequency (a new SBOM with every new build or release), depth, known unknowns, distribution and delivery, access control, and accommodation of mistakes. Two of those matter disproportionately for firmware:</p>

<ul>
  <li><strong>Depth</strong> — the report says that at a minimum all top-level dependencies must be listed "with enough detail to seek out the transitive dependencies recursively."</li>
  <li><strong>Known unknowns</strong> — where the dependency graph is not fully enumerated, the SBOM author must say so explicitly. That is the correct treatment for a vendor blob whose internals you cannot see: listed, hashed, and flagged as incomplete.</li>
</ul>

<h3>BSI TR-03183-2</h3>

<p>Germany's BSI publishes the more demanding specification, <a href="https://www.bsi.bund.de/dok/TR-03183-en">TR-03183 Part 2: Software Bill of Materials</a> (version 2.1.0, dated 3 September 2025). It is written with the CRA in mind and is the closest thing to a field-level checklist currently available. Points that change how you build an embedded SBOM:</p>

<ul>
  <li><strong>Formats:</strong> JSON or XML, valid against CycloneDX 1.6 or higher, or SPDX 3.0.1 or higher.</li>
  <li><strong>Depth:</strong> recursive dependency resolution is required for every component in the scope of delivery, down to and including the first component outside it.</li>
  <li><strong>Per-SBOM fields:</strong> creator (email, or URL if none) and timestamp.</li>
  <li><strong>Per-component fields:</strong> component creator, name, version, filename, dependencies (with completeness stated), distribution licences, a SHA-512 hash of the deployable component, and three properties — executable, archive, structured.</li>
  <li><strong>The linker rule:</strong> the component that was actually used when the linker ran must be listed. For firmware that is the whole game: the object your toolchain pulled in, not the one in the README.</li>
  <li><strong>No vulnerability data inside the SBOM.</strong> The TR says an SBOM must not contain vulnerability information, because the SBOM is static and vulnerability status is not. That is what VEX is for (below).</li>
  <li><strong>One SBOM per software version</strong>, regenerated only to add information or correct errors.</li>
</ul>

<p>If you build to TR-03183-2 you clear the CRA floor with a wide margin and you have the operational inventory as well.</p>

<h2>An SBOM example for a firmware image</h2>

<p>Below is an <strong>illustrative</strong> CycloneDX 1.6 document for a small Zephyr-based sensor node: the application, the RTOS, a TLS library, a vendor radio blob, and the C library. The product name, supplier names, blob filename and hashes are placeholders; the structure is the point. A real one from a build system will be much longer.</p>

<pre><code class="language-json">{
  "bomFormat": "CycloneDX",
  "specVersion": "1.6",
  "serialNumber": "urn:uuid:&lt;generated-per-build&gt;",
  "version": 1,
  "metadata": {
    "timestamp": "2026-12-07T09:00:00Z",
    "authors": [{ "email": "firmware@example.com" }],
    "component": {
      "type": "firmware",
      "bom-ref": "fw",
      "name": "example-sensor-fw",
      "version": "2.4.1",
      "supplier": { "name": "Example Devices GmbH" },
      "hashes": [{ "alg": "SHA-512", "content": "&lt;sha-512 of zephyr.signed.bin&gt;" }]
    }
  },
  "components": [
    {
      "type": "operating-system",
      "bom-ref": "zephyr",
      "name": "zephyr",
      "version": "3.7.0",
      "purl": "pkg:github/zephyrproject-rtos/zephyr@v3.7.0",
      "licenses": [{ "expression": "Apache-2.0" }]
    },
    {
      "type": "library",
      "bom-ref": "mbedtls",
      "name": "mbedtls",
      "version": "3.6.2",
      "purl": "pkg:github/Mbed-TLS/mbedtls@v3.6.2",
      "licenses": [{ "expression": "Apache-2.0 OR GPL-2.0-or-later" }]
    },
    {
      "type": "library",
      "bom-ref": "radio-blob",
      "name": "libble_controller.a",
      "version": "&lt;vendor build id as delivered&gt;",
      "supplier": { "name": "Example Silicon Vendor" },
      "hashes": [{ "alg": "SHA-512", "content": "&lt;sha-512 of the .a you linked&gt;" }]
    },
    {
      "type": "library",
      "bom-ref": "picolibc",
      "name": "picolibc",
      "version": "&lt;version shipped with your toolchain&gt;"
    }
  ],
  "dependencies": [
    { "ref": "fw", "dependsOn": ["zephyr", "mbedtls", "radio-blob", "picolibc"] },
    { "ref": "radio-blob", "dependsOn": [] }
  ],
  "compositions": [
    { "aggregate": "unknown", "assemblies": ["radio-blob"] }
  ]
}
</code></pre>

<p>Three things in it do work that a flat list cannot:</p>

<ul>
  <li><strong>The top-level type is <code>firmware</code></strong>, and the RTOS is typed <code>operating-system</code>. CycloneDX's component types also include <code>device</code>, <code>device-driver</code>, <code>platform</code> and <code>file</code>, which is how embedded images are actually shaped.</li>
  <li><strong>The blob has a hash and no pretend version.</strong> The <code>compositions</code> entry marks what is inside it as unknown — the NTIA "known unknowns" practice, expressed in the format.</li>
  <li><strong>Licence expressions</strong> use SPDX identifiers, which BSI TR-03183-2 requires regardless of which SBOM format you pick.</li>
</ul>

<p>The failure case is the same document with the blob and the C library missing. It validates against the schema, it looks complete, and it will tell you "not affected" for an advisory against the radio controller. Schema validation checks shape, not honesty.</p>

<h3>Patched forks: pedigree</h3>

<p>A patched vendor fork is the normal case in embedded, and CycloneDX has a first-class way to say "this is upstream version X, with these patches applied". The patch <code>type</code> can be <code>backport</code>, <code>cherry-pick</code>, <code>monkey</code> or <code>unofficial</code>. Again illustrative:</p>

<pre><code class="language-json">{
  "type": "operating-system",
  "name": "some-rtos",
  "version": "10.4.3",
  "purl": "pkg:generic/some-rtos@10.4.3",
  "hashes": [
    { "alg": "SHA-512", "content": "&lt;sha-512 of the source archive&gt;" }
  ],
  "pedigree": {
    "patches": [
      {
        "type": "backport",
        "diff": { "url": "https://internal/patches/tcp-window-fix.diff" },
        "resolves": [
          { "type": "security", "id": "CVE-0000-00000" }
        ]
      }
    ]
  }
}
</code></pre>

<p>That fragment says the component is a fork, what was changed, and which issue the change addresses. An auditor asking "you list an affected version, why are you not affected" has their answer in the document instead of in a meeting.</p>

<p>SPDX can carry the same inventory, and some of these features have SPDX equivalents. The trade-offs between the two formats for firmware — governance, versions, hardware modelling, VEX — are in <a href="/posts/cyclonedx-vs-spdx-firmware/">CycloneDX vs SPDX for firmware</a>.</p>

<h2>SBOM tools for embedded and RTOS firmware</h2>

<p>The reliable source of truth for what is in an image is the thing that produced the image. A post-hoc binary scan is a heuristic; your linker has the facts. That ranks the tooling:</p>

<h3>Yocto / OpenEmbedded: create-spdx</h3>

<p>The <a href="https://docs.yoctoproject.org/dev/dev-manual/sbom.html">Yocto Project generates SPDX SBOMs by default</a> through the <code>create-spdx</code> class, inherited via <code>INHERIT_DISTRO</code>. Building an image writes <code>IMAGE-MACHINE.spdx.json</code> under <code>tmp/deploy/images/MACHINE/</code>. Useful knobs: <code>SPDX_INCLUDE_SOURCES</code>, <code>SPDX_INCLUDE_COMPILED_SOURCES</code> (only the sources that were actually compiled), <code>SPDX_INCLUDE_KERNEL_CONFIG</code>, and the <code>SPDX_IMAGE_SUPPLIER</code> / <code>SPDX_PACKAGE_SUPPLIER</code> variables so the supplier field is not empty. For vulnerability work, the <a href="https://docs.yoctoproject.org/ref-manual/classes.html">reference manual</a> documents a <code>vex</code> class that generates metadata for external CVE checkers and an <code>sbom-cve-check</code> class that runs post-build CVE analysis using the SPDX output as input. Of the three build systems here, Yocto has the most complete story — for embedded Linux.</p>

<h3>Zephyr: west spdx</h3>

<p>Zephyr is the main SBOM for RTOS answer that comes from the build itself. Per the <a href="https://docs.zephyrproject.org/latest/develop/west/zephyr-cmds.html">current Zephyr documentation</a>: enable <code>CONFIG_BUILD_OUTPUT_META</code>, build with <code>west build -d BUILD_DIR</code>, then run <code>west spdx -d BUILD_DIR</code>. It writes four SPDX documents to <code>BUILD_DIR/spdx/</code>: <code>app</code> (application sources), <code>zephyr</code> (Zephyr sources used by the build), <code>build</code> (built output files) and <code>modules-deps</code> (module dependencies). SPDX 2.3 is the default; <code>--spdx-version</code> accepts 2.2, 2.3, 3.0, and 3.1 (marked experimental). <code>--analyze-includes</code> also records the headers each <code>.c</code> file pulls in, and <code>--include-sdk</code> adds a document for SDK headers. Older releases used <code>west spdx --init</code> before the build; that flag is now documented as deprecated.</p>

<p>Because it works from CMake's file-level view of the build, <code>west spdx</code> sees vendored HAL sources that a package-based tool cannot. It does not know what is inside a precompiled blob you link, and it emits SPDX, not CycloneDX — convert if your monitoring tool needs CycloneDX.</p>

<h3>Buildroot: legal-info and generate-cyclonedx</h3>

<p>The <a href="https://buildroot.org/downloads/manual/manual.html">Buildroot manual</a> documents two relevant targets. <code>make legal-info</code> collects sources, applied patches, licence texts and a manifest listing each configured package with its version and licence — written for licence compliance, and it marks information Buildroot does not have as "unknown". For an SBOM proper, <code>make show-info | utils/generate-cyclonedx &gt; sbom.cdx.json</code> produces CycloneDX from the package metadata, and the manual notes the output can be enriched with NVD vulnerability analysis. <code>make pkg-stats</code> reports known CVEs against the current configuration.</p>

<h3>Bare-metal and other RTOS builds (FreeRTOS, ThreadX, vendor SDKs)</h3>

<p>Here there is no SBOM generator to switch on. The build system is Make or CMake plus a vendor IDE project, and you assemble the SBOM yourself from three inputs: the dependency manifests you do have (git submodules, west manifests, vendored-library version headers), the linker map file, which tells you which object files and archives actually made it into the image, and a hash of every prebuilt archive. A short script that walks the map file and fails on any archive not present in your component list is the single most useful SBOM tool in this situation — and it costs an afternoon.</p>

<h3>syft and cdxgen: where they stop</h3>

<p><a href="https://github.com/anchore/syft">syft</a> catalogs packages across ecosystems such as apk, dpkg, RPM, Go, Python, Java, JavaScript and Rust, and outputs CycloneDX or SPDX. <a href="https://github.com/CycloneDX/cdxgen">cdxgen</a>, an OWASP project, parses lockfiles and manifests and has C support through its bundled <code>atom</code> companion. Both are excellent on an embedded Linux root filesystem with a package database, and on the tooling around your firmware (Python build scripts, a companion app). Neither can reconstruct a statically linked RTOS image: there is no package database in flash and no lockfile in a vendor SDK, so they report what was declared and little else. Use them as a cross-check, not the source.</p>

<h3>Binary analysis</h3>

<p>Binary composition analysis tools identify components in a compiled image by string, symbol and signature matching. They are the right tool for auditing a supplier's image you did not build, and a useful second opinion on your own. They are the wrong primary source for your own firmware: a match is a guess with a confidence level, version identification on stripped, optimised C is unreliable, and they cannot see a patch you backported.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Your own toolchain reality: which build system you generate from, what your worst undocumented component actually was, and how long the first honest inventory of a shipping image took you. Two paragraphs. The concrete number is what makes the argument land, because every reader is quietly guessing at their own.</blockquote>

<h2>Make the SBOM a build artifact</h2>

<p>Whichever generator you use, the SBOM is emitted by the same CI job that emits the image, from the build system's metadata and the map file, with blob hashes computed at link time. Three properties make it trustworthy: it is regenerated on every build so it cannot drift, it is versioned alongside the image so you can retrieve the inventory for any firmware that ever shipped, and it fails the build when a component appears with no recorded origin. That last rule is the one that keeps the document honest a year later.</p>

<p>The archive matters as much as the generation. You will be asked about an image you shipped eighteen months ago, on a support period measured in years. An SBOM that only describes main is not an inventory, it is a snapshot.</p>

<h2>VEX: saying "not affected" in a machine-readable way</h2>

<p>An SBOM tells a scanner what you shipped; the scanner then matches it against vulnerability databases and produces a long list, most of which does not apply to your build — the vulnerable function is compiled out, the feature is disabled in Kconfig, the code path is unreachable on your hardware. <strong>VEX</strong> (Vulnerability Exploitability eXchange) is the companion document that records your assessment per vulnerability per component.</p>

<p>In CycloneDX, the analysis states are <code>resolved</code>, <code>resolved_with_pedigree</code>, <code>exploitable</code>, <code>in_triage</code>, <code>false_positive</code> and <code>not_affected</code>, and the justifications include <code>code_not_present</code>, <code>code_not_reachable</code>, <code>requires_configuration</code> and <code>protected_by_compiler</code> (<a href="https://cyclonedx.org/docs/1.7/json/">CycloneDX 1.7 schema</a>). <code>requires_configuration</code> and <code>code_not_present</code> are the ones firmware teams use most, because a configured-down mbed TLS or a Zephyr build with a subsystem disabled is exactly that. SPDX 3.0 carries the same idea in its Security profile. Keep VEX separate from the SBOM, as BSI requires: the SBOM is fixed at build time, the VEX changes as advisories land.</p>

<h2>Monitoring: Dependency-Track</h2>

<p>An SBOM sitting in an artifact store does nothing on its own. <a href="https://docs.dependencytrack.org/">Dependency-Track</a> is the common open-source answer: you upload the CycloneDX SBOM for each released firmware version via its API from CI, and it continuously matches components against vulnerability sources including the NVD, GitHub Advisories, OSV and others. It consumes and produces CycloneDX VEX, so your "not affected" decisions persist across rescans. It ingests CycloneDX, not SPDX — if your build system emits SPDX (Yocto, Zephyr), convert before upload.</p>

<p>The useful setup for a firmware team is one Dependency-Track project per product, one version per shipped image, and every version kept for as long as the product is in its support period. That turns "which of our shipped images contain the affected library" from a grep across release branches into a query — which is what you need when the reporting clock is running.</p>

<h2>What to do on Monday</h2>

<ul>
  <li>Take one shipping image and list every third-party artifact in it, by hand, including the toolchain runtime and any blob. Note where the version came from. Entries where the answer is "a comment in a header" are your risk.</li>
  <li>Hash every binary blob you link and commit the hashes. Do this even before you pick a format — it is the part you cannot reconstruct later.</li>
  <li>Turn on the generator your build system already has (<code>create-spdx</code>, <code>west spdx</code>, <code>generate-cyclonedx</code>), or write the map-file script if it has none.</li>
  <li>Emit the SBOM from CI next to the image, and archive both under the same version tag.</li>
  <li>Add a build rule that fails on a component with no recorded supplier and no hash.</li>
  <li>Upload each released SBOM to Dependency-Track and start recording VEX decisions instead of answering the same false positive twice.</li>
</ul>
`;
