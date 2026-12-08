import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "binwalk-firmware-extraction",
  title: "Binwalk: Extracting and Reading Firmware Images (v3 Guide)",
  excerpt:
    "How binwalk finds and extracts what is inside a firmware image: signature scans, recursive extraction, entropy graphs, the v3 Rust rewrite, and what your own image gives away to anyone who runs it.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Engineering",
  faq: [
    {
      q: "Should I use binwalk v2 or v3?",
      a: "Use v3 unless a script depends on a v2-only option. v3 is the Rust rewrite maintained in the ReFirmLabs/binwalk repository; its command-line interface is smaller and does not include v2 options such as the opcode scan or hex diff. Basic usage — binwalk file, binwalk -e, binwalk -Me, binwalk -E — carries over.",
    },
    {
      q: "Why does binwalk -e produce empty or partial directories?",
      a: "Binwalk identifies formats itself but hands most extraction to external tools (sasquatch for SquashFS, jefferson for JFFS2, ubireader for UBI/UBIFS, 7-Zip for CPIO and others). A cargo install does not install them. Run the repository's dependencies script or use the Docker image, which bundles them.",
    },
    {
      q: "The whole image is high entropy and binwalk finds nothing. What now?",
      a: "Flat entropy close to the maximum across the whole file, with no recognised headers, usually means the payload is encrypted rather than compressed — compressed data still sits behind recognisable headers. Look for an unencrypted bootloader or header region, the vendor's update tool, or read the decrypted contents off the device's flash instead.",
    },
    {
      q: "Is it legal to run binwalk on a vendor's firmware?",
      a: "Analysing a file you lawfully obtained is common practice in security research, but licence terms and local law differ. Do not redistribute extracted vendor code, and follow coordinated disclosure for anything you find. Running it on your own product's images is the most useful case anyway.",
    },
  ],
};

