// v3.C — fundamentals: bit masks for hardware registers in C.
// Primary keyword: "bitwise mask". Secondaries: "bit masking".
// Scope split: register set/clear/toggle/test, multi-bit fields, mask macros, RMW hazards,
// set/reset registers, bit-banding, bit-fields vs masks, flag masks. Operator semantics,
// promotions, shift UB, XOR and popcount live on bitwise-operators-in-c.
// Sources fetched 2027-01-01: ISO/IEC 9899:201x committee draft N1570 (§6.5.16.2p3,
// §6.7.2.1p5, p10–11 and footnotes 124–125); Linux kernel include/linux/bits.h,
// include/vdso/bits.h, include/uapi/linux/bits.h, include/linux/bitfield.h (master);
// ST RM0090 Rev 23 (STM32F405/415/407/417/427/437/429/439 reference manual: §2.3.3,
// Table 1, §8.3, §8.4.1, §8.4.6, §8.4.7); Arm DUI 0553A Cortex-M4 Devices Generic User
// Guide (§2.2, §2.2.5, §2.2.7); Linux kernel docs "Speculation" (staging/speculation);
// MITRE CWE-129 page.
// Code examples compiled and run 2027-01-01 with gcc 12.2.0 (Debian 12.2.0-14+deb12u1),
// -Wall -Wextra -std=c11 -O2, x86-64, operating on ordinary variables standing in for
// registers. All printed values and warning texts below are from those runs. The
// bit-band addresses are computed with Arm's formula; 0x22006008 matches RM0090's own
// worked example, and the GPIOA alias is derived from RM0090's GPIOA base and ODR offset.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "bit-masking-in-c",
  title: "Bitwise Mask in C: Set, Clear and Extract Register Bits",
  excerpt:
    "Bit masks for hardware registers: set, clear, toggle, multi-bit fields, BIT and GENMASK, read-modify-write races, BSRR and bit-banding, with examples.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "How do I clear a single bit in C?",
      a: "AND the register with the inverse of the bit's mask: reg &= ~(1u << n). The ~ turns the one-bit mask into a mask with every bit set except bit n, so the AND keeps all other bits and forces bit n to 0. Use an unsigned 1u so the shift and the complement are done on an unsigned type.",
    },
    {
      q: "How do I extract a group of bits, such as bits 4 to 7?",
      a: "Mask, then shift: (x >> 4) & 0xFu, or equivalently (x & 0xF0u) >> 4. For a field described by a shifted mask, the Linux kernel's FIELD_GET(mask, reg) does the same thing by computing the shift from the mask's lowest set bit.",
    },
    {
      q: "How do I check that several flags are all set?",
      a: "Compare the masked value with the mask: (flags & need) == need. Testing (flags & need) != 0 only tells you that at least one of the bits is set. Mixing up the two is a common access-control bug.",
    },
    {
      q: "Why does a bit I set sometimes get lost when an interrupt fires?",
      a: "reg |= mask is a read, a modify and a write. If an interrupt handler writes the same register between the read and the write, the main code writes back the old value and the handler's change disappears. Use a set/reset register such as STM32's GPIOx_BSRR, bit-banding where the core has it, or disable interrupts around the update.",
    },
    {
      q: "Should I use C bit-fields instead of masks for registers?",
      a: "For hardware registers, usually not. N1570 §6.7.2.1 makes the order of bit-fields within a storage unit, whether a field can straddle units, and the size of the unit implementation-defined or unspecified, and the access width is not yours to choose. Masks on a fixed-width volatile integer give you the exact bit positions and access size the reference manual specifies.",
    },
    {
      q: "Does bit-banding work on every Cortex-M?",
      a: "No. Arm's Cortex-M4 Generic User Guide describes bit-banding as optional, covering the lowest 1 MB of the SRAM and peripheral regions. Check your device's reference manual: ST's RM0090 confirms STM32F4 devices implement it, and notes that it works only for accesses from the Cortex-M4, not from other bus masters such as DMA.",
    },
  ],
};

