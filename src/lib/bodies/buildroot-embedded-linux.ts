// v3.B — Buildroot for embedded Linux. Primary keyword: "buildroot". Secondaries: "buildroot vs yocto".
// Sources fetched 2026-12-24: The Buildroot user manual (buildroot.org/downloads/manual/manual.html,
// 2026.11 edition); Buildroot repository on GitLab (Config.in, configs/qemu_aarch64_virt_defconfig,
// board/qemu/aarch64-virt/readme.txt); Yocto Project docs (docs.yoctoproject.org: overview-manual/yp-intro,
// dev-manual/sbom, dev-manual/licenses, dev-manual/packages, security-manual/vulnerabilities,
// ref-manual/release-process).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "buildroot-embedded-linux",
  title: "Buildroot: Build an Embedded Linux Image, and Buildroot vs Yocto",
  excerpt:
    "What Buildroot builds, the defconfig and menuconfig workflow, output/ tree, BR2_EXTERNAL, when you need a clean rebuild, and how it compares with Yocto.",
  date: "December 24, 2026",
  dateISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "Why didn't my change show up after I ran make?",
      a: "Buildroot deliberately does not work out what to rebuild after a configuration change. Once a package is built it is never rebuilt unless you ask. Changing a package's sub-options, enabling an optional library another package could use, or changing something in a dependency all need either make <package>-rebuild / <package>-reconfigure / <package>-dirclean for the affected packages, or a full make clean all. Changes to the architecture or toolchain always need the full rebuild.",
    },
    {
      q: "How do I remove a package from a Buildroot image?",
      a: "Unselect it and do a full rebuild. The manual is explicit that removing a package is unsupported without rebuilding from scratch, because Buildroot does not track which package installed which files in output/target and output/staging. Unselecting it alone leaves its files in the root filesystem.",
    },
    {
      q: "Is Buildroot or Yocto better?",
      a: "Neither in general. Buildroot builds one firmware image from one .config with make and Kconfig; it produces no binary packages and has no package manager on the target. Yocto builds a distribution from layers of BitBake recipes, can emit RPM, DEB or IPK packages for on-target updates, and has a shared-state cache for incremental builds, at the cost of what its own docs call a steep learning curve. Pick Buildroot for a fixed-function device whose whole image you update at once; pick Yocto when you need package feeds, many product variants sharing layers, or a vendor BSP that only ships as a Yocto layer.",
    },
    {
      q: "Can Buildroot generate an SBOM?",
      a: "Yes. make show-info emits a JSON description of every enabled package with its dependencies and licences, and piping it to utils/generate-cyclonedx produces a CycloneDX SBOM. The manual also documents enriching that SBOM with NVD vulnerability data via support/scripts/cve-check, and make pkg-stats reports which known CVEs affect the packages in your configuration.",
    },
    {
      q: "Can I keep my board files and packages outside the Buildroot tree?",
      a: "Yes, with a br2-external tree: pass BR2_EXTERNAL=/path/to/tree on the first make invocation. The tree needs external.desc, external.mk and Config.in; it can also hold configs/<name>_defconfig files, which then appear in make list-defconfigs. Buildroot remembers the path in the output directory, so you only pass it once.",
    },
  ],
};