export const body = `
<p>Binwalk scans a binary file for the signatures of known formats — compressed streams, filesystems, archives, certificates, executables — and can extract each one it finds. Run <code>binwalk firmware.bin</code> to list what is inside, <code>binwalk -Me firmware.bin</code> to extract everything recursively, and <code>binwalk -E firmware.bin</code> to plot entropy and see which regions are compressed or encrypted. The current release, v3, is a Rust rewrite from the <a href="https://github.com/ReFirmLabs/binwalk">ReFirmLabs/binwalk</a> repository.</p>

<p>That is the attacker's first step against an embedded product, and it should be yours too. Everything binwalk can pull out of your update file, anyone downloading that file can pull out as well.</p>

<h2>What binwalk actually does</h2>

<p>A firmware update file is rarely one thing. A typical Linux-class image is a vendor header, a bootloader, a compressed kernel, a root filesystem and perhaps a configuration partition, concatenated at offsets that were decided by a build script nobody outside the vendor has seen. Binwalk recovers that layout without the build script, in three passes.</p>

<h3>Signature scanning</h3>

<p>Binwalk walks the file looking for magic bytes of the formats it knows — the project keeps the list on its <a href="https://github.com/ReFirmLabs/binwalk/wiki/Supported-Signatures">Supported Signatures</a> wiki page. A match on magic bytes alone is weak evidence; four random bytes will match something in any large file. So v3 then parses the header that should follow and checks that it is self-consistent, and colour-codes each result by how much it could validate:</p>

<ul>
  <li><strong>Green</strong> — high confidence: metadata and at least part of the data were checked.</li>
  <li><strong>Yellow</strong> — medium: the metadata passed sanity checks.</li>
  <li><strong>Red</strong> — low: the magic bytes matched and little else was verified.</li>
</ul>

<p>Treat red hits as leads, not findings. A "JPEG" in the middle of a SquashFS image is usually a coincidence; a JPEG at an offset just after a vendor header is probably a boot logo.</p>

<h3>Extraction</h3>

<p>For each identified region, binwalk carves it out and, where an extractor is available, unpacks it. Binwalk parses some formats with built-in code and delegates the rest to external tools. That split is the single most common source of "it found it but did not extract it":</p>

<table>
  <thead><tr><th>Format</th><th>Binwalk signature name</th><th>Extractor</th></tr></thead>
  <tbody>
    <tr><td>SquashFS</td><td><code>squashfs</code></td><td>sasquatch (patched unsquashfs that tolerates vendor-modified SquashFS)</td></tr>
    <tr><td>JFFS2</td><td><code>jffs2</code></td><td>jefferson</td></tr>
    <tr><td>UBI image</td><td><code>ubi</code></td><td>ubireader_extract_images</td></tr>
    <tr><td>UBIFS image</td><td><code>ubifs</code></td><td>ubireader_extract_files</td></tr>
    <tr><td>CPIO (ASCII)</td><td><code>cpio</code></td><td>7zz</td></tr>
    <tr><td>YAFFS2</td><td><code>yaffs</code></td><td>unyaffs</td></tr>
    <tr><td>UEFI capsule / PI volume</td><td><code>uefi_capsule</code>, <code>uefi_pi_volume</code></td><td>uefi-firmware-parser</td></tr>
  </tbody>
</table>

<p>Source: the extractor column of the binwalk v3 signature list. Several vendor-specific encrypted containers (for example D-Link's encrypted firmware format) have built-in handlers.</p>

<h3>Entropy analysis</h3>

<p>Entropy here is Shannon entropy per byte, on a scale from 0 (no randomness) to 8 (indistinguishable from random). Plain code and strings sit well below the top of the scale; compressed and encrypted data both sit near it, because both remove redundancy. Binwalk plots entropy against file offset, and that graph answers the question signature scanning cannot: what is in the regions with no recognisable header?</p>

<h2>Installing binwalk v3</h2>

<p>The project documents three routes. All three are on the repository wiki; these are the commands as written there.</p>

<p><strong>Docker</strong> (the project calls this the easiest; it bundles every external extractor):</p>

<pre><code class="language-bash">git clone https://github.com/ReFirmLabs/binwalk
cd binwalk
sudo ./build_docker.sh
# run against firmware.bin in the current directory
sudo docker run -t -v "$PWD":/analysis binwalkv3 -Me firmware.bin
</code></pre>

<p><strong>Cargo</strong> (installs the binary only — not the extractors):</p>

<pre><code class="language-bash">cargo install binwalk
</code></pre>

<p><strong>From source on Ubuntu</strong>, which is also how you get the external extractors without Docker:</p>

<pre><code class="language-bash">git clone https://github.com/ReFirmLabs/binwalk
sudo ./binwalk/dependencies/ubuntu.sh   # extractors + build deps
cd binwalk
cargo build --release                   # binary in target/release/binwalk
</code></pre>

<p>Two documented limits worth knowing before you start: binwalk needs at least as much free memory as the file it is analysing, and its results are only as good as its signature list.</p>

<h2>v3 versus v2</h2>

<p>Binwalk v2 was a Python tool with a plugin system and a wide set of options. v3 is a rewrite in Rust, focused on speed and on validating what it reports. In practice:</p>

<ul>
  <li><strong>Output is validated.</strong> v3 parses headers before reporting and colours results by confidence; v2 reported more raw magic-byte hits, which is where much of its false-positive noise came from.</li>
  <li><strong>The CLI is smaller.</strong> v3's options are the ones listed below. v2 options such as <code>-A</code> (opcode scan), <code>-W</code> (hex diff) and <code>--dd</code> (custom extraction rules) are not in v3's argument parser.</li>
  <li><strong>The output directory flag changed.</strong> v3 uses <code>-d</code> / <code>--directory</code> (default <code>extractions</code>).</li>
  <li><strong>JSON logging</strong> via <code>-l</code> makes it scriptable, and the core is usable as a Rust library.</li>
</ul>

<p>If an old blog post's command fails under v3, it is almost always one of the removed v2 flags.</p>

<h2>The v3 options you will use</h2>

<table>
  <thead><tr><th>Flag</th><th>What it does</th></tr></thead>
  <tbody>
    <tr><td><code>-e</code>, <code>--extract</code></td><td>Extract known file types</td></tr>
    <tr><td><code>-M</code>, <code>--matryoshka</code></td><td>Recursively scan extracted files</td></tr>
    <tr><td><code>-E</code>, <code>--entropy</code></td><td>Generate an entropy graph (cannot be combined with <code>-e</code>)</td></tr>
    <tr><td><code>-p</code>, <code>--png</code></td><td>Save the entropy graph to a named PNG</td></tr>
    <tr><td><code>-c</code>, <code>--carve</code></td><td>Carve both known and unknown contents to disk</td></tr>
    <tr><td><code>-a</code>, <code>--search-all</code></td><td>Search for all signatures at all offsets</td></tr>
    <tr><td><code>-y</code>, <code>--include</code></td><td>Only scan for the named signatures</td></tr>
    <tr><td><code>-x</code>, <code>--exclude</code></td><td>Skip the named signatures</td></tr>
    <tr><td><code>-d</code>, <code>--directory</code></td><td>Extraction directory (default <code>extractions</code>)</td></tr>
    <tr><td><code>-l</code>, <code>--log</code></td><td>Write JSON results to a file (<code>-</code> for stdout)</td></tr>
    <tr><td><code>-L</code>, <code>--list</code></td><td>List supported signatures and extractors</td></tr>
    <tr><td><code>-t</code>, <code>--threads</code></td><td>Set the thread count</td></tr>
    <tr><td><code>-s</code>, <code>--stdin</code></td><td>Read data from standard input</td></tr>
    <tr><td><code>-q</code> / <code>-v</code></td><td>Quiet / show all results during recursive extraction</td></tr>
  </tbody>
</table>

<p>Source: <code>src/cliparser.rs</code> in the v3 repository. Run <code>binwalk --help</code> on your build; the list moves.</p>

<h2>A working session</h2>

<p>The sequence below is the one worth making a habit. Commands only — the output depends entirely on the image, and pasting someone else's output would teach you to expect a layout your image does not have.</p>

<pre><code class="language-bash"># 1. What is in here, and how confident is binwalk about each hit?
binwalk firmware.bin

# 2. Where are the compressed or encrypted regions?
binwalk -E -p firmware-entropy.png firmware.bin

# 3. Extract everything, recursing into what comes out
binwalk -Me -d out firmware.bin

# 4. Cut noise from image formats when hunting for filesystems
binwalk --exclude=jpeg,png,gif firmware.bin

# 5. Machine-readable results for a CI check
binwalk -l results.json firmware.bin
</code></pre>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Run steps 1–3 on one real image you are allowed to publish output from (your own product's update file, or a vendor image whose licence allows redistribution — name it, with version and download URL). Paste the actual <code>binwalk</code> scan table, the actual entropy PNG, and the top-level <code>tree -L 2</code> of the extraction directory. Note the binwalk version (<code>binwalk --version</code>). Do not reconstruct any of it.</blockquote>

<h3>Reading the result</h3>

<p>Work from the scan table and the entropy graph together:</p>

<ul>
  <li><strong>A header at offset 0, then a kernel, then a filesystem</strong> is the common Linux layout. The kernel is often a uImage or a raw compressed stream; the filesystem is usually SquashFS on NOR flash and UBI/UBIFS on NAND.</li>
  <li><strong>A high-entropy plateau that lines up with a recognised compressed signature</strong> is compression. Expected and fine.</li>
  <li><strong>A high-entropy plateau with no signature at its start</strong> is the interesting case. Either the format is unknown to binwalk, or it is encrypted. Check the bytes immediately before the plateau for a vendor header carrying a length and an IV-sized field.</li>
  <li><strong>Flat, near-maximum entropy across the entire file</strong>, with nothing recognised, almost always means the whole update is encrypted. Binwalk has done its job: it has told you that this file will not give anything up on its own.</li>
  <li><strong>Small dips inside a high plateau</strong> are often padding or block boundaries; on an encrypted image they can hint at the cipher's block or sector size.</li>
</ul>

<h3>When extraction fails</h3>

<ul>
  <li><strong>Empty directory for a SquashFS hit</strong>: sasquatch missing, or a vendor-modified compressor variant. Run <code>binwalk -L</code> to see which extractors binwalk can find.</li>
  <li><strong>UBI found, nothing inside</strong>: ubireader missing, or the image is a raw NAND dump with out-of-band (spare) bytes interleaved. Strip the OOB data before extraction; binwalk does not know your NAND geometry.</li>
  <li><strong>JFFS2 extracts as garbage</strong>: wrong endianness or erase-block size assumptions; common on big-endian MIPS targets.</li>
  <li><strong>Lots of red hits, no structure</strong>: you are probably looking at encrypted or raw MCU firmware. A bare-metal Cortex-M image has no filesystem; binwalk will find a few strings and perhaps a certificate, and that is the correct answer.</li>
</ul>

<h2>Getting a firmware image in the first place</h2>

<p>Binwalk needs a file. There are three ways to get one, in increasing order of effort.</p>

<ol>
  <li><strong>The vendor update file.</strong> Support pages, update servers, mobile-app bundles. Capturing the device's own update download is often enough. This is the case that matters most for defenders, because it is the one that requires no access to your hardware.</li>
  <li><strong>Reading the flash chip.</strong> For external SPI NOR flash, a clip on the SOIC-8 package and a programmer driven by <code>flashrom</code> reads the whole chip. Hold the SoC in reset or the read will fight the processor for the bus. The dump contains everything, including partitions the update file never carries — bootloader environment, calibration, sometimes keys.</li>
  <li><strong>Through the debug port.</strong> If JTAG or SWD is live, the debugger can read internal and external memory. If it reports that the part is locked, see <a href="/posts/reading-jtag-output-locked-out/">what a locked-out JTAG response actually tells you</a>; the <a href="/posts/jtag-swd-connector-pinout-reference/">JTAG and SWD pinout reference</a> covers finding the header.</li>
</ol>

<blockquote class="fill-me"><strong>‹FILL›</strong> — One real flash read from your bench: the board (or a generic description if under NDA), the flash part number, the programmer and clip, the exact <code>flashrom</code> command line you ran, and whether you had to hold the SoC in reset. A photo of the clip on the chip. Then the <code>binwalk</code> scan of that dump next to the scan of the same product's update file, and what the dump contained that the update file did not.</blockquote>

<h2>The defender's version of this exercise</h2>

<p>Run binwalk against your own release artefact before every release, and read the result as an attacker would. The questions that matter:</p>

<ul>
  <li><strong>Does the filesystem extract cleanly?</strong> If it does, everything in it is public: binaries for offline reverse engineering, configuration, default credentials, hard-coded API endpoints, private keys someone forgot to exclude from the image.</li>
  <li><strong>What secrets are in the extracted tree?</strong> Search it — <code>grep -r "BEGIN .*PRIVATE KEY" out/</code>, <code>/etc/shadow</code>, files named <code>*.pem</code>, <code>*.key</code>, cloud credentials in config files.</li>
  <li><strong>What versions ship?</strong> The extracted tree is the honest input for your <a href="/posts/sbom-for-embedded-firmware/">firmware SBOM</a>: BusyBox, OpenSSL and kernel versions read from the binaries, not from the build manifest.</li>
  <li><strong>Is the image encrypted at rest and in transit?</strong> If the payload is meant to be confidential, the entropy graph should be flat and high outside a small, plaintext header. If you can read it with binwalk, so can everyone.</li>
</ul>

<p>Encryption and signing are different properties. Encrypting the update keeps your code and any embedded data confidential; it does not stop an attacker from flashing something else. Signing — and a bootloader that refuses unsigned images — is what stops that; see <a href="/posts/secure-boot-isnt-just-turn-it-on/">why secure boot is a chain, not a switch</a>. MCUboot, for instance, supports both: signed images, plus optionally encrypted images that are decrypted with a key held on the device.</p>

<p>Under the EU Cyber Resilience Act, both show up directly. The essential requirements ask for protection of the confidentiality and integrity of stored data and code, and for products to ship without known exploitable vulnerabilities — a hard-coded credential that falls out of <code>binwalk -Me</code> fails both. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA overview</a> covers what that means in practice.</p>

<h3>A release-gate check</h3>

<pre><code class="language-bash">#!/bin/sh
# Fail the release if the update file extracts to anything that looks secret.
set -eu
img="$1"
work=$(mktemp -d)
binwalk -Me -q -d "$work" "$img"
if grep -rlE "BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY" "$work"; then
  echo "private key material in release image" >&2
  exit 1
fi
</code></pre>

<p>It is crude on purpose. It runs on every build, it catches the most expensive mistake, and it is a starting point for the checks specific to your product.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — From your own work: one thing binwalk found in a shipping (or near-shipping) image that should not have been there — the category of finding, how it got into the build, and the build-system change that stopped it recurring. Anonymise as needed. This is the paragraph a content farm cannot write.</blockquote>

<h2>Related</h2>

<ul>
  <li><a href="/posts/secure-boot-isnt-just-turn-it-on/">Secure boot isn't "just turn it on"</a> — signing, verification and MCUboot</li>
  <li><a href="/posts/voltage-glitching-side-channel-attacks/">Voltage glitching and side-channel attacks</a> — when the image is locked inside the chip</li>
  <li><a href="/posts/reading-jtag-output-locked-out/">Reading JTAG output when you are locked out</a></li>
  <li><a href="/posts/sbom-for-embedded-firmware/">SBOMs for embedded firmware</a></li>
</ul>
`;
