// v3.C — 3D NAND flash for embedded designers.
// Primary keyword: "3d nand flash". Secondaries: "3d nand", "slc vs mlc vs tlc", "raw nand vs emmc".
// Sources fetched 2027-01-01: Kioxia "BiCS FLASH" technology page; Micron press release
// "Micron Ships World's First 176-Layer NAND" (9 Nov 2020); Kioxia tech brief "Analyzing Managed
// Flash Device Lifetime Reliability Part 2: Understanding NAND Flash Memory Data Retention"
// (Mar 2024, Rev 1.0); Beekman & Wong (Kioxia), "11 Myths About NAND Flash", Electronic Design;
// Micron MT29F2G08ABAGAH4 2Gb SLC automotive NAND datasheet (m79a, Rev. F 03/20, TI E2E copy);
// Linux MTD docs: UBI (linux-mtd.infradead.org/doc/ubi.html) and UBIFS (doc/ubifs.html);
// Linux kernel docs: MTD NAND driver API, fscrypt; Linux devicetree bindings nand-property.yaml,
// raw-nand-chip.yaml, raw-nand-property.yaml; Buildroot fs/ubi/Config.in and fs/ubifs/Config.in;
// NIST SP 800-88 Rev. 1 (Table A-8, §2.4), SP 800-88r2 FAQ and csrc.nist.gov r2 publication page.
// No C example on this page; the devicetree fragment uses only properties from the fetched bindings.
// Wear and bad-block arithmetic is derived from the Micron datasheet and UBI doc figures.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "3d-nand-flash",
  title: "3D NAND Flash: How It Works and What Embedded Designs Need",
  excerpt:
    "How 3D NAND stacks cells, what SLC, MLC, TLC and QLC trade away, and the ECC, bad-block, UBI and secure-erase rules for raw NAND in embedded devices.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is 3D NAND less reliable than planar NAND?",
      a: "Not inherently. 3D NAND exists because shrinking planar cells left too few electrons per cell; Kioxia describes stacking as a way to add cells per unit area without that shrink. Reliability is set per part by the vendor's endurance, retention and ECC specification, and it varies far more with bits per cell (SLC vs TLC vs QLC) than with 2D vs 3D.",
    },
    {
      q: "Should I use raw NAND or eMMC in a new embedded Linux design?",
      a: "Raw NAND means your software owns ECC, bad blocks and wear levelling (UBI/UBIFS on Linux). eMMC, UFS and SD are managed NAND: a controller inside the package does that and presents a block device, so you use an ordinary block filesystem instead. Managed parts cost less engineering; raw SLC NAND gives you control and visibility of the flash's health.",
    },
    {
      q: "Can I run UBIFS on an eMMC or SD card?",
      a: "No. The Linux MTD documentation states that UBI works with bare flash and does not work with consumer flashes such as MMC, eMMC, SD and USB drives, and that UBIFS does not work on top of block devices. Those devices already contain a flash translation layer that emulates a block device.",
    },
    {
      q: "Does overwriting a NAND file actually erase the data?",
      a: "Not reliably. NIST SP 800-88 Rev. 1 notes that flash devices may contain spare cells and perform wear levelling, so a user may be unable to overwrite every location where data was stored. On raw NAND the old copy stays in an unerased block until garbage collection erases it. Encrypting data at rest and destroying the key is the dependable approach.",
    },
    {
      q: "How many program/erase cycles does NAND flash last?",
      a: "Read the datasheet for your exact part; it varies by cell type, generation and the ECC assumed. As examples from vendor sources, the Micron MT29F2G08 SLC part is rated for 100,000 cycles, and a Kioxia article gives typical SLC at 24 nm as 50–60k cycles and MLC at 15 nm as 3k cycles.",
    },
  ],
};

