// v3.B — fundamentals: firmware vs software.
// Primary keyword: "firmware vs software". Secondaries: "firmware", "what is firmware".
// Sources fetched 2026-12-24: NIST CSRC glossary "firmware"; Regulation (EU) 2024/2847
// (CRA) full text on EUR-Lex — Art 3(1),(4),(5),(6),(30),(39), Art 13(8),(9),(24),
// Annex I Parts I and II; NIST SP 800-147 and SP 800-193 abstracts; USB DFU 1.1 spec;
// ESP-IDF OTA docs; Linux kernel x86 microcode and firmware search-path docs;
// Microchip SmartFusion 2 MSS vector-table page; ETSI EN 303 645 V3.1.3.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "firmware-vs-software",
  title: "Firmware vs Software: Real Differences and the CRA View",
  excerpt:
    "Firmware is software in a device's flash or ROM that drives its hardware directly. Where it lives, how it updates, and why the CRA treats it as software.",
  date: "December 24, 2026",
  dateISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "Is firmware a type of software?",
      a: "Yes. NIST's glossary defines firmware as computer programs and data stored in hardware, and two NIST publications call it simply 'software that is included in read-only memory'. The difference is where the code lives and what it controls, not what it is made of.",
    },
    {
      q: "Does the EU Cyber Resilience Act cover firmware?",
      a: "Yes, though the regulation never uses the word. It defines software as the part of an electronic information system that consists of computer code, and a product with digital elements as a software or hardware product. Firmware is computer code inside a hardware product, so the essential requirements, the SBOM duty and the security-update duties all reach it.",
    },
    {
      q: "Is a BIOS or UEFI firmware?",
      a: "Yes. NIST SP 800-147 treats system BIOS as firmware stored in flash memory and explicitly covers conventional, EFI and UEFI BIOS. It is firmware that runs on a general-purpose computer and hands off to an operating system, which is why it is often described as the boundary between firmware and software.",
    },
    {
      q: "Is embedded Linux firmware or software?",
      a: "Both labels are used, and neither changes your obligations. A Linux image on a router is stored in the device's flash and shipped as one update file, so vendors call it firmware; inside, it is an operating system with packages and a filesystem, so for SBOM and vulnerability handling you treat it like any other software stack.",
    },
    {
      q: "Can firmware be updated?",
      a: "On most current devices, yes. 'Read-only' in the old definitions refers to mask ROM; most firmware now sits in rewritable flash and is updated through a bootloader, over the air with an A/B slot scheme, or over USB using the DFU class. Some code, such as a chip's boot ROM, genuinely cannot be changed.",
    },
    {
      q: "Do I need a separate SBOM for firmware?",
      a: "The CRA requires an SBOM covering at least the top-level dependencies of the product. If the product is a device, its firmware is part of the product, so its components — RTOS, TCP/IP stack, crypto library, bootloader — belong in that SBOM. Whether you publish one document or several is your choice; leaving the firmware out is not.",
    },
  ],
};

