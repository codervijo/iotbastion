// v3.C — Hamming code: Hamming(7,4), syndrome decoding, SECDED, and where ECC shows up on MCUs and NAND.
// Primary keyword: "hamming code". Secondaries: "hamming(7,4)", "secded", "hamming distance".
// Sources fetched 2027-01-01: R. W. Hamming, "Error Detecting and Error Correcting Codes", BSTJ 29(2), 1950
// (zoo.cs.yale.edu PDF; archive.org record), ST RM0440 Rev 9 (STM32G4) §2.4.1, §3.3.2, §3.7.7,
// Linux Documentation/driver-api/mtd/nand_ecc.rst, drivers/mtd/nand/ecc-sw-hamming.c,
// Documentation/devicetree/bindings/mtd/nand-property.yaml, VUSec ECCploit project page and S&P 2019 paper record.
// The Hamming(7,4)/SECDED C code was compiled (gcc -Wall -Wextra -std=c11 -O2, and with -fsanitize=undefined)
// and run: exhaustive single- and double-bit error tests pass. The STM32G4 FLASH_ECCR snippet was compile-checked only.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "hamming-code",
  title: "Hamming Code: Hamming(7,4), Syndromes and SECDED in C",
  excerpt:
    "How Hamming(7,4) places parity bits, decodes a syndrome and corrects one error, why SECDED adds a bit, and how MCU flash ECC flags should be handled.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Why are Hamming parity bits at positions 1, 2, 4 and 8?",
      a: "Because each power of two has a single 1 in binary, so each of those positions is covered by exactly one parity check. That lets each parity bit be set independently of the others, and it makes the pattern of failed checks (the syndrome) equal to the binary position of the flipped bit.",
    },
    {
      q: "Can a Hamming code correct two-bit errors?",
      a: "No. Hamming(7,4) has minimum distance 3, so it corrects one error, and a two-bit error is always decoded to the wrong codeword. The extended (8,4) SECDED form has distance 4: it still corrects only one error but detects any two. Correcting two errors needs minimum distance 5, which means a different code such as BCH.",
    },
    {
      q: "What is the difference between Hamming code and SECDED?",
      a: "SECDED (single error correction, double error detection) is a Hamming code with one extra parity bit over the whole codeword. If that overall parity is odd, there was one error and the syndrome locates it; if it is even but the syndrome is non-zero, there were two errors and the word is reported as uncorrectable instead of being miscorrected.",
    },
    {
      q: "How many check bits does ECC need for 64 data bits?",
      a: "Seven Hamming check bits, because 2^7 = 128 is at least 64 + 7 + 1 while 2^6 = 64 is not, plus one overall parity bit for double-error detection: 8 check bits, 72 bits in all. That matches STM32G4 flash, which stores 8 ECC bits per 64-bit double word.",
    },
    {
      q: "Is a Hamming code the same as a CRC?",
      a: "No. A CRC only detects errors, so the data must be fetched again when it fails. A Hamming code corrects a single error in place, and its extended form detects double errors. Neither protects against deliberate changes: anyone can recompute the parity or the CRC.",
    },
  ],
};