export const body = `
<p>3D NAND flash is NAND flash memory whose cells are stacked vertically in tens to hundreds of layers instead of laid out in a single plane, so density grows by adding layers rather than by shrinking each cell. Each cell still stores one to four bits as a trapped charge (SLC, MLC, TLC, QLC), data is still written in pages and erased in much larger blocks, and it still needs error correction, bad-block management and wear levelling. For an embedded designer the 3D part mostly changes capacity and cost per bit; the design rules come from the NAND underneath.</p>

<p>This page covers how the stacking works, what each extra bit per cell costs, and what a board and its software must do to keep data on raw NAND intact, then the security side: what happens to data that was "deleted", and what an attacker gets from a desoldered chip.</p>

<h2>Planar vs 3D NAND</h2>

<p>Planar NAND packs cells side by side on the wafer surface and gets denser by making them smaller. Kioxia's <a href="https://www.kioxia.com/en-jp/rd/technology/bics-flash.html">BiCS FLASH technology page</a> names the problem with that: there are limits to miniaturisation, and the number of electrons stored in one memory cell falls as cells shrink, so small leaks start to affect data stability. The 3D approach increases the number of memory cells per unit area by stacking the planar structure vertically.</p>

<p>In Kioxia's structure, plate-shaped control-gate electrodes alternate with insulating layers; holes are punched through the whole stack at once and filled with a charge storage film around a central column. Each layer crossing the column is one cell, and a column of them forms a NAND string. Kioxia lists its commercial BiCS FLASH generations as 48 layers in 2015, 96 in 2018, 112 in 2020 and 162 in 2022, and more than 200 layers achieved as of March 2023.</p>

<h3>Floating gate vs charge trap</h3>

<p>Classic planar NAND stores charge on a <strong>floating gate</strong>, a conductive storage node isolated by oxide. A <strong>charge trap</strong> cell stores it in an insulating film instead. Micron's <a href="https://investors.micron.com/news/press-release/2020/Micron-Ships-Worlds-First-176-Layer-NAND-Delivering-A-Breakthrough-in-Flash-Memory-Performance-and-Density-11-09-2020/default.aspx">176-layer announcement</a> (9 November 2020) describes the company transitioning its NAND cell technology from legacy floating gate to charge trap, combined with a replacement-gate architecture that uses highly conductive metal wordlines, and its CMOS-under-array technique, which builds the memory stack over the chip's logic. None of this changes how firmware talks to the chip; it shows up as capacity, speed and the numbers in the datasheet.</p>

<h2>SLC, MLC, TLC, QLC: bits per cell</h2>

<p>A NAND cell stores data as a threshold voltage. Kioxia's <a href="https://americas.kioxia.com/content/dam/kioxia/en-us/business/memory/mlc-nand/asset/KIOXIA_NAND_Flash_Data_Retention_Technical_Brief.pdf">data retention tech brief</a> defines the classes: SLC stores one bit per cell, MLC two, TLC three and QLC four. <em>n</em> bits need 2<sup><em>n</em></sup> distinguishable voltage levels (derived): 2 for SLC, 4 for MLC, 8 for TLC, 16 for QLC, all squeezed into roughly the same voltage window.</p>

<p>That is the whole trade-off. The brief shows a TLC cell's eight voltage distributions, evenly spaced at the start of life, becoming wider and shifting negative as P/E cycles and temperature stress accumulate. The closer together the levels, the less drift it takes to turn one into its neighbour. More bits per cell means cheaper storage, lower endurance, shorter retention and stronger ECC. Kioxia's engineers, writing in <a href="https://www.electronicdesign.com/technologies/embedded/digital-ics/memory/article/21802147/kioxia-11-myths-about-nand-flash">"11 Myths About NAND Flash"</a>, give typical endurance as 50–60k cycles for SLC at the 24 nm generation and 3k cycles for MLC at 15 nm, and point out that the write/erase limit and the ECC requirement differ between SLC, MLC and TLC. Endurance figures for TLC and QLC are not given here because they vary by part; take them from the datasheet of the part you are buying.</p>

<h2>Pages, blocks, and why NAND is awkward</h2>

<p>NAND reads and programs in <strong>pages</strong> and erases only whole <strong>blocks</strong>. A program can only change bits from 1 to 0; getting them back to 1 takes an erase of the entire block. Micron's <a href="https://e2e.ti.com/cfs-file/__key/communityserver-discussions-components-files/791/MT29F2G08ABAGAH4.pdf">MT29F2G08ABAGAH4 datasheet</a>, a 2 Gb SLC automotive part, makes the structure concrete:</p>

<table>
  <thead><tr><th>Parameter</th><th>MT29F2G08 (x8)</th></tr></thead>
  <tbody>
    <tr><td>Page</td><td>2,176 bytes: 2,048 data + 128 spare</td></tr>
    <tr><td>Block</td><td>64 pages (128 KB + 8 KB spare)</td></tr>
    <tr><td>Device</td><td>2,048 blocks in 2 planes of 1,024</td></tr>
    <tr><td>Read page / program page / erase block</td><td>70 µs / 220 µs typ / 2 ms typ</td></tr>
    <tr><td>Endurance</td><td>100,000 PROGRAM/ERASE cycles</td></tr>
    <tr><td>Uncycled data retention</td><td>10 years, 24/7 at 85 °C</td></tr>
    <tr><td>Minimum valid blocks (NVB)</td><td>2,008 of 2,048</td></tr>
    <tr><td>Minimum required ECC</td><td>8-bit ECC per 544 bytes</td></tr>
  </tbody>
</table>

<p>The spare (out-of-band, OOB) area is where ECC parity and bad-block markers live. Because you cannot rewrite a page in place, any update to stored data means writing it somewhere else and erasing the old block later, which is the job of a flash translation layer or a flash filesystem.</p>

<h2>Error correction is mandatory</h2>

<p>Raw NAND returns bit errors in normal operation, and the datasheet tells you how many the host must correct. For the Micron part above it is 8 bits per 544 bytes; a 2,176-byte page is exactly four 544-byte codewords (derived). That part also has an optional on-die 8-bit ECC, disabled by default and switched on with SET FEATURES. The Kioxia myths article puts it plainly: raw NAND requires the host to implement ECC, while serial NAND, e.MMC, UFS and Kioxia's BENAND include it.</p>

<p>On Linux, the devicetree bindings describe the ECC you want from the controller. <a href="https://github.com/torvalds/linux/blob/master/Documentation/devicetree/bindings/mtd/nand-property.yaml"><code>nand-property.yaml</code></a> defines <code>nand-ecc-algo</code> (hamming, bch or rs), <code>nand-ecc-strength</code> (bits corrected per step) and <code>nand-ecc-step-size</code> (bytes per step), and <code>nand-ecc-engine</code> for choosing the controller's engine, the chip's on-die engine or an external one. <code>raw-nand-property.yaml</code> adds <code>nand-on-flash-bbt</code>, which keeps a bad block table in flash instead of scanning every block's OOB at boot. A fragment for a part like the MT29F2G08:</p>

<pre><code>nand@0 {
    reg = &lt;0&gt;;
    nand-ecc-algo = "bch";
    nand-ecc-strength = &lt;8&gt;;
    nand-ecc-step-size = &lt;512&gt;;
    nand-on-flash-bbt;
};</code></pre>

<p>Eight correctable bits per 512 bytes is at least as strong as the datasheet's eight per 544 (derived: same correction over fewer bytes). The binding notes that the interpretation of strength and step size is implementation-defined, so confirm what your NAND controller actually supports and that its parity fits in the 128 spare bytes. The kernel's <a href="https://docs.kernel.org/driver-api/mtdnand.html">MTD NAND driver API</a> also describes a legacy software ECC of 3 bytes per 256 bytes of data; check what any scheme corrects per step against the datasheet before relying on it.</p>

<h2>Bad blocks, read disturb and retention</h2>

<p><strong>Factory bad blocks.</strong> The Micron datasheet allows up to 40 invalid blocks at shipment (2,048 − 2,008, derived) and guarantees only the first blocks (block 0, and blocks 0–7 on this part) valid with ECC at shipment. The factory marks a bad block with <code>00h</code> in the first spare byte (byte 2,048 on x8) of the block's first page. System software should read that marker on every block before any PROGRAM or ERASE and build a bad block table, because an erase may wipe the marker and the information cannot be recovered. The datasheet's other precautions: always check status after a PROGRAM or ERASE, use the minimum required ECC, and use bad block management and wear levelling.</p>

<p><strong>Grown bad blocks.</strong> More blocks fail with use. The Kioxia article puts the share of good blocks that fail before the rated cycle limit on the order of 0.1%, which is small but not zero, so flash management software must be able to retire blocks.</p>

<p><strong>Read disturb and program disturb.</strong> The <a href="http://www.linux-mtd.infradead.org/doc/ubifs.html">UBIFS documentation</a> explains that a page read can introduce a persistent bit change in another page of the same block, and that programming one page can flip bits in another. ECC fixes each error, but errors accumulate; a page that is rarely read can collect flips until they become uncorrectable. These errors disappear when the block is erased, so the remedy is to rewrite data whose correctable error count is rising.</p>

<p><strong>Retention.</strong> Kioxia's tech brief states that retention time is highly influenced by P/E cycle count and ambient temperature: more cycles and more heat mean shorter retention, so estimate it at end of life at your worst-case temperature. The myths article gives a nominal retention specification of one year for NAND, valid only at the stated temperature, cycle limit and ECC.</p>

<h2>Raw NAND vs managed NAND (eMMC, UFS, SD)</h2>

<p>Managed NAND packages raw NAND with a controller. Kioxia's brief defines a managed flash device as one that combines raw NAND and an intelligent controller in one package for internal memory management. The controller runs a <strong>flash translation layer (FTL)</strong> that maps logical sectors onto physical pages, corrects errors, retires bad blocks and levels wear, and presents the whole thing as a block device.</p>

<table>
  <thead><tr><th></th><th>Raw NAND</th><th>Managed NAND (eMMC, UFS, SD)</th></tr></thead>
  <tbody>
    <tr><td>Interface</td><td>Parallel ONFI or SPI NAND; needs a NAND controller</td><td>MMC, UFS or SD host interface</td></tr>
    <tr><td>ECC, bad blocks, wear levelling</td><td>Your software (MTD, UBI)</td><td>Inside the device's controller</td></tr>
    <tr><td>Linux filesystem</td><td>UBI + UBIFS</td><td>A block filesystem (ext4, F2FS and others)</td></tr>
    <tr><td>Visibility</td><td>Every bit-flip, erase count and bad block</td><td>Whatever health reporting the vendor exposes</td></tr>
    <tr><td>Part changes</td><td>ECC and geometry must be revalidated for a new part</td><td>Usually transparent to software</td></tr>
  </tbody>
</table>

<p>The two stacks do not mix. The <a href="http://www.linux-mtd.infradead.org/doc/ubi.html">UBI documentation</a> puts it in a "big red note": UBI is not an FTL, works with bare flash, and does not work with MMC, eMMC, SD, microSD, CompactFlash or USB drives.</p>

<h2>Linux on raw NAND: MTD, UBI and UBIFS</h2>

<p>The Linux stack has three layers, per the UBIFS docs: <strong>MTD</strong> gives uniform access to flash chips (<code>/dev/mtd0</code>); <strong>UBI</strong> runs on an MTD device and provides volumes, wear levelling and bad-block handling; <strong>UBIFS</strong> is a journaling filesystem on top of a UBI volume.</p>

<ul>
  <li><strong>Wear levelling across the whole chip.</strong> UBI maps logical eraseblocks to physical ones and moves data from worn blocks to less worn ones, so repeated writes to one logical block are spread over all physical blocks.</li>
  <li><strong>Bad blocks.</strong> UBI keeps reserved blocks and substitutes them transparently when a block goes bad. The default reserve is 20 blocks per 1,024, which for a 2,048-block chip is 40 (derived), the same as the Micron part's worst-case factory bad-block count.</li>
  <li><strong>Scrubbing.</strong> When UBI sees a correctable bit-flip it moves that block's data to a fresh block. It only notices on reads, so data that is never read is never scrubbed; the UBIFS docs suggest a background reader as a possible fix, not yet implemented in UBI.</li>
  <li><strong>Power-cut tolerance.</strong> Both UBI and UBIFS were designed to tolerate power cuts. The UBIFS docs report UBIFS surviving more than 100,000 power cuts in stress tests on OneNAND, while noting that the authors never tested on MLC and that MLC's "paired pages", where a power cut during one page's program can corrupt an earlier paired page, are not yet handled.</li>
  <li><strong>Integrity of boot images.</strong> UBI static volumes are read-only and protected by CRC-32, and the UBI docs recommend them for the kernel, initramfs and device tree. A CRC catches corruption, not tampering; the difference is covered in <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature</a>.</li>
</ul>

<p>The image parameters have to match the chip. In a <a href="/posts/buildroot-embedded-linux/">Buildroot</a> build, the <code>BR2_TARGET_ROOTFS_UBI_PEBSIZE</code> default is 0x20000 (128 KiB) and <code>BR2_TARGET_ROOTFS_UBIFS_MINIOSIZE</code> 0x800 (2,048 bytes), matching the MT29F2G08's block and page. The default LEB size, 0x1F800, is 126 KiB: per the UBI docs, a 128 KiB block with 2,048-byte pages leaves 126 KiB when the chip has sub-pages and 124 KiB when it does not. Get this wrong and the image will not attach.</p>

<h3>NAND vs NOR, briefly</h3>

<p>NOR flash is the other common flash type, and the comparison deserves its own page. Two points from the Kioxia myths article are enough here: NOR has largely migrated to a serial interface, and code is often shadowed from NAND-based storage into DRAM for execution rather than run from the flash itself.</p>

<h2>Worked examples</h2>

<h3>1. Failure case: a settings block written without wear levelling</h3>

<p>Suppose a device stores its configuration and a counter in one dedicated NAND block, written directly through MTD by erasing the block and rewriting it once a minute. On the MT29F2G08 that block is rated for 100,000 cycles. At 1,440 writes a day it reaches the rated endurance in 100,000 ÷ 1,440 ≈ 69 days (derived). After that, errors increase until the ECC cannot correct them and the configuration no longer reads back.</p>

<p>Put the same data in a file on UBIFS and the erases are spread across the partition. Across all 2,008 guaranteed-good blocks, the chip's total erase budget is 2,008 × 100,000 cycles; at 1,440 block erases a day that is roughly 380 years (derived upper bound, ignoring UBI and UBIFS overhead and write amplification, which reduce it). The realistic figure is lower, but the difference between months and decades comes from wear levelling alone. Conclusion: never rewrite a fixed block on raw NAND; let UBI own the flash.</p>

<h3>2. Failure case: ECC weaker than the part requires</h3>

<p>Suppose a board was brought up with an early NAND part and a controller ECC configured to correct one bit per step. A cost-down swaps in a part whose datasheet requires 8-bit ECC per 544 bytes. Units leave the factory working, because fresh flash has few errors. In the field, program and read disturb add bit flips; once a codeword has two, a one-bit-per-step code can no longer correct it. If that page holds UBIFS's index or the kernel, the unit no longer boots. Software updates cannot fix flash that has already lost data, and the wrong ECC layout is written into every page already programmed, so a fix means reformatting.</p>

<p>Conclusion: the required ECC strength is a per-part number from the datasheet's error-management table. Treat it as part of the part qualification, set <code>nand-ecc-strength</code> and <code>nand-ecc-step-size</code> to meet it, and re-qualify on every second-source or die revision.</p>

<h3>3. Chip-off: what an attacker gets from an unencrypted NAND</h3>

<p>Suppose an attacker desolders the NAND from a unit and reads it in a programmer. On raw NAND they get every page including the spare area, in the physical order the chip holds it. After stripping ECC bytes and reassembling UBI volumes, the image unpacks the same way as any firmware dump; <a href="/posts/binwalk-firmware-extraction/">binwalk hands UBI and UBIFS images to ubireader</a>. What comes out is not only the current filesystem: blocks holding superseded data that garbage collection has not yet erased still contain older copies of files, including any Wi-Fi credentials, tokens or keys the device wrote and later "deleted".</p>

<p>Conclusion: anything that must stay confidential after a unit is lost, returned or resold must be encrypted at rest with a key the flash never holds, which is the subject of the next section.</p>

<h2>Security: remanence, secure erase and encryption at rest</h2>

<p>Flash does not overwrite in place, so "delete" and even "overwrite" usually leave the old data somewhere on the chip. <a href="https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-88r1.pdf">NIST SP 800-88 Rev. 1</a> says so directly: flash devices may contain spare cells and perform wear levelling, making it infeasible for a user to sanitise all previous data by overwriting, because the device may not allow direct addressing of every location where data was stored. For embedded flash on boards and devices, its Table A-8 gives Clear as a reset to factory settings if the device supports it, lists Purge as not applicable, and says to destroy the flash chip separately if it can be identified and removed, otherwise the whole board.</p>

<p>Rev. 1 has been superseded: NIST published SP 800-88 Rev. 2 in September 2025. Its <a href="https://csrc.nist.gov/files/pubs/sp/800/88/r2/final/docs/sp800-88r2-faq.pdf">FAQ</a> explains that Rev. 2 no longer lists per-media techniques and refers to industry standards such as IEEE 2883 instead, that multi-pass overwriting is unnecessary and can significantly degrade the lifespan of flash-based media, and that cryptographic erase is valid only if no sensitive data was stored in plaintext before the encryption keys were established, the algorithm has at least 128-bit security strength, and the keys are zeroised.</p>

<p>For a product, that points to three design decisions made before the first unit ships:</p>

<ul>
  <li><strong>Encrypt from the first write.</strong> Cryptographic erase only works if plaintext never reached the flash. On Linux, the kernel's <a href="https://docs.kernel.org/filesystems/fscrypt.html">fscrypt</a> supports UBIFS as well as ext4 and F2FS and encrypts file contents and filenames, but not other metadata such as file sizes and permissions.</li>
  <li><strong>Keep the key off the flash.</strong> Derive or store the data-encryption key in the SoC's protected key storage or a secure element, so a chip-off dump has ciphertext and no key. Verifying the code that handles the key is what <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot</a> is for.</li>
  <li><strong>Make "factory reset" mean key destruction.</strong> Zeroising the key is the only reset that reliably covers the blocks a wear-levelling layer has left behind.</li>
</ul>

<h2>Checklist for a raw NAND design</h2>

<ul>
  <li>Take endurance, retention, NVB and minimum ECC from the exact part's datasheet; re-check on every second source.</li>
  <li>Configure controller ECC to meet or exceed the required strength, and confirm the parity fits the spare area.</li>
  <li>Scan factory bad-block markers before the first erase, and keep a bad block table.</li>
  <li>Use UBI for everything writable; never rewrite fixed blocks through raw MTD.</li>
  <li>Match UBI image parameters (PEB, minimum I/O, sub-page, LEB) to the chip.</li>
  <li>Plan for data that is rarely read: read disturb and retention loss are only corrected when something reads and scrubs it.</li>
  <li>Encrypt user data and secrets at rest from day one, with the key outside the flash.</li>
</ul>
`;
