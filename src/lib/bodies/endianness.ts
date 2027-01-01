// v3.C — fundamentals: endianness (byte order).
// Primary keyword: "little endian big endian". Secondaries: "little endian", "big endian".
// Sources fetched 2027-01-01: Danny Cohen, IEN 137 "On Holy Wars and a Plea for Peace"
// (1 April 1980, history.rfc-editor.org); RFC 791 Appendix B; POSIX htonl() (Open Group
// Base Specifications); GCC manual "Byte-Swapping Builtins" and cpp "Common Predefined
// Macros"; endian(3) Linux man page (glibc); ISO/IEC 9899:201x draft N1570 §6.5p7 and
// §6.7.2.1p15/p17; Arm ARMv7-M Architecture Reference Manual DDI 0403E.b §A3.3.1;
// Microchip SmartFusion2 MSS Cortex-M3 AIRCR register description; RP2040 Datasheet
// (§2.4.1.2, AIRCR ENDIANESS, §2.8.1.3.1 boot2 checksum, SSP Motorola SPI frame format);
// Intel 64 and IA-32 SDM Vol. 1 §1.3.1; RISC-V Unprivileged ISA v20260120 §1.1;
// NXP UM10204 Rev. 7.0 §3.1.5.
// C examples compiled with gcc 12.2.0 (Debian) -Wall -Wextra -std=c11 -O2 on x86-64;
// outputs quoted below are the observed outputs.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "endianness",
  title: "Little Endian vs Big Endian: Byte Order in Embedded C",
  excerpt:
    "Little endian vs big endian from the specs: where the terms came from, network byte order, Arm, x86 and RISC-V defaults, and portable C that parses either.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is ARM big endian or little endian?",
      a: "It depends on the implementation, not the architecture. ARMv7-M lets a control input select big or little endian for data accesses at reset, and instruction fetches are always little endian. Read AIRCR bit 15 (ENDIANNESS) on your part: 0 means little-endian, 1 means big-endian. On the RP2040, for example, the field is read-only and reads 0.",
    },
    {
      q: "What is network byte order?",
      a: "Big-endian. RFC 791 specifies that when a multi-octet field represents a number, its most significant octet is transmitted first. POSIX htonl(), htons(), ntohl() and ntohs() convert 32- and 16-bit values between that order and whatever the host uses.",
    },
    {
      q: "Does endianness change the order of bits inside a byte?",
      a: "Not in memory: a byte is read and written as a unit, so software never sees bit order within it. Bit order only matters on a serial wire, and each bus defines its own. UART frames are normally sent LSB first, while I2C sends the MSB of each byte first. Byte order and wire bit order are separate decisions.",
    },
    {
      q: "Should I use htonl() or shifts on a microcontroller?",
      a: "htonl() is a POSIX interface declared in arpa/inet.h, and a bare-metal toolchain may not provide that header. Shift-and-OR helpers that read bytes from a buffer work on every compiler, every host byte order and every alignment, and GCC at -O2 on x86-64 compiles the 32-bit big-endian version to one load and one bswap.",
    },
    {
      q: "Is reading a uint32_t through a cast uint8_t pointer undefined behaviour?",
      a: "Yes, when the underlying object is a byte array. C11 §6.5p7 only lets an object's stored value be accessed through its own (compatible) type, a signed or unsigned variant, an aggregate containing it, or a character type. Reading a uint8_t array through a uint32_t lvalue is none of those, and the address may also be misaligned. Use memcpy or byte shifts.",
    },
    {
      q: "How do I detect byte order at compile time?",
      a: "GCC and compatible compilers define __BYTE_ORDER__ as one of __ORDER_LITTLE_ENDIAN__, __ORDER_BIG_ENDIAN__ or __ORDER_PDP_ENDIAN__, so #if __BYTE_ORDER__ == __ORDER_LITTLE_ENDIAN__ works. Code written with byte shifts does not need the test at all, which is the better outcome.",
    },
  ],
};