export const body = `
<p><strong>Firmware is software that is stored in a device's own non-volatile memory and controls that device's hardware directly.</strong> "Software" is the wider category: any computer code, including the applications and operating systems that run on top of firmware. The practical differences are where the code is stored (flash or ROM on the device, not a disk), what it talks to (hardware registers, often with no operating system or only a small RTOS), and how it is updated (through a bootloader or a dedicated update protocol, usually as a single image). Legally and for security purposes, firmware is software: the EU Cyber Resilience Act's definition of software covers it, and so do its update and SBOM obligations.</p>

<p>The rest of this page goes through the distinctions that matter to an engineer: storage, execution, update mechanisms, lifecycle, the cases where the line blurs, and the compliance mistake that comes from treating firmware as "not really software".</p>

<h2>What the standard definitions say</h2>

<p>The <a href="https://csrc.nist.gov/glossary/term/firmware">NIST CSRC glossary entry for firmware</a> collects several definitions from NIST and CNSS publications. They differ mainly in how literally they take "read-only":</p>

<ul>
  <li>"Computer programs and data stored in hardware - typically in read-only memory (ROM)" — CNSSI 4009-2022, taken from IETF RFC 4949, and reused in NIST SP 800-37 Rev. 2, SP 800-53 Rev. 5 and SP 800-171r3.</li>
  <li>"Software that is included in read-only memory (ROM)" — NIST SP 800-147 and SP 800-147B.</li>
  <li>"Software program or set of instructions programmed on the flash ROM of a hardware device" — NISTIR 8183 and its companion volumes.</li>
</ul>

<p>Two things stand out. First, every definition is phrased in terms of software or computer programs; none of them sets firmware up as a separate kind of thing. Second, "ROM" in these definitions is doing less work than it appears to. Mask ROM, programmed at the factory and never changed, still exists — a microcontroller's boot ROM is the usual example — but much of the firmware you will ship lives in flash that the device can rewrite. The NISTIR 8183 wording, "flash ROM", reflects that.</p>

<h2>Where firmware is stored</h2>

<p>Firmware lives on the device itself, in memory that keeps its contents without power: internal flash on a microcontroller, an external SPI NOR or NAND chip on a larger board, or ROM for code that must never change. Application software on a PC or phone is also stored in non-volatile memory, but it sits in a filesystem managed by an operating system and is loaded into RAM when needed. Firmware on a microcontroller usually executes in place from flash, at addresses fixed when the image was linked.</p>

<p>That fixed placement is visible from the first instruction. On an Arm Cortex-M part, for example, Microchip's <a href="https://onlinedocs.microchip.com/oxy/GUID-199548F4-607C-436B-80C7-E4F280C1CAD2-en-US-1/GUID-FF6B6478-C6A9-408A-9818-B388E02C9A49.html">SmartFusion 2 MSS documentation</a> states that "on system reset, the vector table is fixed at address 0x00000000", and that the table "contains the reset value of the stack pointer" and the start addresses of every exception handler. Privileged code can then move the table by writing the VTOR register. The firmware image has to put the right words at the right addresses or the core never starts it. Application software never has to think about this, because the operating system's loader does it.</p>

<h2>What firmware talks to</h2>

<p>Firmware's job is to make hardware do something, so most of its code reads and writes memory-mapped peripheral registers: clock trees, GPIO, UARTs, timers, flash controllers, radios. There may be no operating system at all (a "bare-metal" super-loop), or a small real-time OS that provides tasks and scheduling but no process isolation or filesystem in the desktop sense. Configuration that a PC would keep in a file often lives in one-time-programmable fuses. Espressif's <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/system/ota.html">ESP-IDF OTA documentation</a> is a good illustration: the anti-rollback security version on the ESP32 is held in a specific eFuse register, <code>EFUSE_BLK3_RDATA4_REG</code>, not in any file.</p>

<p>Application software, by contrast, talks to an operating system through system calls and to hardware only through drivers. When people say firmware is "closer to the metal", this is what they mean, and it is the source of most of firmware's constraints: a bug can brick the device, there is often no memory protection to contain it, and the code has to fit the flash and RAM the chip happens to have.</p>

<h2>How firmware is updated</h2>

<p>Updating firmware means overwriting the code that is currently running the device, which is why it is done through dedicated mechanisms rather than an ordinary installer. Three patterns cover most devices.</p>

<h3>Bootloader with dual slots (OTA)</h3>

<p>A small bootloader stays fixed while the application image is replaced. ESP-IDF's OTA scheme is a documented example: it "requires configuring the Partition Tables of the device with at least two OTA app slot partitions (i.e., ota_0 and ota_1)" plus an OTA data partition of two flash sectors (0x2000 bytes) that records which slot to boot. The application writes the new image into the inactive slot with <code>esp_ota_begin()</code>, <code>esp_ota_write()</code> and <code>esp_ota_end()</code>, then calls <code>esp_ota_set_boot_partition()</code>. With rollback enabled, the new image boots in a pending state and must call <code>esp_ota_mark_app_valid_cancel_rollback()</code>; if it resets before doing so, the bootloader reverts to the previous image. Anti-rollback, separately, refuses images whose security version is lower than the one programmed in eFuse.</p>

<p>Whether the bootloader also checks a signature before booting either slot is a separate decision, covered in <a href="/posts/secure-boot-isnt-just-turn-it-on/">why secure boot isn't just a fuse you turn on</a>.</p>

<h3>USB Device Firmware Upgrade (DFU)</h3>

<p>The USB-IF's <a href="https://www.usb.org/sites/default/files/DFU_1.1.pdf">Device Class Specification for Device Firmware Upgrade, version 1.1</a> (August 2004) standardises updating a USB device from the host. Its overview puts the core constraint well: a device cannot do its normal job while it is being reprogrammed, so "a printer is not a printer while it is undergoing a firmware upgrade; it is a PROM programmer." The spec defines four phases — enumeration, reconfiguration, transfer and manifestation — and a DFU interface identified by <code>bInterfaceClass</code> 0xFE (Application Specific) and <code>bInterfaceSubClass</code> 0x01 (Device Firmware Upgrade), with protocol 0x01 in run-time mode and 0x02 in DFU mode.</p>

<h3>Platform firmware on PCs and servers</h3>

<p>NIST <a href="https://csrc.nist.gov/pubs/sp/800/147/final">SP 800-147</a> (April 2011) addresses BIOS update protection, opening with the statement that "unauthorized modification of BIOS firmware by malicious software constitutes a significant threat". It covers system BIOS in flash, including conventional, EFI and UEFI BIOS. A later publication, <a href="https://csrc.nist.gov/pubs/sp/800/193/final">SP 800-193 Platform Firmware Resiliency Guidelines</a> (May 2018), organises the problem into protecting firmware against unauthorized changes, detecting changes that occur, and recovering "rapidly and securely". Those three verbs are a useful checklist for any device's update path, not only PCs.</p>

<h2>Firmware vs software: comparison table</h2>

<table>
  <thead>
    <tr><th></th><th>Firmware</th><th>Application software</th></tr>
  </thead>
  <tbody>
    <tr><td>Stored in</td><td>The device's own flash or ROM, often at fixed linked addresses</td><td>A filesystem on disk or flash, managed by an OS</td></tr>
    <tr><td>Runs on</td><td>Bare metal or a small RTOS; often executes in place from flash</td><td>An operating system that loads it into RAM</td></tr>
    <tr><td>Talks to</td><td>Peripheral registers, fuses, interrupt vectors</td><td>OS system calls and drivers</td></tr>
    <tr><td>Updated by</td><td>Bootloader (A/B slots), DFU, vendor update tool, or not at all (mask ROM)</td><td>Package manager, installer, app store</td></tr>
    <tr><td>Update unit</td><td>Usually a whole image</td><td>Usually individual packages or files</td></tr>
    <tr><td>Failure on bad update</td><td>Device may not boot; recovery depends on the bootloader design</td><td>Application fails; the OS keeps running</td></tr>
    <tr><td>Under the CRA</td><td>Software: computer code in a product with digital elements</td><td>Software: computer code in a product with digital elements</td></tr>
  </tbody>
</table>

<p>The last row is the point of this page. Every other row describes engineering differences that change how you build and update the code. None of them changes whether it is in scope.</p>

<h2>The grey zone: where firmware and software blur</h2>

<p><strong>Embedded Linux.</strong> A router or camera running Linux ships "a firmware image", but inside that image is a kernel, a root filesystem and dozens of open-source packages. Engineering-wise it behaves like an OS distribution; commercially it is delivered and updated like firmware. If you are building one, <a href="/posts/buildroot-embedded-linux/">the Buildroot guide</a> covers how those images are put together, and <a href="/posts/binwalk-firmware-extraction/">binwalk firmware extraction</a> shows what an outsider finds when they unpack one.</p>

<p><strong>Firmware blobs loaded by an OS.</strong> Linux drivers load firmware files into the devices they drive at runtime. The kernel's <a href="https://docs.kernel.org/driver-api/firmware/fw_search_path.html">firmware search path documentation</a> lists where it looks: /lib/firmware/updates/UTS_RELEASE/, /lib/firmware/updates/, /lib/firmware/UTS_RELEASE/ and /lib/firmware/. These are files on the host's filesystem, installed by a package manager, that become firmware once they reach the peripheral.</p>

<p><strong>CPU microcode.</strong> The kernel's <a href="https://docs.kernel.org/arch/x86/microcode.html">x86 microcode loader</a> applies vendor updates to the processor itself. Early loading reads them from the initrd, at kernel/x86/microcode/GenuineIntel.bin or AuthenticAMD.bin; late loading reads blobs from /lib/firmware/intel-ucode or amd-ucode on a running system. The documentation describes late loading as dangerous and notes it is not enabled by default since kernel 5.19. Microcode is updated by the operating system but changes the behaviour of the hardware underneath it.</p>

<p><strong>UEFI.</strong> Platform firmware on PCs and servers that initialises the machine and then boots an operating system. NIST treats it as firmware (SP 800-147 above), even though it runs on the same general-purpose hardware as the software it hands off to. The current specifications are published by the <a href="https://uefi.org/specifications">UEFI Forum</a>.</p>

<p>The grey zone exists because "firmware" describes a role — the code that makes a particular piece of hardware work, shipped with it — rather than a technical property. That is why regulators do not try to define it.</p>

<h2>How the Cyber Resilience Act treats firmware</h2>

<p>The <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Cyber Resilience Act, Regulation (EU) 2024/2847</a>, does not use the word "firmware" anywhere in its text. It does not need to. Article 3 defines:</p>

<ul>
  <li>(1) a <em>product with digital elements</em> as "a software or hardware product and its remote data processing solutions, including software or hardware components being placed on the market separately";</li>
  <li>(4) <em>software</em> as "the part of an electronic information system which consists of computer code";</li>
  <li>(5) <em>hardware</em> as "a physical electronic information system, or parts thereof capable of processing, storing or transmitting digital data";</li>
  <li>(6) a <em>component</em> as "software or hardware intended for integration into an electronic information system".</li>
</ul>

<p>Firmware is computer code inside a hardware product, so it is software under point (4), and the device is a product with digital elements under point (1). The obligations then apply to it directly:</p>

<ul>
  <li><strong>Security updates.</strong> Annex I Part I(2)(c) requires that "vulnerabilities can be addressed through security updates, including, where applicable, through automatic security updates", enabled by default with an opt-out, user notification and the option to postpone. For a device, that is a firmware update mechanism.</li>
  <li><strong>Integrity.</strong> Annex I Part I(2)(f) requires protecting the integrity of "commands, programs and configuration against any manipulation or modification not authorised by the user". Unsigned firmware updates are hard to square with this.</li>
  <li><strong>Separate, free, timely updates.</strong> Annex I Part II(2) says that "where technically feasible, new security updates shall be provided separately from functionality updates"; Part II(7) requires mechanisms "to securely distribute updates"; Part II(8) requires security updates to be disseminated without delay and, outside tailor-made business deals, free of charge.</li>
  <li><strong>Support period.</strong> Article 13(8) sets a support period of at least five years unless the product is expected to be in use for less, and Article 13(9) requires each security update to remain available for at least 10 years after issue or for the rest of the support period, whichever is longer.</li>
  <li><strong>Substantial modification.</strong> Article 3(30) defines a substantial modification as a post-market change that affects compliance with the Annex I Part I requirements or modifies the intended purpose the product was assessed for. A firmware update can be one.</li>
</ul>

<p>The CRA's broader structure — scope, classes, conformity routes and deadlines — is in <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">the CRA guide for embedded engineers</a>.</p>

<h2>Failure case: "the SBOM covers the app, the firmware is hardware"</h2>

<p>A common pattern in device companies: the cloud backend and companion app are owned by a software team with mature dependency tracking, and the device firmware is owned by a hardware team that ships "a binary" to manufacturing. When an SBOM is requested, the software team produces one for what it owns. The firmware — an RTOS, a vendor HAL, a TCP/IP stack, a TLS library, a bootloader — is left out because it is considered part of the hardware.</p>

<p>Under the CRA that SBOM is incomplete. Annex I Part II(1) requires manufacturers to "identify and document vulnerabilities and components contained in products with digital elements, including by drawing up a software bill of materials in a commonly used and machine-readable format covering at the very least the top-level dependencies of the products". Article 3(39) defines that SBOM as a record of "components included in the software elements of a product with digital elements". The firmware is a software element of the device. Its third-party stack is exactly where vulnerabilities turn up, and if it is missing from the SBOM, the vulnerability-handling process in Part II has nothing to match advisories against. Article 13(24) lets the Commission specify the SBOM's format by implementing act, which is one more reason to build firmware SBOM generation into the build now rather than hand-assembling it later.</p>

<p>The fix is organisational more than technical: generate the firmware SBOM from the firmware build — the same place the image is produced — and give it the same version as the image. <a href="/posts/sbom-for-embedded-firmware/">SBOMs for embedded firmware</a> covers how to do that when there is no package manager to ask.</p>

<p>Other standards make the same assumption. ETSI EN 303 645 V3.1.3, the European consumer IoT baseline, notes in its definition of factory default that it "includes the physical device and software (including firmware)" — firmware is written in as a kind of software, not a separate category.</p>

<h2>Practical guidance</h2>

<ul>
  <li><strong>Inventory the code on the device, not just the code your team wrote.</strong> Bootloader, RTOS or kernel, vendor SDK, radio stack, crypto library, and any coprocessor images (Wi-Fi, BLE, modem) that are loaded at boot.</li>
  <li><strong>Plan the update path before the hardware freezes.</strong> A/B slots or a recovery partition need flash you cannot add later. ESP-IDF's scheme needs two full application slots plus its OTA data partition.</li>
  <li><strong>Make every update authenticated.</strong> Integrity of "programs" is an Annex I Part I requirement; a bootloader that boots whatever is in the slot does not meet it.</li>
  <li><strong>Separate security fixes from feature releases</strong> where you can, because Annex I Part II(2) expects it where technically feasible.</li>
  <li><strong>Keep old images available.</strong> The 10-year availability rule in Article 13(9) applies to each security update you release.</li>
  <li><strong>Know what cannot be updated.</strong> Boot ROM code is fixed. If a vulnerability is found there, your mitigation has to live in the stages after it, so document which stage owns which check.</li>
</ul>
`;
