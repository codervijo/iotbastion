// v3.C — ASIC vs FPGA, for embedded and security engineers.
// Primary keyword: "asic vs fpga". Secondaries: "fpga vs asic", "fpga bitstream encryption".
// Sources fetched 2027-01-01: AMD UG474 7 Series CLB guide (CLB overview page); AMD UG470
// 7 Series FPGAs Configuration User Guide v1.17 (5 Dec 2023) — configuration overview, Master
// modes, design considerations, Bitstream Security chapter (AES, HMAC, key loading, ICAPE2,
// eFUSE / FUSE_CNTL); AMD UG908 7 Series Bitstream Settings and 7 Series encrypted-file pages;
// AMD UG570 UltraScale configuration (AES System Overview, RSA Authentication pages);
// AMD DS190 Zynq-7000 SoC Overview v1.11.1 (2 Jul 2018); Lattice blog "How FPGAs help Advance,
// Protect A&D Design" (Nexus security); Ender, Moradi, Paar, "The Unpatchable Silicon",
// USENIX Security 2020 (full paper PDF); Ruhr-Universität Bochum press release (news.rub.de/node/6460);
// Kuon & Rose, "Measuring the Gap Between FPGAs and ASICs", IEEE TCAD 26(2), Feb 2007;
// Wikipedia "Application-specific integrated circuit" (mask sets, gate arrays, structured ASIC);
// Cambridge SoC design-pattern notes (structured ASIC); Regulation (EU) 2024/2847 Annex I.
// No code example on this page. Break-even expression is derived algebra, no figures invented.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "asic-vs-fpga",
  title: "ASIC vs FPGA: Cost, Performance and Bitstream Security",
  excerpt:
    "ASIC vs FPGA compared: what the fabric is made of, NRE vs unit cost, the measured speed and power gap, SoC FPGAs, and how FPGA bitstreams get stolen.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is an FPGA slower than an ASIC?",
      a: "Yes, for the same logic on the same process. Kuon and Rose's measurement of a 90 nm FPGA against 90 nm standard-cell ASICs found the FPGA's critical-path delay roughly three to four times longer, with an average area ratio of 35 for LUT-and-flip-flop logic and about 14 times the dynamic power. Hard blocks such as multipliers and block RAM narrow the area and power gap. Those numbers are from a 2007 paper, so treat them as the shape of the gap, not current figures.",
    },
    {
      q: "Can someone copy the design out of my FPGA?",
      a: "If the bitstream sits unencrypted in external flash, yes: reading the flash gives the complete configuration. SRAM-based FPGAs such as the AMD 7 series reload from external memory at every power-up. Encryption (AES-256 on 7 series, AES-GCM on UltraScale, AES-256 on Lattice Nexus) makes the stored image useless without the key held in the FPGA, and readback is blocked after an encrypted configuration.",
    },
    {
      q: "Does the Starbleed attack affect every Xilinx FPGA?",
      a: "No. Ender, Moradi and Paar's USENIX Security 2020 paper breaks the bitstream encryption of the 7 series completely and Virtex-6 partially, and states that UltraScale and UltraScale+ devices are not affected. Xilinx confirmed that no patch is possible without changing the silicon, so affected 7 series products rely on board-level raise-the-bar measures or a move to a newer family.",
    },
    {
      q: "When does an ASIC become cheaper than an FPGA?",
      a: "When the ASIC's lower unit cost, multiplied by the number of units you will actually ship, exceeds its one-time engineering and mask cost. The break-even volume is the NRE divided by the per-unit saving. Get both numbers as quotes for your design; published figures go stale quickly and vary by process node.",
    },
    {
      q: "Is an FPGA bitstream firmware for CRA purposes?",
      a: "Treat it as part of the product's updatable software if you can change it in the field. The CRA's Annex I requires that vulnerabilities can be addressed through security updates, and a field-loadable bitstream is one of the things an update can change. That means it needs the same authenticity checks and update process as the processor firmware.",
    },
  ],
};