export const body = `
<p>Buildroot is a set of Makefiles and Kconfig menus that cross-compiles a complete embedded Linux system from source: a toolchain, a root filesystem, a Linux kernel image and a bootloader. You pick a starting configuration with <code>make &lt;board&gt;_defconfig</code>, adjust it with <code>make menuconfig</code>, and run <code>make</code>. The images you flash land in <code>output/images/</code>. Compared with Yocto, Buildroot is simpler and produces one firmware image per configuration, with no binary packages or on-target package manager; Yocto builds a full distribution from layered recipes and can generate package feeds.</p>

<p>Commands, variables and behaviour below come from the <a href="https://buildroot.org/downloads/manual/manual.html">Buildroot user manual</a> (the 2026.11 edition, fetched for this page) and the Buildroot source tree; the Yocto side of the comparison comes from the <a href="https://docs.yoctoproject.org/">Yocto Project documentation</a>. Links sit next to each claim.</p>

<h2>What Buildroot produces</h2>

<p>The manual's <a href="https://buildroot.org/downloads/manual/manual.html#_about_buildroot">About chapter</a> lists four outputs: "a cross-compilation toolchain, a root filesystem, a Linux kernel image and a bootloader". They are independent. You can, for example, use an existing external toolchain and have Buildroot build only the root filesystem. It targets the architectures embedded Linux actually runs on — the manual names ARM (32- and 64-bit), MIPS, PowerPC and RISC-V — and ships default configurations for "hundreds of boards".</p>

<p>Two things it deliberately does <em>not</em> produce, per the <a href="https://buildroot.org/downloads/manual/manual.html#faq-no-binary-packages">FAQ</a>: a compiler on the target, and binary packages (<code>.deb</code>, <code>.ipk</code>). The FAQ explains the second at length. Tracking which package installed which file, and correctly removing reverse dependencies when an optional dependency such as OpenSSL is unselected, "adds a lot of complexity to Buildroot, which goes against the simplicity we try to stick to". The result is a build system whose unit of delivery is the whole image. That is the core of the Buildroot vs Yocto decision further down.</p>

<p>Releases come every three months, in February, May, August and November, numbered <code>YYYY.MM</code> (<a href="https://buildroot.org/downloads/manual/manual.html#getting-buildroot">Getting Buildroot</a>). Since 2025.02, the first release of each odd-numbered year is a long-term support release supported for three years; non-LTS releases are supported until the next release (<a href="https://buildroot.org/downloads/manual/manual.html#_releases">Releases</a>). For a product that will be in the field for years, start from an LTS branch.</p>

<h2>The basic workflow</h2>

<h3>1. Pick a defconfig</h3>

<p><code>make list-defconfigs</code> prints every board with a default configuration (<a href="https://buildroot.org/downloads/manual/manual.html#make-tips">make tips</a>). Loading one writes a full <code>.config</code>:</p>

<pre><code class="language-bash">make list-defconfigs
make qemu_aarch64_virt_defconfig</code></pre>

<p><code>qemu_aarch64_virt_defconfig</code> is a real file in the Buildroot tree's <code>configs/</code> directory and a good first build because it needs no hardware. Its <a href="https://gitlab.com/buildroot.org/buildroot/-/blob/master/board/qemu/aarch64-virt/readme.txt">board readme</a> gives the exact QEMU command to boot the result from <code>output/images/Image</code> and <code>output/images/rootfs.ext4</code>.</p>

<h3>2. Adjust with menuconfig</h3>

<p><code>make menuconfig</code> opens the curses configurator; <code>nconfig</code>, <code>xconfig</code> (Qt) and <code>gconfig</code> (GTK) are alternatives (<a href="https://buildroot.org/downloads/manual/manual.html#_buildroot_quick_start">quick start</a>). The manual says to run everything as a normal user — "there is no need to be root to configure and use Buildroot", and doing so protects your host from packages that behave badly during installation.</p>

<p>The kernel, bootloader and BusyBox have their own configurators, available only when that component is enabled: <code>make linux-menuconfig</code>, <code>make uboot-menuconfig</code>, <code>make barebox-menuconfig</code>, <code>make busybox-menuconfig</code>. <code>make help</code> lists every target your current configuration makes available.</p>

<h3>3. Build</h3>

<pre><code class="language-bash">make</code></pre>

<p>Per the quick start, this downloads sources, builds or imports the toolchain, builds the selected target packages, then the kernel and bootloader if selected, and finally creates the root filesystem images. Top-level parallel build is not supported by default (experimental support exists), so plain <code>make</code> is the documented invocation. <code>make V=1</code> shows every command executed.</p>

<h3>4. Save the configuration back</h3>

<p>The <code>.config</code> is a full dump. To keep a minimal one under version control, the manual's <a href="https://buildroot.org/downloads/manual/manual.html#customize-store-buildroot-config">storing the configuration</a> section uses <code>make savedefconfig</code>, optionally with <code>BR2_DEFCONFIG=&lt;path&gt;</code>, and recommends storing it as <code>configs/&lt;boardname&gt;_defconfig</code> so <code>make &lt;boardname&gt;_defconfig</code> restores it. <code>make linux-savedefconfig</code> and <code>make uboot-savedefconfig</code> do the same for the kernel and U-Boot.</p>

<h2>The output/ directory</h2>

<p>Everything Buildroot generates goes into <code>output/</code>, or into the directory given by <code>O=</code> for an out-of-tree build. The <a href="https://buildroot.org/downloads/manual/manual.html#_buildroot_quick_start">quick start</a> describes each subdirectory:</p>

<table>
  <thead>
    <tr><th>Directory</th><th>Contents</th><th>Use it for</th></tr>
  </thead>
  <tbody>
    <tr><td><code>images/</code></td><td>Kernel, bootloader and root filesystem images</td><td>The files you put on the target</td></tr>
    <tr><td><code>build/</code></td><td>One subdirectory per component, host tools and target packages</td><td>Inspecting a package build; holds the <code>.stamp_*</code> files</td></tr>
    <tr><td><code>host/</code></td><td>Tools built for the host, including the cross-toolchain, plus the target sysroot</td><td>Cross-compiling against the same libraries</td></tr>
    <tr><td><code>staging/</code></td><td>Symlink to the target toolchain sysroot inside <code>host/</code>, kept for backwards compatibility</td><td>Headers and unstripped libraries</td></tr>
    <tr><td><code>target/</code></td><td>Almost the complete root filesystem, stripped, without development files</td><td>Looking — <strong>not</strong> booting</td></tr>
  </tbody>
</table>

<p>The <code>target/</code> warning is in the manual for a reason. It has no device files in <code>/dev</code> and wrong permissions (the manual's example is the setuid bit on the busybox binary), because Buildroot never runs as root. "This directory should not be used on your target." If you need an NFS root, extract the tarball image from <code>images/</code> as root instead.</p>

<p>Out-of-tree builds use the kernel-style <code>O=</code> syntax: <code>make O=/tmp/build menuconfig</code>. The <a href="https://buildroot.org/downloads/manual/manual.html#_building_out_of_tree">manual</a> notes that a relative <code>O=</code> path is interpreted relative to the Buildroot source directory, not your current directory, and that because <code>.config</code> lives in the output directory, several builds from one source tree can run in parallel as long as each uses its own output directory.</p>

<h2>Keeping your project out of the Buildroot tree: BR2_EXTERNAL</h2>

<p>Your board files, defconfigs and custom packages can live in the Buildroot tree on a branch, or outside it in a <strong>br2-external tree</strong> (<a href="https://buildroot.org/downloads/manual/manual.html#outside-br-custom">Keeping customizations outside of Buildroot</a>). The second keeps upgrades to a new Buildroot release clean.</p>

<pre><code class="language-bash">make BR2_EXTERNAL=/path/to/foo menuconfig
make            # path is remembered from here on
make legal-info</code></pre>

<p>Buildroot saves the path in <code>.br2-external.mk</code> in the output directory, so you pass it once. You can list several trees separated by spaces, and pass an empty value to stop using them. A relative path is again relative to the Buildroot source directory.</p>

<p>A br2-external tree must contain three files:</p>

<ul>
  <li><strong><code>external.desc</code></strong> — at minimum <code>name: &lt;NAME&gt;</code>, using only <code>[A-Za-z0-9_]</code>. Buildroot then sets <code>BR2_EXTERNAL_&lt;NAME&gt;_PATH</code>, usable in Kconfig, Makefiles and post-build scripts.</li>
  <li><strong><code>Config.in</code></strong> — typically <code>source "$BR2_EXTERNAL_BAR_42_PATH/package/package1/Config.in"</code> lines for your packages.</li>
  <li><strong><code>external.mk</code></strong> — typically <code>include $(sort $(wildcard $(BR2_EXTERNAL_BAR_42_PATH)/package/*/*.mk))</code>.</li>
</ul>

<p>Defconfigs placed in its <code>configs/</code> directory appear in <code>make list-defconfigs</code> under an "External configs" label. If the same defconfig name exists in more than one tree, the last tree wins, which lets you override a defconfig bundled with Buildroot.</p>

<p>For files that aren't packages, the manual's <a href="https://buildroot.org/downloads/manual/manual.html#rootfs-custom">target filesystem customization</a> section recommends two mechanisms that can be combined: a root filesystem overlay (<code>BR2_ROOTFS_OVERLAY</code>, a tree copied over the target filesystem after it is built) and post-build scripts (<code>BR2_ROOTFS_POST_BUILD_SCRIPT</code>, run after the software is built but before the images are assembled, with the target filesystem path as the first argument). The recommended locations are <code>board/&lt;company&gt;/&lt;boardname&gt;/rootfs-overlay</code> and <code>board/&lt;company&gt;/&lt;boardname&gt;/post-build.sh</code>. The manual also warns that if a package installs wrong files, fix the package rather than deleting them in a post-build script.</p>

<h2>When you need a clean rebuild</h2>

<p>This is the part of Buildroot that catches everyone. The <a href="https://buildroot.org/downloads/manual/manual.html#full-rebuild">manual is blunt</a>: Buildroot "does not attempt to detect what parts of the system should be rebuilt when the system configuration is changed", and "it is the responsibility of the user to know when a full rebuild is necessary". Its rules of thumb, condensed:</p>

<table>
  <thead>
    <tr><th>You changed</th><th>What you need</th></tr>
  </thead>
  <tbody>
    <tr><td>Target architecture, variant, binary format or floating-point strategy</td><td>Full rebuild</td></tr>
    <tr><td>Toolchain configuration (compiler version, C library)</td><td>Full rebuild, generally</td></tr>
    <tr><td>Added a package</td><td>Not necessarily — it gets built. But packages already built that could have used it optionally are <em>not</em> rebuilt.</td></tr>
    <tr><td>Removed a package</td><td>Full rebuild; its files stay in the target and sysroot otherwise</td></tr>
    <tr><td>A package's sub-options</td><td>Rebuild that package (more if other packages use the new feature)</td></tr>
    <tr><td>A package listed in another's <code>FOO_DEPENDENCIES</code></td><td>The dependent package is not rebuilt automatically; rebuild it or do a full rebuild</td></tr>
    <tr><td>Root filesystem skeleton</td><td>Full rebuild</td></tr>
    <tr><td>Rootfs overlay, post-build or post-image script</td><td>Just <code>make</code></td></tr>
  </tbody>
</table>

<p>A full rebuild is <code>make clean all</code>. <code>make clean</code> deletes all build products including the toolchain; <code>make distclean</code> also deletes the configuration. Neither empties the ccache directory if ccache is enabled.</p>

<p>For a single package, <a href="https://buildroot.org/downloads/manual/manual.html#rebuild-pkg">the manual</a> gives three levels, each implemented by deleting <code>.stamp_*</code> files in <code>output/build/&lt;package&gt;-&lt;version&gt;/</code>:</p>

<ul>
  <li><code>make &lt;package&gt;-rebuild</code> — re-runs <code>make</code> and <code>make install</code> inside the package; only changed files rebuild.</li>
  <li><code>make &lt;package&gt;-reconfigure</code> — restarts from the configure step.</li>
  <li><code>make &lt;package&gt;-dirclean</code> — removes the build directory so the next build re-extracts from scratch.</li>
</ul>

<p>None of these regenerate the root filesystem image. Run <code>make</code> afterwards.</p>

<h3>Worked example: the feature that never appeared</h3>

<p>The manual's own example. You build an image with the <code>ctorrent</code> package but without <code>openssl</code>. Later you enable <code>openssl</code> to get SSL support in ctorrent and run <code>make</code>. Buildroot builds openssl, because it has never been built — and leaves ctorrent alone, because ctorrent is already built. The image boots, ctorrent runs, and it still has no SSL. Nothing errors.</p>

<p>The fix is <code>make ctorrent-reconfigure</code> (its configure step has to detect openssl) followed by <code>make</code>, or <code>make clean all</code>. The general lesson, also the manual's: when a build behaves oddly and you are unsure of the consequences of your configuration changes, do a full rebuild. If the problem survives a clean build, it isn't a partial-rebuild artefact.</p>

<p>The same mechanism has a security edge. If you remove a package because of a vulnerability and don't do a full rebuild, its files are still in <code>output/target</code> and still end up in the image. A release build should always be a clean build.</p>

<h2>Adding your own package</h2>

<p>A Buildroot package is a directory with a <code>Config.in</code> (the menu entry), a <code>.mk</code> file (the recipe) and a <code>.hash</code> file (checksums of the downloaded sources). The <a href="https://buildroot.org/downloads/manual/manual.html#adding-packages">Adding new packages</a> chapter provides infrastructures for most build systems — autotools, CMake, Meson, Cargo, Go, Python, kernel modules and more — so a package for a CMake project is mostly metadata. Two package variables matter for security work, and are covered next: <code>&lt;PKG&gt;_IGNORE_CVES</code> and the <code>&lt;PKG&gt;_CPE_ID_*</code> family.</p>

<h2>Buildroot vs Yocto</h2>

<p>Both build embedded Linux from source. They differ in what they consider the product. The table below draws each row from the projects' own documentation.</p>

<table>
  <thead>
    <tr><th></th><th>Buildroot</th><th>Yocto Project</th></tr>
  </thead>
  <tbody>
    <tr><td>Build engine and config</td><td>GNU make plus Kconfig; one <code>.config</code> (<a href="https://buildroot.org/downloads/manual/manual.html#_buildroot_quick_start">manual</a>)</td><td>BitBake, "a generic task execution engine" working through recipes, with OpenEmbedded-Core metadata (<a href="https://docs.yoctoproject.org/overview-manual/yp-intro.html">Yocto intro</a>)</td></tr>
    <tr><td>Unit of customisation</td><td>br2-external trees, overlays, post-build scripts</td><td>Layers: "repositories that contain related sets of instructions", with <code>.bbappend</code> files to modify recipes from other layers</td></tr>
    <tr><td>Output</td><td>Firmware images; no binary packages (FAQ)</td><td>Images plus packages in RPM, DEB or IPK, which can be installed on a running target with dnf, apt or opkg if package management is included</td></tr>
    <tr><td>Incremental builds</td><td>User decides what to rebuild; full rebuild after architecture or toolchain change</td><td>Shared state cache (sstate) "keeps the system from rebuilding packages that have not been touched"</td></tr>
    <tr><td>Releases</td><td>Every 3 months; LTS every odd-numbered year's February release, supported 3 years</td><td>Every 6 months, April and October; an LTS every two years, supported four years (<a href="https://docs.yoctoproject.org/ref-manual/release-process.html">release process</a>)</td></tr>
    <tr><td>SBOM</td><td>CycloneDX via <code>show-info</code> and <code>utils/generate-cyclonedx</code></td><td>SPDX by default, through the <code>create-spdx</code> class (<a href="https://docs.yoctoproject.org/dev-manual/sbom.html">SBOM docs</a>)</td></tr>
    <tr><td>Licence material</td><td><code>make legal-info</code></td><td>License manifest generated during image creation, plus the <code>archiver</code> class for sources (<a href="https://docs.yoctoproject.org/dev-manual/licenses.html">licences</a>)</td></tr>
    <tr><td>Stated drawback</td><td>You must know when a full rebuild is needed</td><td>"A steep learning curve and has many different ways to accomplish similar tasks"; long initial build times</td></tr>
  </tbody>
</table>

<p>How to choose, given those facts:</p>

<ul>
  <li><strong>Choose Buildroot</strong> when the device is fixed-function and you update the whole image at once (A/B partitions or a full-image updater). There is no package manager on the target to keep consistent, and one <code>.config</code> describes the whole system.</li>
  <li><strong>Choose Yocto</strong> when you need to ship individual package updates to devices in the field, when several product variants should share most of their build through layers, or when your SoC vendor's BSP is published only as a Yocto layer.</li>
  <li><strong>Don't choose on build speed alone.</strong> Yocto's docs acknowledge long first builds and then rely on sstate. Buildroot has no equivalent cache and relies on you knowing when to rebuild. The cost lands in different places.</li>
</ul>

<h2>Security: legal-info, SBOM and CVE tracking</h2>

<p>For a product sold in the EU, Buildroot's metadata is most of the raw material for the software bill of materials and vulnerability handling the Cyber Resilience Act expects. The commands:</p>

<h3>make legal-info</h3>

<p>After configuring, <a href="https://buildroot.org/downloads/manual/manual.html#legal-info"><code>make legal-info</code></a> writes <code>output/legal-info/</code>, containing:</p>

<ul>
  <li>a <code>README</code> summarising what was produced, with warnings about what could not be;</li>
  <li><code>buildroot.config</code>, the configuration needed to reproduce the build;</li>
  <li>source code for all packages in <code>sources/</code> and <code>host-sources/</code> (except packages with <code>&lt;PKG&gt;_REDISTRIBUTE = NO</code>), plus applied patches and a <code>series</code> file listing their order;</li>
  <li>a manifest each for host and target packages, listing version and licence, with undefined items marked "unknown";</li>
  <li>licence texts in <code>licenses/</code> and <code>host-licenses/</code>.</li>
</ul>

<p>The manual's caveats are worth repeating to whoever signs off compliance. The output is "based on declarative statements in each of the packages recipes" that may not be fully accurate. It does not include some material you may need, such as the source of some external toolchains and Buildroot itself. And the Libtool patches Buildroot applies to autotools packages are not saved with the sources. Read the README warnings before shipping.</p>

<h3>show-info and a CycloneDX SBOM</h3>

<p><a href="https://buildroot.org/downloads/manual/manual.html#package-details"><code>make show-info</code></a> emits a JSON description of the enabled packages "together with their dependencies, licenses and other metadata". The manual's <a href="https://buildroot.org/downloads/manual/manual.html#_generating_cyclonedx_sbom">CycloneDX section</a> turns that into an SBOM and, optionally, adds NVD vulnerability data:</p>

<pre><code class="language-bash">make show-info | utils/generate-cyclonedx &gt; sbom.cdx.json
cat sbom.cdx.json | support/scripts/cve-check --nvd-path dl/buildroot-nvd/</code></pre>

<p>The manual notes that the CycloneDX output adds no information beyond <code>show-info</code>; its value is that other tools consume the format. <code>make show-info-all</code> describes every package in the tree regardless of configuration and needs no <code>.config</code>; the project uses it for the full-tree SBOM behind <a href="https://security.buildroot.org">security.buildroot.org</a>. Where CycloneDX fits against SPDX for firmware is covered in <a href="/posts/cyclonedx-vs-spdx-firmware/">CycloneDX vs SPDX</a>; what an SBOM has to contain is in <a href="/posts/sbom-for-embedded-firmware/">the SBOM guide for embedded firmware</a>.</p>

<h3>pkg-stats, CPE IDs and ignored CVEs</h3>

<p><code>make pkg-stats</code> produces HTML and JSON reports that include "whether known CVEs (security vulnerabilities) affect the packages in your current configuration" and whether a newer upstream version exists. Running it needs the Python <code>aiohttp</code> module on the host (<a href="https://buildroot.org/downloads/manual/manual.html#requirement-optional">optional packages</a>).</p>

<p>CVE matching is only as good as the package's identity. The <a href="https://buildroot.org/downloads/manual/manual.html#generic-package-reference">generic package reference</a> defines <code>&lt;PKG&gt;_CPE_ID_VENDOR</code>, <code>_PRODUCT</code>, <code>_VERSION</code>, <code>_UPDATE</code> and <code>_PREFIX</code>, defaulting to <code>&lt;pkgname&gt;_project</code>, <code>&lt;pkgname&gt;</code>, the package version, <code>*</code> and <code>cpe:2.3:a</code>. <code>_CPE_ID_VALID = YES</code> declares the defaults correct. For a custom package in your br2-external tree, set these properly or its CVEs won't be matched.</p>

<p><code>&lt;PKG&gt;_IGNORE_CVES</code> tells the CVE tools to skip a CVE, typically because a patch fixes it or the vulnerable code is not built. The manual requires a Makefile comment before every entry:</p>

<pre><code class="language-makefile"># 0001-fix-cve-2020-12345.patch
LIBFOO_IGNORE_CVES += CVE-2020-12345
# only when built with libbaz, which Buildroot doesn't support
LIBFOO_IGNORE_CVES += CVE-2020-54321</code></pre>

<p>(Those CVE numbers are the manual's placeholders.) Patches that fix a vulnerability should also carry a <code>CVE: &lt;identifier&gt;</code> trailer, one per line, per the <a href="https://buildroot.org/downloads/manual/manual.html#additional-patch-documentation">patch documentation rules</a>. Treat each ignore entry as a VEX-style statement: "not affected, because…". Under the CRA's vulnerability-handling and reporting obligations, that justification has to stand up later. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA guide for embedded engineers</a> covers what those obligations are.</p>

<h3>Hardening options in menuconfig</h3>

<p>The top-level <a href="https://gitlab.com/buildroot.org/buildroot/-/blob/master/Config.in"><code>Config.in</code></a> has a "Security Hardening Options" section, under Build options in menuconfig:</p>

<ul>
  <li><code>BR2_PIC_PIE</code> — build PIC and link PIE; default <code>y</code> where the architecture and toolchain support it.</li>
  <li>Stack Smashing Protection — <code>-fstack-protector</code>, <code>-fstack-protector-strong</code> or <code>-fstack-protector-all</code>; defaults to <code>-strong</code> when the toolchain has it.</li>
  <li>RELRO — None, Partial or Full; Full (read-only GOT) is the default when the toolchain supports PIE.</li>
  <li><code>FORTIFY_SOURCE</code> — levels 1 to 3 on glibc toolchains, default Conservative (level 1); requires an optimisation level other than <code>-O0</code>.</li>
</ul>

<p>Nearby, under Build options → Advanced: <code>BR2_REPRODUCIBLE</code>, labelled experimental, which aims for identical binaries from the same configuration, but only when built with the same <code>O=</code> output path. Reproducibility is what lets you show that the image you shipped is the one your SBOM describes.</p>

<h3>Check what actually shipped</h3>

<p>Your SBOM describes the configuration; the image is what an attacker gets. Run <a href="/posts/binwalk-firmware-extraction/">binwalk</a> over the final file in <code>output/images/</code> and compare what you find — leftover debug tools, keys in the overlay, a package you thought you removed without a clean rebuild — with the manifest. And Buildroot builds the bootloader too, so it is the natural place to wire in <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot</a> signing as a post-image step.</p>

<h2>Practical checklist</h2>

<ol>
  <li>Start from an LTS release branch if the product will be supported for years.</li>
  <li>Keep board files, defconfigs and packages in a br2-external tree; save configs with <code>make savedefconfig</code>.</li>
  <li>Make every release build a clean build, in a fixed <code>O=</code> directory if you enable <code>BR2_REPRODUCIBLE</code>.</li>
  <li>Archive <code>output/legal-info/</code>, the CycloneDX SBOM and the <code>pkg-stats</code> report alongside each image.</li>
  <li>Set CPE IDs on your own packages, and justify every <code>_IGNORE_CVES</code> entry in a comment.</li>
  <li>Check the hardening options instead of assuming the defaults suit you.</li>
  <li>Inspect the shipped image, not just the configuration.</li>
</ol>

<p>Related reading: <a href="/posts/openocd-guide/">the OpenOCD guide</a> for bringing up the bootloader over JTAG before there is any Linux to boot.</p>
`;