export const body = `
<p>A bitwise mask is an integer whose set bits mark the bits you want to work on. Combined with a bitwise operator it lets you change or read only those bits of a register or flag word and leave every other bit alone: <code>reg |= mask</code> sets them, <code>reg &amp;= ~mask</code> clears them, <code>reg ^= mask</code> toggles them, and <code>reg &amp; mask</code> tests them. For a multi-bit field you shift a value into position and mask it. On a memory-mapped register, each of these is a read-modify-write, so code that shares the register with an interrupt handler needs an atomic alternative such as a set/reset register or bit-banding.</p>

<p>This page is about using masks on real hardware: register fields, the macros the Linux kernel uses to build masks, the read-modify-write race, and the hardware features that remove it. The operators themselves — promotions, shift rules, precedence — are covered on the companion page, <a href="/posts/bitwise-operators-in-c/">bitwise operators in C</a>.</p>

<h2>The five mask operations</h2>

<table>
  <thead><tr><th>Goal</th><th>Expression</th><th>Effect on bits outside the mask</th></tr></thead>
  <tbody>
    <tr><td>Set bits</td><td><code>reg |= m;</code></td><td>Unchanged</td></tr>
    <tr><td>Clear bits</td><td><code>reg &amp;= ~m;</code></td><td>Unchanged</td></tr>
    <tr><td>Toggle bits</td><td><code>reg ^= m;</code></td><td>Unchanged</td></tr>
    <tr><td>Test any bit in <code>m</code></td><td><code>(reg &amp; m) != 0</code></td><td>Ignored</td></tr>
    <tr><td>Test all bits in <code>m</code></td><td><code>(reg &amp; m) == m</code></td><td>Ignored</td></tr>
  </tbody>
</table>

<p>A field adds one step. To write value <code>v</code> into the field covered by mask <code>m</code> whose lowest bit is at position <code>s</code>:</p>

<pre><code class="language-c">reg = (reg &amp; ~m) | ((v &lt;&lt; s) &amp; m);   /* clear the whole field, then insert */
v   = (reg &amp; m) &gt;&gt; s;                  /* extract */</code></pre>

<p>The <code>&amp; m</code> on the insert side stops an out-of-range <code>v</code> from spilling into the neighbouring field. The clear must use the <em>whole</em> field mask; clearing only some of its bits is the most common masking bug, shown in a worked example below.</p>

<h2>Building masks: BIT, GENMASK and FIELD_PREP</h2>

<p>Hand-written hex masks such as <code>0x00000C00</code> are hard to check against a register diagram. Most codebases generate them from bit positions. The Linux kernel's versions are a good reference because they are widely used and the source is public.</p>

<p><a href="https://github.com/torvalds/linux/blob/master/include/vdso/bits.h"><code>include/vdso/bits.h</code></a> defines the single-bit mask:</p>

<pre><code class="language-c">#define BIT(nr)			(UL(1) &lt;&lt; (nr))
#define BIT_ULL(nr)		(ULL(1) &lt;&lt; (nr))</code></pre>

<p>and <a href="https://github.com/torvalds/linux/blob/master/include/uapi/linux/bits.h"><code>include/uapi/linux/bits.h</code></a> defines the contiguous mask from bit <code>h</code> down to bit <code>l</code>:</p>

<pre><code class="language-c">#define __GENMASK(h, l) (((~_UL(0)) &lt;&lt; (l)) &amp; (~_UL(0) &gt;&gt; (__BITS_PER_LONG - 1 - (h))))</code></pre>

<p>All ones shifted left by <code>l</code> clears the bits below the field; all ones shifted right by <code>width - 1 - h</code> clears the bits above it; the AND leaves bits <code>h..l</code>. The public <code>GENMASK</code> in <a href="https://github.com/torvalds/linux/blob/master/include/linux/bits.h"><code>include/linux/bits.h</code></a> wraps this with a compile-time check: the header's own comment says <code>GENMASK(15, 20)</code> (wrong argument order) and <code>GENMASK_U32(33, 15)</code> (does not fit a <code>u32</code>) produce build errors or warnings. It also gives the example <code>GENMASK_ULL(39, 21)</code> = <code>0x000000ffffe00000</code>.</p>

<p><a href="https://github.com/torvalds/linux/blob/master/include/linux/bitfield.h"><code>include/linux/bitfield.h</code></a> builds field access on top. <code>FIELD_GET(mask, reg)</code> and <code>FIELD_PREP(mask, val)</code> take the shifted mask and derive the shift amount from it with <code>__builtin_ctzll</code>, so the shift is never written separately and cannot disagree with the mask. The header's example:</p>

<pre><code class="language-c">#define REG_FIELD_A  GENMASK(6, 0)
#define REG_FIELD_B  BIT(7)
#define REG_FIELD_C  GENMASK(15, 8)
#define REG_FIELD_D  GENMASK(31, 16)

a = FIELD_GET(REG_FIELD_A, reg);
reg = FIELD_PREP(REG_FIELD_A, 1) |
      FIELD_PREP(REG_FIELD_B, 0) |
      FIELD_PREP(REG_FIELD_C, c) |
      FIELD_PREP(REG_FIELD_D, 0x40);</code></pre>

<p>The kernel versions also reject at build time a mask that is not constant, a mask of zero, a constant value too large for its field, and a mask that is not contiguous. Outside the kernel, a minimal 32-bit equivalent for firmware — without those checks, and relying on GCC's <code>__builtin_ctz</code> — looks like this:</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;

#define BIT(n)          (1u &lt;&lt; (n))
#define GENMASK(h, l)   ((~0u &lt;&lt; (l)) &amp; (~0u &gt;&gt; (31u - (h))))

/* mask is a shifted, contiguous mask such as GENMASK(11, 10) */
#define FIELD_SHIFT(mask)       ((unsigned)__builtin_ctz(mask))
#define FIELD_GET(mask, reg)    (((reg) &amp; (mask)) &gt;&gt; FIELD_SHIFT(mask))
#define FIELD_PREP(mask, val)   (((uint32_t)(val) &lt;&lt; FIELD_SHIFT(mask)) &amp; (mask))</code></pre>

<p>Every macro parameter and every macro body is parenthesised; the failure case further down shows why. Compiled and run, <code>GENMASK(11, 10)</code> gave <code>0x00000C00</code> and <code>GENMASK(31, 0)</code> gave <code>0xFFFFFFFF</code>. The shifts use <code>1u</code> and <code>~0u</code> so they are done on <code>unsigned int</code>; <code>1 &lt;&lt; 31</code> on a signed <code>int</code> is undefined, as the <a href="/posts/bitwise-operators-in-c/">operators page</a> shows.</p>

<h2>A real register: STM32F4 GPIO mode fields</h2>

<p>ST's <a href="https://www.st.com/resource/en/reference_manual/rm0090-stm32f405415-stm32f407417-stm32f427437-and-stm32f429439-advanced-armcortexm4-based-32bit-mcus-stmicroelectronics.pdf">RM0090</a> (Rev 23), the reference manual for the STM32F405/407/415/417/427/429/437/439, gives a typical mix of one-bit and two-bit fields in the GPIO block. <code>GPIOx_MODER</code> at offset <code>0x00</code> has two bits per pin — <code>MODERy[1:0]</code> for pin <code>y</code> — with these encodings (§8.4.1):</p>

<table>
  <thead><tr><th>MODERy[1:0]</th><th>Mode</th></tr></thead>
  <tbody>
    <tr><td>00</td><td>Input (reset state)</td></tr>
    <tr><td>01</td><td>General-purpose output</td></tr>
    <tr><td>10</td><td>Alternate function</td></tr>
    <tr><td>11</td><td>Analog</td></tr>
  </tbody>
</table>

<p>Pin <code>y</code>'s field is bits <code>2y+1:2y</code>, so pin 5 is bits 11:10 and its mask is <code>GENMASK(11, 10)</code> = <code>0xC00</code>. The output data register <code>GPIOx_ODR</code> at offset <code>0x14</code> has one bit per pin in bits 15:0, with bits 31:16 reserved (§8.4.6). Port A's registers sit at <code>0x4002 0000</code>–<code>0x4002 03FF</code> (Table 1).</p>

<h2>Worked example 1: configure pin 5 as an output</h2>

<p>The test program ran the mask operations on ordinary variables in place of registers, so it builds and runs on a host. On the target, <code>reg</code> would be the <code>volatile uint32_t</code> register from the vendor header.</p>

<pre><code class="language-c">#define MODER_MASK(pin)   GENMASK(2u * (pin) + 1u, 2u * (pin))
#define MODE_OUTPUT 0x1u
#define MODE_AF     0x2u

uint32_t reg = 0;
reg |= BIT(5);          /* set    -&gt; 0x00000020 */
reg ^= BIT(7);          /* toggle -&gt; 0x000000A0 */
reg &amp;= ~BIT(5);         /* clear  -&gt; 0x00000080 */
/* (reg &amp; BIT(7)) != 0  -&gt; 1 */

/* Start: pin 5 in alternate-function mode (10), pin 4 output (01). */
uint32_t moder = FIELD_PREP(MODER_MASK(5), MODE_AF) | FIELD_PREP(MODER_MASK(4), MODE_OUTPUT);
/* moder == 0x00000900, FIELD_GET(MODER_MASK(5), moder) == 2 */

moder = (moder &amp; ~MODER_MASK(5)) | FIELD_PREP(MODER_MASK(5), MODE_OUTPUT);
/* moder == 0x00000500, pin 5 field == 1 (output), pin 4 untouched */</code></pre>

<p>The values in the comments are the ones the program printed. Pin 4's field (bits 9:8, value 01) survives both steps, and pin 5 ends in mode 01. That is the pattern for every multi-bit field: clear the full field, OR in the new value.</p>

<h2>Worked example 2 (failure case): clearing with the wrong mask width</h2>

<p>The same change written with a one-bit clear — a common slip when someone copies a one-bit-per-pin register pattern to a two-bit-per-pin one:</p>

<pre><code class="language-c">uint32_t bad = moder;            /* 0x00000900: pin 5 = 10 (alternate function) */
bad &amp;= ~BIT(10);                  /* clears only bit 10 of the 2-bit field */
bad |= MODE_OUTPUT &lt;&lt; 10;          /* sets bit 10 */</code></pre>

<p>Output: <code>0x00000D00</code>, pin 5 field = 3. Bit 11 was never cleared, so the field went from 10 to 11 — analog mode, not output. Nothing warns; the code compiles cleanly and the pin stops driving. It also only fails when the pin's previous mode had bit 11 set, so it passes on a pin still at its reset value of 00 and fails on one a bootloader or an earlier init routine configured. The fix is the full-width clear in example 1: <code>~MODER_MASK(5)</code>, not <code>~BIT(10)</code>. Deriving field masks from a single <code>MODER_MASK(pin)</code> definition, rather than writing shifts by hand at each call site, removes this class of mistake.</p>

<h2>Worked example 3 (failure case): a macro without parentheses</h2>

<pre><code class="language-c">#define IRQ_FLAGS_BAD   0x01u | 0x02u        /* no outer parentheses */
#define IRQ_FLAGS       (0x01u | 0x02u)
#define BIT_BAD(n)      1u &lt;&lt; n              /* no parentheses at all */

uint32_t reg = 0xFFu;
reg &amp; ~IRQ_FLAGS_BAD    /* expands to reg &amp; ~0x01u | 0x02u  -&gt; 0xFE */
reg &amp; ~IRQ_FLAGS        /*                                  -&gt; 0xFC */
BIT_BAD(3) * 2          /* expands to 1u &lt;&lt; 3 * 2 = 1u &lt;&lt; 6 -&gt; 0x40 */
BIT(3) * 2              /*                                  -&gt; 0x10 */</code></pre>

<p>The values are the program's output. <code>~</code> binds tighter than <code>&amp;</code>, which binds tighter than <code>|</code>, so the unparenthesised flag mask clears only bit 0 and then ORs bit 1 back in. <code>*</code> binds tighter than <code>&lt;&lt;</code>, so <code>BIT_BAD(3) * 2</code> shifts by 6. GCC's <code>-Wall</code> caught the first, with <code>warning: suggest parentheses around arithmetic in operand of '|' [-Wparentheses]</code>. It said nothing about the second. Parenthesise the whole body of every mask macro and every use of a parameter inside it.</p>

<h2>Read-modify-write: where masking goes wrong at run time</h2>

<p>C defines <code>E1 |= E2</code> as <code>E1 = E1 | (E2)</code> with <code>E1</code> evaluated once (N1570 §6.5.16.2p3). On a <code>volatile</code> register that is a load, an OR and a store — three steps, not one. The <a href="/posts/volatile-keyword-in-c/">volatile keyword page</a> shows the three Cortex-M4 instructions it compiles to. If an <a href="/posts/interrupt-service-routine/">interrupt service routine</a> writes the same register between the load and the store, the main code's store writes back the value it loaded and the ISR's change is lost. The window is a couple of instructions wide, so the bug is intermittent and passes most bench tests.</p>

<p>§6.5.16.2p3 adds that if <code>E1</code> has an atomic type, compound assignment is a read-modify-write with <code>memory_order_seq_cst</code> semantics. That covers shared flag words in RAM declared <code>_Atomic</code>. On Cortex-M4 the underlying primitive is the LDREX/STREX exclusive pair, which Arm's <a href="https://documentation-service.arm.com/static/5f2ac4ab60a93e65927bbdbf">Cortex-M4 Generic User Guide</a> (§2.2.7) describes as a way to perform "a guaranteed read-modify-write memory update sequence". Peripheral registers come from vendor headers as plain <code>volatile</code>, so for them the choices are:</p>

<ol>
  <li><strong>Mask interrupts</strong> around the read-modify-write. Simple, works everywhere, adds interrupt latency.</li>
  <li><strong>Use a set/reset register</strong> if the peripheral has one: a single write changes only the bits you name.</li>
  <li><strong>Use bit-banding</strong> if the core and device implement it: a single write to an alias address changes one bit.</li>
  <li><strong>Give each context its own register</strong>, so no register has two writers.</li>
</ol>

<h3>Set/reset registers: STM32 GPIOx_BSRR</h3>

<p>RM0090 §8.3 states the purpose of <code>GPIOx_BSRR</code> directly: "to allow atomic read/modify accesses to any of the GPIO registers. In this way, there is no risk of an IRQ occurring between the read and the modify access." The register at offset <code>0x18</code> (§8.4.7) has two halves:</p>

<ul>
  <li>Bits 15:0, <code>BSy</code>: writing 1 sets <code>ODR</code> bit <code>y</code>; writing 0 has no effect.</li>
  <li>Bits 31:16, <code>BRy</code>: writing 1 resets <code>ODR</code> bit <code>y</code>; writing 0 has no effect.</li>
  <li>If both <code>BSy</code> and <code>BRy</code> are set, <code>BSy</code> has priority.</li>
  <li>The bits are write-only and read back as 0. They can be written as a word, half-word or byte.</li>
</ul>

<p>So the mask becomes the value you write, and zeros mean "leave alone":</p>

<pre><code class="language-c">GPIOA-&gt;BSRR = BIT(5);          /* PA5 high */
GPIOA-&gt;BSRR = BIT(5 + 16);     /* PA5 low  */

/* Drive pins in mask m to the pattern in v in one write (derived from the BS/BR layout). */
GPIOA-&gt;BSRR = (v &amp; m) | ((~v &amp; m) &lt;&lt; 16);</code></pre>

<p>Because BSRR reads as 0, <code>BSRR |= x</code> is pointless: it reads 0 and writes <code>x</code>. Write with plain assignment. The last line sets some pins and clears others with a single register write instead of two read-modify-write sequences. <code>GPIOA-&gt;BSRR</code> here assumes the vendor header's <code>GPIO_TypeDef</code>-style struct; with the addresses from RM0090 the register is at <code>0x4002 0018</code> for port A.</p>

<h3>Bit-banding on Cortex-M4</h3>

<p>Arm's Cortex-M4 Generic User Guide (DUI 0553A §2.2.5) describes bit-banding as optional. Where it is implemented, two 1 MB regions — SRAM at <code>0x20000000</code>–<code>0x200FFFFF</code> and peripherals at <code>0x40000000</code>–<code>0x400FFFFF</code> — each have a 32 MB alias region (<code>0x22000000</code>–<code>0x23FFFFFF</code> and <code>0x42000000</code>–<code>0x43FFFFFF</code>). Every word in the alias maps to one bit in the bit-band region:</p>

<pre><code>bit_word_addr = bit_band_base + (byte_offset × 32) + (bit_number × 4)</code></pre>

<p>where <code>bit_band_base</code> is the start of the alias region, <code>byte_offset</code> is the byte's offset within the bit-band region and <code>bit_number</code> is 0–7. Writing to the alias word sets the target bit to bit[0] of the value written; reading returns 0 or 1. Arm's guide says a write to the alias "is performed as read-modify-write" by the hardware, so software issues one store.</p>

<p>RM0090 §2.3.3 confirms STM32F4 maps both the peripheral registers and SRAM to bit-band regions, and gives a worked example: bit 2 of the byte at SRAM <code>0x20000300</code> is at <code>0x22000000 + (0x300 × 32) + (2 × 4) = 0x22006008</code>. As a macro:</p>

<pre><code class="language-c">#define BITBAND_ALIAS(alias_base, region_base, addr, bit) \\
    ((alias_base) + (((addr) - (region_base)) * 32u) + ((bit) * 4u))

BITBAND_ALIAS(0x22000000u, 0x20000000u, 0x20000300u, 2u)   /* 0x22006008 */
BITBAND_ALIAS(0x42000000u, 0x40000000u, 0x40020014u, 5u)   /* 0x42400294 */</code></pre>

<p>The test program printed <code>0x22006008</code> for the first line, matching RM0090. The second is derived from RM0090's port A base (<code>0x4002 0000</code>) plus the <code>ODR</code> offset (<code>0x14</code>): the alias word for PA5's output bit. <code>*(volatile uint32_t *)0x42400294u = 1;</code> would drive PA5 high with a single store.</p>

<p>Two limits from the documentation. RM0090 says bit-band operations "are only available for Cortex-M4 with FPU accesses, and not from other bus masters (e.g. DMA)". And because it is optional in the core, a Cortex-M part from another family, or another vendor's Cortex-M4, may not have it — check the device's reference manual before writing alias addresses into portable code.</p>

<h2>C bit-fields vs masks</h2>

<p>C's own syntax for sub-word fields looks like a natural fit for registers:</p>

<pre><code class="language-c">struct ctrl {
    uint32_t enable   : 1;
    uint32_t mode     : 2;
    uint32_t          : 5;      /* unnamed padding */
    uint32_t prescale : 8;
};</code></pre>

<p>With GCC 12.2 on x86-64, <code>{ .enable = 1, .mode = 2, .prescale = 0x7F }</code> was 4 bytes with raw value <code>0x00007F05</code>: fields allocated from the least significant bit up. That result is specific to the compiler and ABI. N1570 §6.7.2.1p11 makes it implementation-defined whether a bit-field that does not fit goes into the next unit or straddles units, implementation-defined whether fields are allocated high-to-low or low-to-high within a unit, and unspecified what the alignment of the storage unit is. §6.7.2.1p5 allows bit-field types other than <code>_Bool</code>, <code>signed int</code> and <code>unsigned int</code> only as an implementation-defined extension, so even <code>uint32_t</code> above is relying on the compiler. Footnote 124 adds that you cannot take the address of a bit-field.</p>

<p>For a register, the other problem is access width. The reference manual says how a register may be accessed — RM0090 §8.4.8, for example, allows only 32-bit word access to <code>GPIOx_LCKR</code> during its lock sequence — and a bit-field assignment leaves the width and the number of accesses to the compiler. Masks on a <code>volatile uint32_t</code> give you the bit positions the datasheet documents and one access of the width you declared. Bit-fields are fine for internal data that never leaves the program; for registers and wire formats, use masks.</p>

<h2>Flag and permission masks</h2>

<p>The same operations manage software flags: a status word where each bit is an event, or a permission word where each bit is a right.</p>

<pre><code class="language-c">#define PERM_READ   (1u &lt;&lt; 0)
#define PERM_WRITE  (1u &lt;&lt; 1)
#define PERM_ERASE  (1u &lt;&lt; 2)

/* Wrong: true if the caller holds ANY of the required bits. */
static int allowed_bad(uint32_t held, uint32_t need) { return (held &amp; need) != 0; }
/* Right: true only if the caller holds ALL of them. */
static int allowed(uint32_t held, uint32_t need)     { return (held &amp; need) == need; }</code></pre>

<p>For a caller holding only <code>PERM_READ</code> and asking for <code>PERM_READ | PERM_ERASE</code>, the program printed 1 for <code>allowed_bad</code> and 0 for <code>allowed</code>. The wrong version grants erase rights to anyone who can read. It reads naturally — "if held and need" — which is why it survives review. Test against the full mask.</p>

<h2>The security angle: masks as bounds and as gates</h2>

<h3>Masking an untrusted index</h3>

<p>For a table whose size is a power of two, <code>idx &amp; (SIZE - 1)</code> maps any unsigned index into <code>0..SIZE-1</code> with one instruction and no branch. The <a href="/posts/ring-buffer-embedded-c/">ring buffer</a> relies on this for its read and write positions, and it is a cheap last line of defence when an index comes from a packet or a register:</p>

<pre><code class="language-c">#define TABLE_SIZE 64u
_Static_assert((TABLE_SIZE &amp; (TABLE_SIZE - 1u)) == 0, "TABLE_SIZE must be a power of two");
static uint8_t table[TABLE_SIZE];

static uint8_t lookup(uint32_t untrusted_idx)
{
    return table[untrusted_idx &amp; (TABLE_SIZE - 1u)];   /* always 0..63 */
}</code></pre>

<p>The <code>_Static_assert</code> matters. With a size that is not a power of two the mask still keeps the index in bounds — <code>x &amp; 99</code> can never exceed 99 — but it no longer reaches every slot. The test program masked 0 to 1023 with 99 for a 100-entry table and hit 16 of the 100 slots. 99 is <code>0b1100011</code>, four set bits, so only 2<sup>4</sup> = 16 results are possible (derived). The program is memory-safe and silently wrong.</p>

<p>A mask bounds the index; it does not validate it. A request for entry 70 in a 64-entry table becomes entry 6, which is a logic error even if it is not an out-of-bounds read. Reject out-of-range input first, as <a href="https://cwe.mitre.org/data/definitions/129.html">CWE-129</a> (improper validation of array index) expects, and keep the mask as defence in depth. On application processors with speculative execution, the Linux kernel's <a href="https://docs.kernel.org/staging/speculation.html">speculation documentation</a> describes how a mispredicted bounds check can still load <code>array[index]</code> speculatively, and provides <code>array_index_nospec(index, size)</code>, which returns an index "bounded to [0, size) even under cpu speculation conditions".</p>

<h3>Flag checks that gate access</h3>

<p>Debug unlock bits, secure-boot configuration words and permission words are all masks. The any-versus-all error above is one failure; another is reading a multi-bit field with a one-bit test. If, hypothetically, a two-bit lock field used <code>0b10</code> for "locked", a check that only looks at bit 0 being clear would read it as unlocked. Decode the whole field with its full mask and compare it to each documented value, with an explicit default that denies. The <a href="/posts/static-analysis-embedded-c/">static analysis page</a> covers the checkers that catch mismatched masks and unparenthesised macros before they ship, and the <a href="/posts/stride-threat-model-embedded/">STRIDE threat model</a> page covers where these checks sit in a device's trust boundaries.</p>

<h2>Practical rules</h2>

<ul>
  <li>Define every register field once, as a shifted mask (<code>GENMASK(h, l)</code> or equivalent), and derive shifts from it.</li>
  <li>Clear the whole field before inserting a new value: <code>(reg &amp; ~m) | FIELD_PREP(m, v)</code>.</li>
  <li>Use unsigned literals in every mask: <code>1u &lt;&lt; n</code>, <code>~0u</code>.</li>
  <li>Parenthesise every macro body and every macro parameter.</li>
  <li>Test "all of" with <code>(x &amp; m) == m</code>; use <code>!= 0</code> only when you mean "any of".</li>
  <li>Treat every <code>|=</code>, <code>&amp;=</code> and <code>^=</code> on a shared register as a race. Use a set/reset register, bit-banding, or a masked-interrupt section.</li>
  <li>Write BSRR-style registers with plain assignment, never <code>|=</code>.</li>
  <li>Keep C bit-fields for internal data; use masks for registers and wire formats.</li>
  <li>Make masked-index tables a power of two and enforce it with <code>_Static_assert</code>; still validate the index.</li>
</ul>
`;