export const body = `
<p>An ASIC (application-specific integrated circuit) is a chip whose logic is fixed in the silicon when it is manufactured: you pay once for design and masks, then each unit is cheap, fast and power-efficient, but a bug means a new chip. An FPGA (field-programmable gate array) is a standard chip full of programmable lookup tables, flip-flops, memories and routing that you configure with a bitstream: no mask cost, reconfigurable in the field, but each unit costs more and the same logic runs slower and uses more power than it would in an ASIC. Low volumes, changing requirements and fast schedules favour the FPGA; high volumes with a frozen design favour the ASIC.</p>

<p>For a connected device there is a third axis the cost tables leave out. An SRAM-based FPGA loads its design from external flash at every power-up, so the design, and whatever it protects, is only as confidential as that flash and its encryption. This page covers the hardware, the economics and that security question.</p>

<h2>What an FPGA is actually made of</h2>

<p>An FPGA's logic is built from a grid of small, identical blocks. On AMD's 7 series, documented in <a href="https://docs.amd.com/r/en-US/ug474_7Series_CLB/CLB-Overview">UG474</a>, the block is the configurable logic block (CLB), and each CLB contains a pair of slices. Each slice has four 6-input lookup tables (LUTs), eight flip-flops, and multiplexer and carry logic.</p>

<ul>
  <li><strong>LUTs.</strong> A 6-input LUT is a 64-entry truth table: any Boolean function of six inputs fits in one. UG474 notes each can also act as two 5-input LUTs sharing inputs.</li>
  <li><strong>Flip-flops.</strong> Eight per slice. Four of them can be configured as latches, in which case the other four must stay unused, which is one practical reason FPGA tools warn about inferred latches (the difference is covered in <a href="/posts/latch-vs-flip-flop/">latch vs flip-flop</a>).</li>
  <li><strong>SLICEM vs SLICEL.</strong> Roughly two-thirds of slices are logic-only SLICELs. SLICEMs can also use their LUTs as 64-bit distributed RAM or as 32-bit shift registers.</li>
  <li><strong>Hard blocks.</strong> The <a href="https://docs.amd.com/v/u/en-US/ds190-Zynq-7000-Overview">Zynq-7000 overview (DS190)</a>, which uses the same 7 series fabric, lists dual-port 36 Kb block RAMs and DSP slices built around a dedicated 25 × 18 two's-complement multiplier and a 48-bit accumulator. These exist because building a multiplier or a large RAM out of LUTs is expensive.</li>
  <li><strong>Routing and configuration memory.</strong> Programmable interconnect joins everything, and every LUT entry, routing switch and option bit is set by configuration memory.</li>
</ul>

<p>That configuration memory is the part that matters for security. <a href="https://docs.amd.com/api/khub/documents/FOs3lXmlcWxBhTIFxVKyGA/content">UG470, the 7 series configuration guide</a>, says the configuration data is stored in CMOS configuration latches, so the device must be reconfigured after it is powered down. In the self-loading Master modes, UG470 says, the bitstream typically resides in nonvolatile memory on the same board, generally external to the FPGA, and the FPGA clocks it in at power-up. A processor or microcontroller can also push the bitstream in, or a host can load it over JTAG.</p>

<h2>What an ASIC is</h2>

<p>An ASIC implements one design directly in silicon. In a standard-cell flow the design is synthesised into a library of pre-characterised gates and flip-flops, placed and routed, and the result is turned into a set of photolithographic masks. As the <a href="https://en.wikipedia.org/wiki/Application-specific_integrated_circuit">Wikipedia ASIC article</a> summarises, a full-custom design defines all the photolithographic layers; gate arrays and structured ASICs predefine the lower layers and customise only metal interconnect, which reduces mask cost and turnaround at the price of density. Either way, once fabricated an ASIC cannot be reprogrammed, so a logic error costs a re-spin.</p>

<p>What you get in exchange is efficiency: no LUTs emulating gates, no programmable switches in every wire, no configuration memory. Logic is as small and as fast as the process allows, and any configuration the chip needs can live in on-die ROM or fuses rather than in an external flash a probe can reach.</p>

<h2>ASIC vs FPGA side by side</h2>

<table>
  <thead><tr><th></th><th>FPGA</th><th>ASIC</th></tr></thead>
  <tbody>
    <tr><td>Upfront cost</td><td>Tools and board design; no mask set</td><td>Design, verification, IP licences and a mask set (NRE)</td></tr>
    <tr><td>Unit cost</td><td>Higher: you pay for unused fabric and programmability</td><td>Lower at volume: only the logic you need</td></tr>
    <tr><td>Time to first hardware</td><td>Shorter; change the design and rebuild the bitstream</td><td>Longer; fabrication and qualification before first silicon</td></tr>
    <tr><td>Changes after shipping</td><td>Load a new bitstream</td><td>None to the logic; only software or a new chip</td></tr>
    <tr><td>Speed, area, power</td><td>Slower, larger, more power for the same logic (gap narrowed by hard blocks)</td><td>Best the process allows</td></tr>
    <tr><td>Design storage</td><td>SRAM-based parts: external flash, reloaded each boot</td><td>Fixed in the silicon</td></tr>
    <tr><td>Main design-theft path</td><td>Reading the bitstream from flash or the configuration bus</td><td>Physical reverse engineering of the die</td></tr>
  </tbody>
</table>

<p>Kuon and Rose open their paper with the same summary: FPGAs offer reduced non-recurring engineering and shorter time to market, at the cost of more silicon area, lower performance and higher power. The next section is how large that cost is.</p>

<h3>How big the performance and power gap is</h3>

<p>The most cited measurement is Kuon and Rose, <a href="https://www.eecg.utoronto.ca/~jayar/pubs/kuon/kuontcad06.pdf">"Measuring the Gap Between FPGAs and ASICs"</a> (IEEE TCAD, February 2007), which compared a 90 nm FPGA against 90 nm standard-cell ASICs. For circuits built only from LUT logic and flip-flops, the FPGA needed on average 35 times the silicon area. Using the hard multiplier/accumulator and block memory reduced the area gap to as little as 18 for their benchmarks, and they estimated that extensive use of hard blocks could push it below five. Critical-path delay was roughly three to four times longer on the FPGA, and dynamic power about 14 times higher, a gap that generally shrinks with hard blocks.</p>

<p>Both technologies have moved on since 90 nm, so read those numbers as the structure of the trade-off, not a current quote: programmability costs area, speed and power, and the more of your design maps onto hard blocks, the less it costs.</p>

<h3>The cost crossover, worked symbolically</h3>

<p>The economics reduce to one inequality. Let <em>N</em> be the ASIC's one-time cost (engineering, verification, IP, masks), <em>u<sub>F</sub></em> the FPGA unit cost and <em>u<sub>A</sub></em> the ASIC unit cost, and <em>V</em> the lifetime volume. The ASIC wins when <em>N</em> + <em>V</em>·<em>u<sub>A</sub></em> &lt; <em>V</em>·<em>u<sub>F</sub></em>, which rearranges to a break-even volume of <em>V</em>* = <em>N</em> / (<em>u<sub>F</sub></em> − <em>u<sub>A</sub></em>). This is derived algebra, not data; plug in quoted numbers for your design.</p>

<p>Three things move <em>V</em>* that teams routinely leave out:</p>

<ul>
  <li><strong>Re-spins.</strong> A bug found after tape-out adds most of <em>N</em> again. Budgeting one re-spin doubles the break-even volume in the worst case.</li>
  <li><strong>Volume uncertainty.</strong> <em>V</em> is a forecast. If the product might sell half the forecast, check the inequality at half.</li>
  <li><strong>Field changes.</strong> If a protocol, standard or security fix is likely to require logic changes after shipping, the FPGA's value is not in the unit-cost column at all.</li>
</ul>

<p>Structured ASICs sit between the two. Because only the metal layers are custom, their mask cost and turnaround are lower than a full standard-cell ASIC. Cambridge's <a href="https://www.cl.cam.ac.uk/~djg11/socdam-patterns-hls-touchstones/soc-design-patterns/sp3-partition/zhpb1263292d.html">SoC design-pattern notes</a> describe the structured ASIC as closing the gap between ASIC and FPGA, with the design prototyped on an FPGA, early customer shipments on the FPGA too, and the FPGA vendor providing a cost-reduction route once volume and the design are settled.</p>

<h2>MCU + FPGA and SoC FPGAs</h2>

<p>Many embedded designs pair a microcontroller with a small FPGA: the MCU runs the protocol stack and application, the FPGA handles timing-critical I/O or signal processing. That works, but it puts a configuration interface between two chips on the board, and the MCU often holds or streams the bitstream.</p>

<p>SoC FPGAs put both on one die. DS190 describes the Zynq-7000 family as integrating a dual-core or single-core Arm Cortex-A9 processing system with 28 nm programmable logic. The processors always boot first and software running on the CPU configures the programmable logic, so, in DS190's words, the device boots similar to an ASSP. The processing system's listed security features are RSA authentication and AES and SHA 256-bit decryption and authentication for secure boot, which means the bitstream can be brought under the same verified-boot chain as the Linux kernel. Later SoC FPGA families have their own boot and authentication schemes; check each family's documentation for exactly what its boot ROM verifies.</p>

<h2>Bitstream security: the FPGA's weak point</h2>

<p>An unencrypted bitstream is the design. Anyone holding it can load it into another copy of the same FPGA, or study and modify it. Vendors answer with two controls, and they are different things, the same split covered in <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature</a>:</p>

<ul>
  <li><strong>Confidentiality</strong>: encrypt the bitstream so the copy in flash is useless without a key held inside the FPGA.</li>
  <li><strong>Authenticity</strong>: have the FPGA verify a MAC or signature so it refuses a modified bitstream. A CRC catches accidental corruption only.</li>
</ul>

<h3>AMD 7 series: AES-256-CBC plus HMAC</h3>

<p>UG470's Bitstream Security chapter specifies 256-bit AES in cipher block chaining (CBC) mode, with the key loaded by the user into eFUSE bits or battery-backed RAM (BBRAM). Alongside it, an on-chip HMAC using SHA-256 authenticates the bitstream with a separate key; UG470 says any bitstream tampering, including single bit flips, is detected, and that AMD's security solution always uses HMAC and AES together. Other details that matter in a design review:</p>

<ul>
  <li>The key can only be loaded through JTAG. Once programmed, UG470 says it cannot be read out of the device by any means.</li>
  <li>After configuration with an encrypted bitstream, configuration memory cannot be read through JTAG or SelectMAP readback, regardless of the bitstream security setting. Readback through the internal ICAPE2 port remains available to user logic, so a design that exposes ICAPE2 to an external interface reopens the door.</li>
  <li>BBRAM keys are volatile: UG470 notes they need continuous power, from VCCAUX in operation or a VCCBATT battery otherwise.</li>
  <li>Programming the eFUSE bit FUSE_CNTL[0] (CFG_AES_Only) forces the device to accept only bitstreams encrypted with the eFUSE key through external configuration ports. It is one-time programmable, and UG470 warns it precludes AMD test bitstreams and RMA support.</li>
  <li>In Vivado, <a href="https://docs.amd.com/r/en-US/ug908-vivado-programming-debugging/7-Series-Bitstream-Settings">UG908's bitstream settings</a> include <code>BITSTREAM.ENCRYPTION.ENCRYPT</code>, <code>ENCRYPTKEYSELECT</code> (bbram or efuse), <code>KEY0</code> and <code>HKEY</code> for the AES and HMAC keys, and <code>BITSTREAM.READBACK.SECURITY</code>, where Level1 disables readback and Level2 disables readback and reconfiguration.</li>
</ul>

<h3>UltraScale and Lattice Nexus</h3>

<p>AMD's UltraScale configuration guide (<a href="https://docs.amd.com/r/en-US/ug570-ultrascale-configuration/AES-System-Overview">UG570</a>) moves to AES-GCM with a 256-bit key, an authenticated encryption mode with built-in authentication. UG570 also offers <a href="https://docs.amd.com/r/en-US/ug570-ultrascale-configuration/RSA-Authentication">RSA-2048 authentication</a> of the bitstream before it reaches the decryptor, described as a way to help prevent attacks on the decryption engine itself.</p>

<p>Lattice describes its Nexus-based FPGAs in a <a href="https://www.latticesemi.com/Blog/2022/02/02/22/57/How-FPGAs-help-Advance-Protect-ADD-Design">2022 blog post</a> as offering AES-256 for confidentiality, ECDSA-256 for asymmetric authentication and HMAC-SHA-256 as a symmetric option, with hardened readback protection enabled automatically whenever an encrypted bitstream is loaded, and test and configuration ports such as JTAG, SPI and I2C that can be permanently hard-locked on fielded devices.</p>

<p>ASICs have no bitstream to steal, which is a real advantage for design confidentiality, though the die can still be physically reverse engineered and any firmware the ASIC's processor runs from external flash has the same exposure as on an MCU.</p>

<h2>Worked examples</h2>

<h3>1. Failure case: unencrypted bitstream in external SPI flash</h3>

<p>A product uses a 7 series FPGA in Master SPI mode. Encryption was never enabled because it complicated manufacturing, and the quad-SPI flash also holds a MicroBlaze soft processor's code, a consolidation UG470 itself suggests to save a part.</p>

<p>An attacker with one unit clips onto the flash, or desolders it, and reads it with a cheap programmer, exactly the attack on external memory described in <a href="/posts/spi-vs-i2c/">SPI vs I2C</a>. The dump contains the complete FPGA configuration, which programs a second board with the same FPGA part: a working clone. The soft processor's code and any keys or credentials compiled into it come out in the same read and can be unpacked with <a href="/posts/binwalk-firmware-extraction/">binwalk</a>. A logic analyser on the SPI lines at power-up would have captured the same bytes without desoldering anything.</p>

<p>Because there is no HMAC, the attacker can also modify the bitstream or the soft-CPU code and write it back; the FPGA has nothing to check it against except a CRC, which detects accidental errors, not edits. Conclusion: for any FPGA configured from external memory, enable encryption and authentication, burn the key into eFUSE at provisioning, and set readback security, unless you have decided in writing that the design and everything stored next to it are public.</p>

<h3>2. Failure case: encryption enabled, still broken (Starbleed)</h3>

<p>Ender, Moradi and Paar's <a href="https://www.usenix.org/conference/usenixsecurity20/presentation/ender">USENIX Security 2020 paper</a>, named Starbleed in the <a href="https://news.rub.de/node/6460">Ruhr-Universität Bochum announcement</a>, breaks the 7 series scheme described above. The paper's mechanism:</p>

<ol>
  <li>CBC mode is malleable, so the attacker edits the encrypted bitstream so that a decrypted 32-bit word is written to the WBSTAR register, the MultiBoot warm-boot address register.</li>
  <li>The FPGA decrypts and processes the data before checking the HMAC. The HMAC check then fails and the FPGA resets, but WBSTAR is not cleared by that reset, because MultiBoot needs it to survive.</li>
  <li>A second bitstream reads WBSTAR out, since configuration registers remain readable even with encryption. Repeat per word; the paper recovered a complete Kintex-7 XC7K160T bitstream in 3 hours and 42 minutes.</li>
  <li>With the FPGA as a decryption oracle, the attacker can also build validly encrypted bitstreams, and because the HMAC key is carried inside the encrypted bitstream, forge a correct HMAC tag.</li>
</ol>

<p>The attacker needs access to a configuration interface (JTAG or SelectMAP) and the encrypted bitstream. The paper points out the interface may be reachable through a microcontroller wired to it, so the authors say the attack could potentially be launched remotely through a networked, compromised MCU. It applies to all 7 series devices completely and Virtex-6 partially; UltraScale and UltraScale+ are not affected. Xilinx confirmed no patch is possible without new silicon.</p>

<p>The paper's general lesson is "no data is interpreted before its cryptographic validation", which is what UltraScale's authenticate-before-decrypt RSA option provides. For fielded 7 series products it proposes only raise-the-bar measures: design obfuscation, and wiring the revision-select (RS) pins, which WBSTAR drives during configuration, to board logic that power-cycles the FPGA when the attack's writes toggle them. Conclusion: encryption with the wrong construction is not a control, and a threat model should list the configuration interfaces and every chip that can reach them.</p>

<h3>3. Updating a bitstream in the field</h3>

<p>An FPGA's reprogrammability is also an update channel. Under the EU Cyber Resilience Act, <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Annex I</a> Part I point (2)(c) requires that vulnerabilities can be addressed through security updates, and Part II point (2) requires manufacturers to remediate vulnerabilities without delay, including by providing security updates. If a flaw sits in FPGA logic, the fix is a new bitstream, so the bitstream belongs in the same update pipeline, version tracking and signing process as the processor firmware; the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA overview for embedded engineers</a> covers the wider obligations. On a Zynq-class part, put the bitstream under the processor's verified boot; on a discrete FPGA, use the FPGA's own authentication, and make sure the update path cannot load an older, vulnerable bitstream. The rollback and key-management pitfalls are the same as for code, covered in <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot isn't just "turn it on"</a>.</p>

<p>An ASIC turns the same situation around: a flaw in fixed logic cannot be patched, only worked around in software or fixed in a new chip, which is a reason to keep anything likely to need security fixes in firmware or programmable logic rather than hard-wired.</p>

<h2>How to choose</h2>

<ul>
  <li><strong>Choose an FPGA</strong> when volumes are low or uncertain, the design will change, time to hardware matters, or you need custom parallel I/O and signal processing beside an MCU.</li>
  <li><strong>Choose an ASIC</strong> when volume clears the break-even with a re-spin included, the design is frozen, and power, size or unit cost dominate.</li>
  <li><strong>Consider an SoC FPGA</strong> when an MCU + FPGA pair would otherwise exchange a bitstream across the board; one die puts processor boot and fabric configuration under one chain of trust.</li>
  <li><strong>Whichever you pick</strong>, decide early where the design and its keys live: the bitstream encryption key, the authentication scheme, readback settings, and which chips can reach JTAG or the configuration port.</li>
</ul>
`;