export const body = `
<p><strong>Endianness is the order in which a multi-byte number's bytes are stored in memory or sent over a link.</strong> Little endian puts the least significant byte at the lowest address, so the 32-bit value 0x12345678 is stored as 78 56 34 12. Big endian puts the most significant byte first, so the same value is stored as 12 34 56 78. x86 is little-endian, Cortex-M and RISC-V implementations can be either (the RP2040's Cortex-M0+ is little-endian), and Internet protocols send numbers big-endian ("network byte order"), so embedded code regularly converts between the two.</p>

<p>Byte order is invisible until data crosses a boundary: a network packet, a file format, a firmware image header, a register on an SPI sensor, or a struct copied between two processors. At each of those boundaries the code has to know which order the bytes are in. This page covers where the terms come from, what each common architecture does, how bit order on a wire differs from byte order in memory, the portable C idioms, the two classic failures (casting a buffer to a struct, and struct padding), and why a length field read in the wrong order is a security bug rather than a cosmetic one.</p>

<h2>Where "big endian" and "little endian" come from</h2>

<p>The terms were put into computing by Danny Cohen in <a href="https://history.rfc-editor.org/ien/ien137.txt">IEN 137, "On Holy Wars and a Plea for Peace"</a>, dated 1 April 1980. Cohen borrowed them from Swift's <em>Gulliver's Travels</em>, in which Lilliput's law required eggs to be broken at the little end and the Big-Endians who refused ended up in a civil war. His point was that the choice of order is arbitrary and the argument over it is as silly as the one over eggs, but that the two ends of a link must agree on one.</p>

<p>Cohen's note treats both memory and transmission. In his terms, Little-Endians number the least significant bit or byte of a word first and transmit "starting with the narrow end of each word", and Big-Endians start with the wide end. Modern usage has narrowed the terms to byte order, which is what the rest of this page means by them.</p>

<h2>Little endian vs big endian in memory</h2>

<p>Take the 32-bit value 0x12345678 stored at address 0x1000:</p>

<table>
  <thead>
    <tr><th>Address</th><th>Little endian</th><th>Big endian</th></tr>
  </thead>
  <tbody>
    <tr><td>0x1000</td><td>0x78</td><td>0x12</td></tr>
    <tr><td>0x1001</td><td>0x56</td><td>0x34</td></tr>
    <tr><td>0x1002</td><td>0x34</td><td>0x56</td></tr>
    <tr><td>0x1003</td><td>0x12</td><td>0x78</td></tr>
  </tbody>
</table>

<p>The Arm architecture manual makes the same point precisely: a word load from 0x1000 always accesses the bytes at 0x1000, 0x1001, 0x1002 and 0x1003, "regardless of the mapping scheme used. The mapping scheme determines the significance of those bytes." Nothing about the address changes, only which byte is treated as the top of the number.</p>

<p>Neither order is more correct. Little endian has the property that a pointer to a 32-bit value also points at its low 16 and low 8 bits; big endian has the property that a hex dump reads in the same order as the number is written. Both properties are conveniences, not reasons to prefer one in new designs.</p>

<h2>Which byte order does each architecture use?</h2>

<table>
  <thead>
    <tr><th>Architecture</th><th>Data byte order</th><th>Source and detail</th></tr>
  </thead>
  <tbody>
    <tr><td>x86 / x86-64</td><td>Little endian</td><td><a href="https://cdrdv2-public.intel.com/825744/253665-sdm-vol-1.pdf">Intel SDM Vol. 1 §1.3.1</a>: Intel 64 and IA-32 processors are "little endian" machines, with the bytes of a word numbered from the least significant byte.</td></tr>
    <tr><td>ARMv7-M (Cortex-M3, M4, M7)</td><td>Selected at reset by the implementation</td><td><a href="https://developer.arm.com/documentation/ddi0403/latest/">ARMv7-M ARM §A3.3.1</a>: a control input chosen at reset selects big or little endian. It applies only to data accesses; instruction fetches are always little endian, and accesses to the System Control Space are always little endian.</td></tr>
    <tr><td>RP2040 (Cortex-M0+)</td><td>Little endian</td><td><a href="https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf">RP2040 datasheet</a> §2.4.1.2 lists "Little Endian bus access", and its AIRCR.ENDIANESS field is read-only with reset value 0 (little-endian).</td></tr>
    <tr><td>RISC-V</td><td>Little or big endian</td><td><a href="https://docs.riscv.org/reference/isa/v20260120/unpriv/intro.html">RISC-V Unprivileged ISA §1.1</a>: base ISAs "have either little-endian or big-endian memory systems", with the privileged architecture defining bi-endian operation. Instructions are always stored as 16-bit little-endian parcels, whatever the data order.</td></tr>
  </tbody>
</table>

<p>On a Cortex-M part you do not have to trust a marketing page: read bit 15 of the Application Interrupt and Reset Control Register. Microchip's <a href="https://onlinedocs.microchip.com/oxy/GUID-199548F4-607C-436B-80C7-E4F280C1CAD2-en-US-1/GUID-7ED42801-2BD3-4E45-BA56-55DBF7930CC2.html">SmartFusion2 Cortex-M3 AIRCR description</a> gives the field as read-only, 0 for little-endian and 1 for big-endian, "set from the BIGEND configuration signal during reset". Software cannot change it; the silicon vendor chose it when they integrated the core.</p>

<p>The practical consequence: on a little-endian part such as the RP2040, the big-endian data you handle comes from outside, from protocols, file formats and peripherals.</p>

<h2>Network byte order is big endian</h2>

<p><a href="https://www.rfc-editor.org/rfc/rfc791">RFC 791</a>, the IPv4 specification, defines the order in its Appendix B "Data Transmission Order": octets are transmitted in the order they are drawn in the header diagrams, and when a multi-octet field represents a number, its most significant octet is transmitted first. That is big endian, and it is why big-endian order is called network byte order.</p>

<p><a href="https://pubs.opengroup.org/onlinepubs/9699919799/functions/htonl.html">POSIX</a> supplies four conversion functions in <code>&lt;arpa/inet.h&gt;</code>: <code>htonl()</code>, <code>htons()</code>, <code>ntohl()</code> and <code>ntohs()</code>, which "shall convert 16-bit and 32-bit quantities between network byte order and host byte order". On a big-endian host they do nothing; on a little-endian host they swap. glibc adds a fuller family in <code>&lt;endian.h&gt;</code> (<a href="https://man7.org/linux/man-pages/man3/endian.3.html">endian(3)</a>): <code>htobe16/32/64</code>, <code>htole16/32/64</code>, <code>be32toh</code>, <code>le32toh</code> and so on, added in glibc 2.9. The man page lists its standard as "None": the BSDs provide similar functions in <code>&lt;sys/endian.h&gt;</code>, and OpenBSD spells some of them differently, so they are not portable to every toolchain.</p>

<h2>Bit order on the wire is a different question</h2>

<p>Byte order describes how bytes are arranged in memory. Bit order describes which bit of each byte goes onto a serial line first. Software never sees bit order in memory, because a byte is loaded and stored as a unit, but it matters whenever you decode a bus on a logic analyser or bit-bang a protocol.</p>

<ul>
  <li><strong>UART</strong> normally sends the least significant bit of each data byte first, right after the start bit; the <a href="/posts/uart-explained/">UART frame walkthrough</a> shows "A" (0x41) going out as 1, 0, 0, 0, 0, 0, 1, 0. The RP2040 datasheet's PIO UART examples shift right for the same reason: UARTs send data LSB-first.</li>
  <li><strong>I2C</strong> sends the most significant bit first. <a href="https://www.nxp.com/docs/en/user-guide/UM10204.pdf">NXP UM10204</a> §3.1.5: "Data is transferred with the Most Significant Bit (MSB) first".</li>
  <li><strong>SPI</strong> bit order is set by the controller and the device. On the RP2040's SSP in Motorola SPI frame format, the datasheet states the MSB of the data frame is shifted out first. Check each peripheral's datasheet; the <a href="/posts/spi-vs-i2c/">SPI vs I2C comparison</a> covers modes and wiring.</li>
</ul>

<p>A bus being MSB-first says nothing about the byte order of the values it carries. An I2C temperature sensor that returns a 16-bit reading still has to document whether the high byte or the low byte comes first in the transfer, and the driver has to assemble them accordingly.</p>

<h2>Portable C: shifts, not casts</h2>

<p>The byte-order-independent way to read a number from a buffer is to pull out each byte and shift it into place. The expression describes the wire format, not the host, so it gives the same answer on little- and big-endian machines and does not care about alignment.</p>

<pre><code>#include &lt;stdint.h&gt;

static uint16_t get_be16(const uint8_t *p)
{
    return (uint16_t)((p[0] &lt;&lt; 8) | p[1]);
}

static uint32_t get_be32(const uint8_t *p)
{
    return ((uint32_t)p[0] &lt;&lt; 24) | ((uint32_t)p[1] &lt;&lt; 16) |
           ((uint32_t)p[2] &lt;&lt; 8)  |  (uint32_t)p[3];
}

static void put_le32(uint8_t *p, uint32_t v)
{
    p[0] = (uint8_t)(v);
    p[1] = (uint8_t)(v &gt;&gt; 8);
    p[2] = (uint8_t)(v &gt;&gt; 16);
    p[3] = (uint8_t)(v &gt;&gt; 24);
}</code></pre>

<p>The <code>(uint32_t)</code> casts matter. Without them, <code>p[0] &lt;&lt; 24</code> is computed in <code>int</code> after integer promotion, and a byte of 0x80 or above shifted into the sign bit of a 32-bit <code>int</code> is undefined behaviour. The <a href="/posts/bitwise-operators-in-c/">bitwise operators page</a> covers promotion and shift rules in more detail.</p>

<p>The usual objection is speed. Compiled with GCC 12.2 at <code>-O2</code> for x86-64, <code>get_be32</code> above becomes one 32-bit load and one <code>bswap</code> instruction: the compiler recognises the pattern. When you do want an explicit swap, GCC's <a href="https://gcc.gnu.org/onlinedocs/gcc/Byte-Swapping-Builtins.html"><code>__builtin_bswap16/32/64</code></a> return the value "with the order of the bytes reversed; for example, 0xabcd becomes 0xcdab". For compile-time tests, GCC defines <a href="https://gcc.gnu.org/onlinedocs/cpp/Common-Predefined-Macros.html"><code>__BYTE_ORDER__</code></a> as one of <code>__ORDER_LITTLE_ENDIAN__</code>, <code>__ORDER_BIG_ENDIAN__</code> or <code>__ORDER_PDP_ENDIAN__</code>.</p>

<h3>Why a pointer cast is the wrong tool</h3>

<p>The tempting shortcut is <code>*(uint32_t *)(buf + 2)</code>. It has three separate problems:</p>

<ol>
  <li><strong>Byte order.</strong> It returns the bytes in host order, so the same source gives different values on different machines.</li>
  <li><strong>Strict aliasing.</strong> <a href="https://port70.net/~nsz/c/c11/n1570.html#6.5p7">C11 (N1570) §6.5p7</a> says an object "shall have its stored value accessed only by an lvalue expression" of a compatible type, a signed or unsigned variant, an aggregate or union containing one, or "a character type". A <code>uint8_t</code> array read through a <code>uint32_t</code> lvalue matches none of those, so the optimiser is entitled to assume the access cannot happen.</li>
  <li><strong>Alignment.</strong> <code>buf + 2</code> is not 4-byte aligned. The ARMv7-M manual says only "some load and store instructions support unaligned addresses", so whether this works depends on which instruction the compiler picks.</li>
</ol>

<p>None of this produces a diagnostic by default. The one-line function above compiled with <code>-Wall -Wextra -std=c11 -O2</code> under GCC 12.2 with no warnings at all; adding <code>-Wcast-align=strict</code> produced "cast increases required alignment of target type". The well-defined alternatives are the shift helpers, or <code>memcpy</code> into a <code>uint32_t</code> followed by <code>ntohl()</code> or <code>be32toh()</code>.</p>

<h2>Worked example 1: parsing a big-endian length from a network buffer</h2>

<p>A frame has a 2-byte type, a 2-byte big-endian payload length, then the payload. The parser reads the length with <code>get_be16</code> and rejects it before copying anything:</p>

<pre><code>#define PAYLOAD_MAX 64u

/* Frame: 2-byte type, 2-byte big-endian length, then payload. */
static int parse_frame(const uint8_t *buf, size_t n,
                       uint8_t out[PAYLOAD_MAX], size_t *out_len)
{
    if (n &lt; 4)
        return -1;
    uint16_t len = get_be16(buf + 2);
    if (len &gt; PAYLOAD_MAX || len &gt; n - 4)
        return -1;               /* reject before copying */
    memcpy(out, buf + 4, len);
    *out_len = len;
    return 0;
}</code></pre>

<p>Fed a 20-byte frame whose length bytes are <code>00 10</code>, the test program printed <code>rc=0 len=16</code>. The same two bytes read little-endian (<code>buf[2] | buf[3] &lt;&lt; 8</code>) printed 4096, not 16. That is the whole bug class in one line: 0x0010 and 0x1000 are the same two bytes in opposite order. With the bounds check, the wrong read is rejected. Without it, a 4096-byte <code>memcpy</code> into a 64-byte buffer is a stack or heap overflow.</p>

<h2>Worked example 2: writing a little-endian firmware header field</h2>

<p>Firmware image formats define their own byte order, and it is frequently little endian because the target CPU is. The RP2040 boot ROM is a documented example. Its datasheet (§2.8.1.3.1) says the last four bytes of the 256-byte second-stage bootloader are a CRC-32 of the first 252 bytes, with polynomial 0x04c11db7, no input or output reflection, initial value 0xffffffff, final XOR 0, and the checksum value "appears as little-endian integer at end of image".</p>

<p>A build tool that produces that block needs a CRC with those parameters and <code>put_le32</code> to store it:</p>

<pre><code>/* CRC-32: poly 0x04c11db7, no reflection, init 0xffffffff, xorout 0. */
static uint32_t crc32_boot2(const uint8_t *d, size_t n)
{
    uint32_t crc = 0xffffffffu;
    for (size_t i = 0; i &lt; n; i++) {
        crc ^= (uint32_t)d[i] &lt;&lt; 24;
        for (int b = 0; b &lt; 8; b++)
            crc = (crc &amp; 0x80000000u) ? (crc &lt;&lt; 1) ^ 0x04c11db7u : crc &lt;&lt; 1;
    }
    return crc;
}

uint8_t block[256];      /* 252 bytes of code + 4-byte CRC */
/* ... fill block[0..251] ... */
put_le32(block + 252, crc32_boot2(block, 252));</code></pre>

<p>For a test block of "boot2" followed by zeros, the program printed <code>crc=0x82d20c92 bytes: 92 0c d2 82</code>: the least significant byte, 0x92, lands at the lowest address. Had the tool stored the value big-endian (<code>82 d2 0c 92</code>), the CRC would be mathematically correct and the boot ROM would still reject the image.</p>

<h2>Failure case: memcpy into a struct</h2>

<p>The other common shortcut is to declare a struct that "matches" the wire header and <code>memcpy</code> the bytes into it. Here the wire format is a 1-byte type, a 2-byte big-endian length and a 4-byte big-endian sequence number, 7 bytes in all:</p>

<pre><code>struct hdr {            /* what the author thinks is a 7-byte header */
    uint8_t  type;
    uint16_t length;
    uint32_t seq;
};

const uint8_t wire[7] = { 0x01, 0x01, 0x02, 0x00, 0x00, 0x00, 0x2a };
struct hdr h;
memset(&amp;h, 0, sizeof h);
memcpy(&amp;h, wire, sizeof wire);</code></pre>

<p>The intended values are type 1, length 0x0102 (258) and sequence 42. On x86-64 with GCC 12.2 the program printed:</p>

<pre><code>sizeof(struct hdr)=8 offsetof(length)=2 offsetof(seq)=4
type=1 length=2 seq=2752512</code></pre>

<p>Two independent errors stack up. C allows the compiler to insert padding: <a href="https://port70.net/~nsz/c/c11/n1570.html#6.7.2.1p15">§6.7.2.1p15</a> says "There may be unnamed padding within a structure object, but not at its beginning", and p17 allows it at the end. This ABI aligned <code>length</code> to offset 2 and <code>seq</code> to offset 4, so every field after <code>type</code> reads the wrong bytes. On top of that, the multi-byte fields are read in host order. Neither error is visible at compile time, and a different compiler, ABI or target CPU can change the layout. <code>__attribute__((packed))</code> fixes the offsets but not the byte order, and it introduces unaligned member access. Parse field by field from a byte pointer instead.</p>

<h2>The security angle: length fields and image headers</h2>

<p>Byte order becomes a security problem wherever an attacker controls the bytes being decoded. A length, count or offset field read in the wrong order produces a number that is wrong by a factor of 256 or more, as example 1 shows. If the code trusts that number for a copy or an index, the result is an out-of-bounds read or write. The <a href="/posts/ring-buffer-embedded-c/">ring buffer page</a> works through exactly this pattern for length fields arriving over a serial link, and <a href="/posts/static-analysis-embedded-c/">static analysis of embedded C</a> covers the tools that flag unchecked lengths flowing into <code>memcpy</code>.</p>

<p>Firmware image headers are the other place it bites. Bootloaders and update agents parse sizes, load addresses and signature offsets out of headers, and an inconsistent reading of those fields between the signing tool and the device is a recipe for verifying one region and booting another. From the attacker's side, anyone reversing an unknown image with <a href="/posts/binwalk-firmware-extraction/">binwalk</a> decodes the same header fields, and a size that comes out absurdly large is usually the first sign the format is the other endianness. The defensive rule is the same on both sides: every multi-byte field is parsed with an explicit byte-order helper, and every parsed length is bounds-checked against the real buffer before use.</p>

<h2>Practical rules</h2>

<ul>
  <li>Decide and document the byte order of every external format you own: wire protocols, flash layouts, image headers, calibration blobs.</li>
  <li>Parse with <code>get_be16/get_be32/get_le32</code>-style helpers from a <code>const uint8_t *</code>. Never cast a buffer pointer to a wider type or to a struct.</li>
  <li>Cast each byte to the destination width before shifting, so no shift lands in the sign bit of an <code>int</code>.</li>
  <li>Bounds-check every decoded length against both your destination size and the bytes actually received, before the copy.</li>
  <li>On Cortex-M, read AIRCR bit 15 once during bring-up if the part's documentation is unclear, rather than assuming.</li>
  <li>Test parsers with lengths whose two bytes differ (0x0102, not 0x0000 or 0x0101), so a byte-order mistake cannot pass by symmetry.</li>
</ul>
`;