export const body = `
<p>A Hamming code is an error-correcting code that adds parity bits at the power-of-two positions of a codeword (1, 2, 4, 8, …) so that, when one bit flips, the pattern of failed parity checks spells out the position of the flipped bit in binary. Hamming(7,4) carries 4 data bits in 7: three parity bits, one single-bit error corrected, minimum distance 3. Adding one overall parity bit gives the extended (8,4) code, SECDED: single-error correction, double-error detection. That SECDED principle is what sits behind most "ECC" on microcontroller flash and ECC RAM.</p>

<p>The code comes from R. W. Hamming, whose 1950 paper <a href="https://zoo.cs.yale.edu/classes/cs323/doc/Hamming.pdf">"Error Detecting and Error Correcting Codes"</a> (Bell System Technical Journal, vol. 29, pp. 147–160; also on <a href="https://archive.org/details/bstj29-2-147">archive.org</a>) derives it from first principles in a few pages. The rest of this page follows that derivation, then turns it into working C and connects it to the ECC flags you meet in a reference manual.</p>

<h2>How the parity bits are placed</h2>

<p>Hamming starts from a requirement: after applying k parity checks to a received word, write a 0 for each check that passes and a 1 for each that fails, and read the result as a binary number, the <em>checking number</em> (today, the <strong>syndrome</strong>). It must be 0 when there is no error and otherwise give the position of the single wrong bit. A word of n = m + k bits has n possible error positions plus the "no error" case, so k check bits must satisfy</p>

<p><strong>2<sup>k</sup> ≥ m + k + 1</strong></p>

<p>For k = 3 this allows n = 7 and m = 4, the paper's seven-position example. The same inequality gives 11 data bits in 15 with k = 4 (Hamming's Table I), and for 64 data bits gives k = 7, since 2<sup>6</sup> = 64 is less than 64 + 6 + 1 but 2<sup>7</sup> = 128 is at least 64 + 7 + 1 (derived).</p>

<p>Then the placement. For the syndrome to name the position, the first check must fail for every position whose binary representation ends in 1 (positions 1, 3, 5, 7, …), the second for every position with a 1 in the second binary digit (2, 3, 6, 7, …), the third for every position with a 1 in the third digit (4, 5, 6, 7, …). Hamming puts the check bits at positions 1, 2, 4, 8, … because each of those appears in exactly one check, which makes "the setting of the check positions independent of each other". Everything else carries data.</p>

<table>
  <thead><tr><th>Position</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th></tr></thead>
  <tbody>
    <tr><td>Role</td><td>p1</td><td>p2</td><td>d1</td><td>p4</td><td>d2</td><td>d3</td><td>d4</td></tr>
    <tr><td>Binary</td><td>001</td><td>010</td><td>011</td><td>100</td><td>101</td><td>110</td><td>111</td></tr>
    <tr><td>Checked by p1</td><td>✓</td><td></td><td>✓</td><td></td><td>✓</td><td></td><td>✓</td></tr>
    <tr><td>Checked by p2</td><td></td><td>✓</td><td>✓</td><td></td><td></td><td>✓</td><td>✓</td></tr>
    <tr><td>Checked by p4</td><td></td><td></td><td></td><td>✓</td><td>✓</td><td>✓</td><td>✓</td></tr>
  </tbody>
</table>

<p>Each parity bit is chosen so its group has even parity:</p>

<ul>
  <li>p1 = d1 ⊕ d2 ⊕ d4 (positions 3, 5, 7)</li>
  <li>p2 = d1 ⊕ d3 ⊕ d4 (positions 3, 6, 7)</li>
  <li>p4 = d2 ⊕ d3 ⊕ d4 (positions 5, 6, 7)</li>
</ul>

<h2>Syndrome decoding</h2>

<p>On receipt, recompute each check over its positions. Because each position's binary number records exactly which checks cover it, a single flip at position j makes exactly the checks in j's binary representation fail, and the syndrome equals j. Hamming's own example takes the codeword for decimal 12, 0111100, flips position 5 to get 0111000, and finds checks 1 and 3 failing: binary 101, position 5.</p>

<p>There is a compact way to compute this in software. The syndrome of a received word is the XOR of the position numbers of all its 1 bits. For a valid codeword every check has even parity, so the XOR is 0; a single flip at position j adds or removes j from that XOR, leaving j. That is one loop and no tables, and it is the approach the code below uses. If XOR-based tricks are unfamiliar, <a href="/posts/bitwise-operators-in-c/">bitwise operators in C</a> covers <code>^</code>, shifts and masks.</p>

<h2>Hamming distance, and why (7,4) can correct one error</h2>

<p>The Hamming distance between two words is the number of positions in which they differ. Hamming's Table V summarises what a code's minimum distance buys:</p>

<table>
  <thead><tr><th>Minimum distance</th><th>Capability</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>Uniqueness only</td></tr>
    <tr><td>2</td><td>Single error detection (a parity bit)</td></tr>
    <tr><td>3</td><td>Single error correction (Hamming(7,4))</td></tr>
    <tr><td>4</td><td>Single error correction plus double error detection (extended Hamming, SECDED)</td></tr>
    <tr><td>5</td><td>Double error correction</td></tr>
  </tbody>
</table>

<p>With distance 3, a single error leaves the received word closer to the right codeword than to any other, so "nearest codeword" decoding corrects it. Hamming also notes that correction can be traded for detection: a distance-5 code can correct two errors, or correct one and detect three, or detect four.</p>

<h3>Code rate</h3>

<p>Code rate is data bits over total bits. Hamming(7,4) is 4/7, about 57%; the (8,4) SECDED form is 4/8, 50%. Longer codes are far cheaper: SECDED over 64 data bits needs the 7 Hamming check bits derived above plus 1 overall parity bit, 72 bits in all, a rate of 64/72, about 89% (derived). That 72-bit shape is exactly what shows up in MCU flash, below.</p>

<h2>SECDED: the extended (8,4) code</h2>

<p>Section 4 of Hamming's paper adds one more position holding an even-parity check over all the others. Decoding then separates three cases:</p>

<ol>
  <li><strong>No error:</strong> syndrome 0, overall parity even.</li>
  <li><strong>Single error:</strong> overall parity odd. The syndrome gives the position, with 0 now meaning the extra parity bit itself.</li>
  <li><strong>Double error:</strong> overall parity even, but the syndrome is non-zero. Something is wrong and it cannot be located, so report it rather than "correct" it.</li>
</ol>

<h2>Worked example 1: Hamming(7,4) and SECDED in C</h2>

<p>The encoder and decoders below store the codeword in a byte with bit i holding position i, so the code reads like the table. Bit 0 is unused by the (7,4) code and holds the overall parity bit in the (8,4) form.</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;
#include &lt;stdio.h&gt;

/* Codeword layout: bit i holds Hamming position i (1..7).
 * Positions 1, 2, 4 are parity; 3, 5, 6, 7 carry data d1..d4.
 * Bit 0 holds the overall parity bit used by the SECDED (8,4) form. */
#define BIT(w, i) (((w) &gt;&gt; (i)) &amp; 1u)

/* data: d1 in bit 3, d2 in bit 2, d3 in bit 1, d4 in bit 0, so 0xB is "1011" */
static uint8_t hamming74_encode(uint8_t data)
{
    unsigned d1 = BIT(data, 3), d2 = BIT(data, 2);
    unsigned d3 = BIT(data, 1), d4 = BIT(data, 0);
    unsigned p1 = d1 ^ d2 ^ d4;            /* covers positions 1,3,5,7 */
    unsigned p2 = d1 ^ d3 ^ d4;            /* covers positions 2,3,6,7 */
    unsigned p4 = d2 ^ d3 ^ d4;            /* covers positions 4,5,6,7 */
    return (uint8_t)(p1 &lt;&lt; 1 | p2 &lt;&lt; 2 | d1 &lt;&lt; 3 | p4 &lt;&lt; 4 |
                     d2 &lt;&lt; 5 | d3 &lt;&lt; 6 | d4 &lt;&lt; 7);
}

/* Syndrome = XOR of the positions of every set bit (1..7).
 * 0 for a valid codeword, otherwise the position of a single error. */
static unsigned hamming74_syndrome(uint8_t cw)
{
    unsigned s = 0;
    for (unsigned pos = 1; pos &lt;= 7; pos++)
        if (BIT(cw, pos))
            s ^= pos;
    return s;
}

static uint8_t hamming74_data(uint8_t cw)
{
    return (uint8_t)(BIT(cw, 3) &lt;&lt; 3 | BIT(cw, 5) &lt;&lt; 2 |
                     BIT(cw, 6) &lt;&lt; 1 | BIT(cw, 7));
}

/* Plain Hamming(7,4): always "corrects" a non-zero syndrome. */
static uint8_t hamming74_decode(uint8_t cw)
{
    unsigned s = hamming74_syndrome(cw);
    if (s != 0)
        cw ^= (uint8_t)(1u &lt;&lt; s);
    return hamming74_data(cw);
}

/* Extended Hamming (8,4): bit 0 makes the parity of all 8 bits even. */
static uint8_t secded84_encode(uint8_t data)
{
    uint8_t cw = hamming74_encode(data);
    unsigned p0 = 0;
    for (unsigned i = 1; i &lt;= 7; i++)
        p0 ^= BIT(cw, i);
    return (uint8_t)(cw | p0);
}

enum secded_status { SECDED_OK, SECDED_CORRECTED, SECDED_UNCORRECTABLE };

static enum secded_status secded84_decode(uint8_t cw, uint8_t *data)
{
    unsigned s = hamming74_syndrome(cw);
    unsigned parity = 0;
    for (unsigned i = 0; i &lt;= 7; i++)
        parity ^= BIT(cw, i);

    if (s == 0 &amp;&amp; parity == 0) {           /* no error */
        *data = hamming74_data(cw);
        return SECDED_OK;
    }
    if (parity == 1) {                     /* odd number of flips: assume one */
        cw ^= (uint8_t)(1u &lt;&lt; s);          /* s == 0 means bit 0 itself */
        *data = hamming74_data(cw);
        return SECDED_CORRECTED;
    }
    return SECDED_UNCORRECTABLE;           /* s != 0, parity even: two flips */
}</code></pre>

<p>A test <code>main()</code> (in the same file, not shown) computes the minimum distance over all 16 codewords, then for each of the 16 data values tries every single-bit flip and every double-bit flip against both decoders. Compiled with <code>gcc -Wall -Wextra -std=c11 -O2</code>, and again with <code>-fsanitize=undefined</code>, it printed:</p>

<pre><code>min distance: (7,4) = 3, (8,4) = 4
(7,4) single-bit errors corrected: 112/112
(7,4) double-bit errors decoded to wrong data: 336/336
(8,4) single-bit errors corrected: 128/128
(8,4) double-bit errors flagged uncorrectable: 448/448
error-free codewords decoded wrongly: 0
1011 -&gt; 0110011  flip pos 5 -&gt; 0110111  syndrome 5  decoded 0xB
flip pos 5,7 -&gt; syndrome 2  decoded 0xE</code></pre>

<p>All 112 single-bit errors in (7,4) codewords and all 128 in (8,4) codewords were corrected, and all 448 double-bit errors in the (8,4) code were flagged as uncorrectable. The measured minimum distances, 3 and 4, match Hamming's Table V. The line about 336 double errors is the failure case below.</p>

<h2>Worked example 2: encode 1011, flip a bit, decode</h2>

<p>Take data bits d1 d2 d3 d4 = 1 0 1 1.</p>

<ul>
  <li>p1 = d1 ⊕ d2 ⊕ d4 = 1 ⊕ 0 ⊕ 1 = 0</li>
  <li>p2 = d1 ⊕ d3 ⊕ d4 = 1 ⊕ 1 ⊕ 1 = 1</li>
  <li>p4 = d2 ⊕ d3 ⊕ d4 = 0 ⊕ 1 ⊕ 1 = 0</li>
</ul>

<p>In positions 1 to 7 the codeword is <strong>0 1 1 0 0 1 1</strong>. This is the entry for decimal 11 in Hamming's Table III, whose information positions 3, 5, 6, 7 hold 1, 0, 1, 1.</p>

<p>Flip position 5 (d2) in transit: the receiver sees 0 1 1 0 1 1 1. The 1 bits are at positions 2, 3, 5, 6 and 7, and 2 ⊕ 3 ⊕ 5 ⊕ 6 ⊕ 7 = 5. Checked the long way: p1's group (1, 3, 5, 7) now holds 0, 1, 1, 1, odd, fail; p2's group (2, 3, 6, 7) holds 1, 1, 1, 1, even, pass; p4's group (4, 5, 6, 7) holds 0, 1, 1, 1, odd, fail. Reading p4 p2 p1 = 1 0 1 gives 5. Flip position 5 back and the data is 1011 again, which is what the program printed: <code>syndrome 5  decoded 0xB</code>.</p>

<h2>Worked example 3 (failure): a double-bit error miscorrected</h2>

<p>Now flip positions 5 and 7 of the same codeword. The syndrome is 5 ⊕ 7 = 2, a perfectly plausible single-error syndrome pointing at parity bit p2. The plain (7,4) decoder flips position 2 and returns data 1110 (0xE): two data bits are still wrong, and the decoder reports the word as fixed. The exhaustive run shows this is not bad luck. Every one of the 336 possible double-bit errors (16 codewords × 21 bit pairs) decoded to the wrong data, because with minimum distance 3 a double error always lands at distance 1 from some other codeword.</p>

<p>That is why memory ECC is SECDED rather than plain Hamming. In the (8,4) decoder above, the same two flips leave the overall parity even with a non-zero syndrome, so it returns <code>SECDED_UNCORRECTABLE</code> instead of wrong data. SECDED has its own limit: three or more flips can look like a single error, or like no error at all.</p>

<h2>Where Hamming-style ECC appears in embedded systems</h2>

<h3>MCU flash ECC: STM32G4 as a worked register example</h3>

<p>The STM32G4 reference manual (<a href="https://www.st.com/resource/en/reference_manual/rm0440-stm32g4-series-advanced-armbased-32bit-mcus-stmicroelectronics.pdf">RM0440</a> Rev 9, §3.3.2 and §3.7.7 for category 3 devices) describes the embedded flash ECC as 8 bits per 64-bit double word: 72-bit words, one error corrected and two detected. ST does not name the code, but 8 check bits over 64 data bits is the (72, 64) SECDED shape derived above. What matters in firmware is the flag behaviour:</p>

<ul>
  <li>A corrected single error sets <strong>ECCC</strong> (bit 30) in <code>FLASH_ECCR</code> (offset 0x18 from the flash interface at 0x4002 2000). If <strong>ECCCIE</strong> (bit 24) is set, an interrupt is generated. The read returns corrected data.</li>
  <li>A detected double error sets <strong>ECCD</strong> (bit 31) and generates an <strong>NMI</strong>. The data was not corrected.</li>
  <li>The failing address goes into <strong>ADDR_ECC[18:0]</strong>, with <strong>BK_ECC</strong> (bit 21) for the bank in dual-bank mode and <strong>SYSF_ECC</strong> (bit 22) if the error is in system flash. In single-bank mode each 128-bit read carries two double words, so ECCC2 and ECCD2 (bits 28 and 29) report the upper half.</li>
  <li>The flags are cleared by writing 1. While any flag is set, ADDR_ECC and BK_ECC are <em>not updated</em> on a new error; FLASH_ECCR is updated only once the flags are cleared.</li>
  <li>For virgin (erased) data, 0xFF FFFF FFFF FFFF FFFF, one error is detected and corrected but double-error detection is not supported.</li>
  <li>A re-read of the failing address may not raise the error again if the data is still in the current buffer, even after the flags are cleared.</li>
</ul>

<p>The same part protects SRAM differently. RM0440 §2.4.1 describes a parity check, not ECC, on the first 32 Kbytes of SRAM1 and the whole CCM SRAM on category 3 and 4 devices: 1 parity bit per byte on a 36-bit bus, enabled by the SRAM_PE option bit, with a parity failure raising an NMI. Parity is distance 2, so it detects a single error and corrects nothing. The manual advises initialising the whole SRAM at startup so that reading never-written locations doesn't trip it.</p>

<p>Capturing the ECC event, using only the fields above:</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;

/* STM32G4 (RM0440): flash registers at 0x4002 2000, FLASH_ECCR at offset 0x18 */
#define FLASH_ECCR      (*(volatile uint32_t *)0x40022018u)
#define ECCR_ECCD       (1u &lt;&lt; 31)   /* two errors detected (NMI)        */
#define ECCR_ECCC       (1u &lt;&lt; 30)   /* one error detected and corrected */
#define ECCR_ECCD2      (1u &lt;&lt; 29)   /* DBANK = 0: upper double word     */
#define ECCR_ECCC2      (1u &lt;&lt; 28)
#define ECCR_SYSF_ECC   (1u &lt;&lt; 22)   /* error is in system flash         */
#define ECCR_BK_ECC     (1u &lt;&lt; 21)   /* DBANK = 1: 0 = bank 1, 1 = bank 2 */
#define ECCR_ADDR_MASK  0x7FFFFu     /* ADDR_ECC[18:0]                   */

struct flash_ecc_event {
    uint32_t addr;
    uint8_t  bank;        /* valid when DBANK = 1 or SYSF_ECC = 1 */
    uint8_t  sysflash;
    uint8_t  corrected;   /* ECCC or ECCC2 */
    uint8_t  detected;    /* ECCD or ECCD2: data was NOT corrected */
};

/* Call from the flash interrupt (ECCC, with ECCCIE set) and from the NMI
 * handler (ECCD). Returns 0 if no ECC flag was set. */
int flash_ecc_capture(struct flash_ecc_event *ev)
{
    uint32_t r = FLASH_ECCR;
    uint32_t flags = r &amp; (ECCR_ECCD | ECCR_ECCC | ECCR_ECCD2 | ECCR_ECCC2);

    if (flags == 0)
        return 0;
    ev-&gt;addr      = r &amp; ECCR_ADDR_MASK;
    ev-&gt;bank      = (r &amp; ECCR_BK_ECC) ? 2 : 1;
    ev-&gt;sysflash  = (r &amp; ECCR_SYSF_ECC) != 0;
    ev-&gt;corrected = (r &amp; (ECCR_ECCC | ECCR_ECCC2)) != 0;
    ev-&gt;detected  = (r &amp; (ECCR_ECCD | ECCR_ECCD2)) != 0;

    /* The flags are write-1-to-clear. Writing back what was read clears
     * exactly the flags that were set and keeps ECCCIE as it was.
     * Until they are cleared, ADDR_ECC is frozen on this first error. */
    FLASH_ECCR = r;
    return 1;
}</code></pre>

<p>This compiles cleanly on the host with <code>-Wall -Wextra -std=c11</code>; it has not been run on a G4. Where you hook it in (the flash interrupt for ECCC and the NMI handler for ECCD) depends on your vector table. The register is <code>volatile</code> for the reasons in <a href="/posts/volatile-keyword-in-c/">the volatile keyword page</a>, and the <a href="/posts/interrupt-service-routine/">interrupt service routine</a> page covers keeping the handler short.</p>

<h3>Failure case: ignoring the ECC interrupts</h3>

<p>Firmware that never enables ECCCIE, or enables it with a handler that only clears the flag, throws away the only early warning the flash gives. Corrected errors are silent by design: reads succeed and the product works, while a double word that already has one bad bit is one more flip from an uncorrectable error. When that happens, ECCD raises an NMI, and an NMI handler that doesn't read FLASH_ECCR has no record of which double word failed. The RM0440 freeze rule makes it worse: if an earlier ECCC was never cleared, ADDR_ECC still holds that old address, not the new one.</p>

<p>The useful pattern is to log every ECCC event with its address (to a counter in RAM, a log sector, or telemetry), treat a rising count on one address as a reason to rewrite or retire that data, and make the NMI path record ECCD plus the address before it resets or enters a safe state.</p>

<h3>NAND flash: Linux software Hamming ECC</h3>

<p>The Linux MTD documentation puts it plainly: NAND flash "is not extremely reliable", so error detection and sometimes correction are needed, and Linux can do the correction in software. The kernel's <a href="https://raw.githubusercontent.com/torvalds/linux/master/drivers/mtd/nand/ecc-sw-hamming.c"><code>ecc-sw-hamming.c</code></a> "detects and corrects 1 bit errors" per 256- or 512-byte step, with a 3-byte ECC per step (<code>code_size = 3</code>, <code>strength = 1</code>). Its correction function returns 1 after fixing a data bit or finding the error in the ECC bytes themselves, and <code>-EBADMSG</code> for an uncorrectable error. The <a href="https://raw.githubusercontent.com/torvalds/linux/master/Documentation/driver-api/mtd/nand_ecc.rst">driver documentation</a> describes the scheme as a Hamming code over the sector's rows and columns: 16 row-parity and 6 column-parity bits packed into the 3 ECC bytes, with the last two bits of the third byte fixed at 1. A single correctable error shows up as exactly 11 ones when the stored and recomputed ECC are XORed.</p>

<p>In devicetree, the <a href="https://raw.githubusercontent.com/torvalds/linux/master/Documentation/devicetree/bindings/mtd/nand-property.yaml">NAND bindings</a> select this with <code>nand-ecc-algo = "hamming"</code>; the other values are <code>bch</code> and <code>rs</code>, and <code>nand-ecc-strength</code> sets the maximum bits corrected per step. A strength-1 engine is only enough if the part's datasheet asks for no more than one correctable bit per step; anything higher is a job for BCH or a controller engine. The <a href="/posts/3d-nand-flash/">3D NAND page</a> covers how to read those requirements and the rest of the raw-NAND stack.</p>

<h2>Hamming vs CRC, BCH and Reed–Solomon</h2>

<ul>
  <li><strong>CRC</strong> detects errors and corrects none: when the check fails, the only remedy is to fetch or rewrite the data. The <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC</a> page covers CRCs, and why neither a CRC nor an ECC code protects against deliberate tampering.</li>
  <li><strong>Hamming / SECDED</strong> corrects one bit per codeword and (extended) detects two. It is the structure of the 72-bit flash words above, and the Linux software engine for NAND.</li>
  <li><strong>BCH and Reed–Solomon</strong> are the other two algorithms the Linux NAND binding offers (<code>bch</code>, <code>rs</code>), for parts that need more than one corrected bit per step; <code>nand-ecc-strength</code> sets how many. They cost more parity and a more complex decoder than Hamming.</li>
</ul>

<h2>Security: ECC is not a Rowhammer defence by itself</h2>

<p>Rowhammer is a DRAM fault: when many reads or writes hit one memory location, a bit may flip in a completely different location. ECC memory, which the VUSec team describes as adding enough redundancy to correct single bit flips in a word of, say, 64 bits and detecting two (the SECDED behaviour above), was widely considered a good defence. The VUSec group's <a href="https://www.vusec.net/projects/eccploit/">ECCploit</a> work (<a href="https://download.vusec.net/papers/eccploit_sp19.pdf">IEEE S&amp;P 2019</a>) showed that "ECC merely slows down the Rowhammer attack and is not enough to stop it". Two flips in a word are detected and crash the program, but "three bitflips in the right places" bypass ECC, and the researchers found them using a timing side channel: reading a location whose bit needs correcting takes measurably longer. The experiments focused on DDR3, on server hardware, but the recommendation applies to any system with ECC memory, including embedded Linux boards: "Make sure that the error reporting software stack is working and that the system safely reacts to ECC errors." That is the same conclusion as the flash failure case above, reached from the attacker's side: a corrected-error count that nobody reads is a signal nobody acts on.</p>

<h2>Practical guidance</h2>

<ul>
  <li>If your MCU has flash ECC, enable the correction interrupt, log every event with its address, and clear the flags so the next address is captured.</li>
  <li>Make the NMI handler read the ECC register before it does anything else.</li>
  <li>Find out whether your SRAM has ECC or only parity. Parity detects; it does not correct.</li>
  <li>Initialise parity- or ECC-protected RAM at startup when the manual says to.</li>
  <li>Don't expect a software Hamming code to be enough for NAND whose datasheet requires more than one bit per step; use BCH or the controller's engine.</li>
  <li>If you implement Hamming yourself (for example over a radio link or EEPROM), use the extended SECDED form, and test it exhaustively: with 16 codewords and 8 bit positions, every single and double error can be tried, as above.</li>
</ul>
`;
