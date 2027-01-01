// v3.C — fundamentals: bitwise operators in C.
// Primary keyword: "bitwise operators in c". Secondaries: "bitwise in c", "bitwise xor in c".
// Scope split: operator semantics, promotions, UB, precedence, XOR, popcount. Register
// set/clear/field idioms live on bit-masking-in-c — keep them brief here.
// Sources fetched 2027-01-01: ISO/IEC 9899:201x committee draft N1570 (§6.3.1.1p2,
// §6.3.1.8, §6.5p4 and footnote 85, §6.5.3.3, §6.5.7, §6.5.10–6.5.14, §6.5.16.2);
// GCC manual "Integers implementation" (4.5) and "Bit Operation Builtins"; SEI CERT C
// INT34-C and INT13-C.
// Code examples compiled and run 2027-01-01 with gcc 12.2.0 (Debian 12.2.0-14+deb12u1),
// -Wall -Wextra -std=c11 -O2, x86-64; the UBSan run used -O0 -fsanitize=shift.
// All printed values and warning texts below are from those runs.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "bitwise-operators-in-c",
  title: "Bitwise Operators in C: &, |, ^, ~, <<, >> and Their Traps",
  excerpt:
    "The six bitwise operators in C with truth tables, what the C standard says about promotion and shifts, XOR uses, popcount, and the bugs they cause.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is right shift in C arithmetic or logical?",
      a: "For unsigned values and non-negative signed values, right shift divides by a power of two and the vacated bits are zero. For a negative signed value, the C standard (N1570 §6.5.7p5) makes the result implementation-defined. GCC documents that it sign-extends, so -16 >> 2 is -4 with GCC. Other compilers may differ, which is why CERT INT13-C says to use shifts only on unsigned operands.",
    },
    {
      q: "Is 1 << 31 undefined behaviour in C?",
      a: "Where int is 32 bits, yes. The literal 1 is a signed int, and §6.5.7p4 makes a signed left shift undefined when the result is not representable; 2^31 does not fit in a 32-bit int. GCC documents that it does not exploit this particular case, but -fsanitize=shift reports it at run time. Write 1u << 31 instead.",
    },
    {
      q: "Why does ~ on a uint8_t give a huge or negative number?",
      a: "The integer promotions run before ~ is applied (§6.5.3.3p4), so a uint8_t is converted to int first. ~0xC5 is then the int 0xFFFFFF3A, not 0x3A. Cast the result back, (uint8_t)~x, or store it in a uint8_t before comparing it with anything.",
    },
    {
      q: "What is the difference between & and && in C?",
      a: "& works bit by bit on integers and always evaluates both operands. && treats each operand as true or false, yields the int 0 or 1, evaluates left to right and skips the second operand when the first is 0 (§6.5.13). 2 & 1 is 0; 2 && 1 is 1.",
    },
    {
      q: "Is the XOR swap trick faster than using a temporary variable?",
      a: "Nothing in the language makes it faster, and it has a real bug: if both operands are the same object, the first XOR zeroes it and the value is lost. A plain swap through a temporary is clearer and has no such edge case, so use that.",
    },
    {
      q: "How do I count the set bits in an integer in C?",
      a: "With GCC or Clang, __builtin_popcount (unsigned int), __builtin_popcountl and __builtin_popcountll return the number of 1 bits; __builtin_parity returns that count modulo 2. A portable fallback is the loop v &= v - 1, which clears the lowest set bit each iteration and runs once per set bit.",
    },
  ],
};

export const body = `
<p>C has six bitwise operators: <code>&amp;</code> (AND), <code>|</code> (OR), <code>^</code> (exclusive OR), <code>~</code> (complement), <code>&lt;&lt;</code> (left shift) and <code>&gt;&gt;</code> (right shift). They work on the individual bits of integer operands — each result bit of <code>&amp;</code>, <code>|</code> and <code>^</code> depends only on the matching bits of the two inputs, <code>~</code> flips every bit, and the shifts move bits left or right by a given count. Before any of them runs, small types such as <code>uint8_t</code> are promoted to <code>int</code>, and shifts have undefined cases — a negative count, a count at or above the operand's width, or a signed result that overflows — so embedded code does bitwise work on unsigned types.</p>

<p>The operators themselves are one line each. What causes bugs is everything around them: the promotions, the precedence table, and the parts the C standard leaves undefined or up to the compiler. The rest of this page works through those with examples compiled with GCC. For the register idioms built on top — set, clear and toggle a bit, extract a field, avoid read-modify-write races — see the companion page on <a href="/posts/bit-masking-in-c/">bit masking in C</a>.</p>

<h2>The six operators and their truth tables</h2>

<p>The C11 draft <a href="https://www.open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf">N1570</a> defines the binary operators in terms of each bit position in the converted operands. For <code>&amp;</code>, a result bit is set "if and only if each of the corresponding bits in the converted operands is set" (§6.5.10p4). For <code>|</code>, it is set if "at least one" is set (§6.5.12p4). For <code>^</code>, it is set if "exactly one" is set (§6.5.11p4). Per bit, that is:</p>

<table>
  <thead><tr><th>a</th><th>b</th><th>a &amp; b</th><th>a | b</th><th>a ^ b</th><th>~a</th></tr></thead>
  <tbody>
    <tr><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1</td></tr>
    <tr><td>0</td><td>1</td><td>0</td><td>1</td><td>1</td><td>1</td></tr>
    <tr><td>1</td><td>0</td><td>0</td><td>1</td><td>1</td><td>0</td></tr>
    <tr><td>1</td><td>1</td><td>1</td><td>1</td><td>0</td><td>0</td></tr>
  </tbody>
</table>

<p>The unary <code>~</code> gives "the bitwise complement of its (promoted) operand" (§6.5.3.3p4). For an unsigned promoted type, <code>~E</code> equals the type's maximum value minus <code>E</code>.</p>

<p>The shifts are arithmetic on the value, not on a bit string of fixed length. For an unsigned <code>E1</code>, <code>E1 &lt;&lt; E2</code> is E1 × 2<sup>E2</sup> reduced modulo one more than the type's maximum, and vacated bits are filled with zeros (§6.5.7p4). For unsigned or non-negative <code>E1</code>, <code>E1 &gt;&gt; E2</code> is the integral part of E1 / 2<sup>E2</sup> (§6.5.7p5).</p>

<p>A short program shows the operators on two 8-bit values, <code>a = 0xC5</code> (1100 0101) and <code>b = 0x5A</code> (0101 1010):</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;
#include &lt;stdio.h&gt;

int main(void)
{
    uint8_t a = 0xC5;   /* 1100 0101 */
    uint8_t b = 0x5A;   /* 0101 1010 */

    printf("a &amp; b  = 0x%02X\\n", a &amp; b);
    printf("a | b  = 0x%02X\\n", a | b);
    printf("a ^ b  = 0x%02X\\n", a ^ b);
    printf("~a     = 0x%X\\n", (unsigned)~a);      /* computed as int */
    printf("(uint8_t)~a = 0x%02X\\n", (uint8_t)~a);
    printf("a &lt;&lt; 1 = 0x%X\\n", a &lt;&lt; 1);           /* computed as int */
    printf("a &gt;&gt; 2 = 0x%02X\\n", a &gt;&gt; 2);
    return 0;
}</code></pre>

<p>Output with GCC 12.2 on x86-64:</p>

<pre><code>a &amp; b  = 0x40
a | b  = 0xDF
a ^ b  = 0x9F
~a     = 0xFFFFFF3A
(uint8_t)~a = 0x3A
a &lt;&lt; 1 = 0x18A
a &gt;&gt; 2 = 0x31</code></pre>

<p>Two of those lines surprise people. <code>~a</code> is not <code>0x3A</code>, and <code>a &lt;&lt; 1</code> is not <code>0x8A</code>. Both come from the integer promotions.</p>

<h2>Integer promotions: why a uint8_t is not 8 bits wide in an expression</h2>

<p>N1570 §6.3.1.1p2 says that any integer type whose conversion rank is no higher than <code>int</code> — <code>char</code>, <code>short</code>, <code>uint8_t</code>, <code>uint16_t</code> on a 32-bit target — is converted to <code>int</code> when used in an expression, provided <code>int</code> can represent all its values. These are the integer promotions. The unary <code>~</code> and both shift operators apply them to their operands, and the type of a shift result is "that of the promoted left operand" (§6.5.7p3). The binary <code>&amp;</code>, <code>|</code> and <code>^</code> go further and perform the usual arithmetic conversions (§6.3.1.8), which start with the promotions and then bring both operands to a common type.</p>

<p>The consequences for embedded code:</p>

<ul>
  <li><strong><code>~</code> on a small unsigned type sets the high bits.</strong> <code>~(uint8_t)0xC5</code> is the <code>int</code> value with bit pattern <code>0xFFFFFF3A</code> on a 32-bit <code>int</code> — a negative number. Comparing it with an 8-bit value gives the wrong answer (see the failure case below).</li>
  <li><strong>Left shifts of small types do not truncate.</strong> <code>a &lt;&lt; 1</code> with <code>a</code> a <code>uint8_t</code> is computed as <code>int</code>, so the bit shifted out of position 7 lands in bit 8. Truncation only happens when the result is stored into an 8-bit object.</li>
  <li><strong>The type of the left operand sets the width of a shift, not the destination.</strong> <code>uint64_t m = 1 &lt;&lt; 40;</code> shifts the <code>int</code> 1, which is undefined for a 32-bit <code>int</code>. Write <code>UINT64_C(1) &lt;&lt; 40</code> or <code>1ull &lt;&lt; 40</code>. GCC 12.2 warns about the constant form with <code>-Wshift-count-overflow</code>; it gave no warning when the count was a function parameter.</li>
  <li><strong>A signed and an unsigned operand are converted to a common type.</strong> In <code>int &amp; unsigned int</code>, the <code>int</code> is converted to <code>unsigned int</code> under §6.3.1.8, so a negative value becomes a large unsigned bit pattern.</li>
</ul>

<h2>The undefined and implementation-defined parts</h2>

<p>§6.5p4 of N1570 names <code>~</code>, <code>&lt;&lt;</code>, <code>&gt;&gt;</code>, <code>&amp;</code>, <code>^</code> and <code>|</code> collectively as the bitwise operators and warns that they "have implementation-defined and undefined aspects for signed types". The specific cases, all from §6.5.7:</p>

<table>
  <thead><tr><th>Expression</th><th>Status in C11</th><th>Where</th></tr></thead>
  <tbody>
    <tr><td>Shift count negative, or ≥ the width of the promoted left operand</td><td>Undefined, for both <code>&lt;&lt;</code> and <code>&gt;&gt;</code>, signed and unsigned</td><td>§6.5.7p3</td></tr>
    <tr><td><code>E1 &lt;&lt; E2</code> with signed <code>E1</code> negative</td><td>Undefined</td><td>§6.5.7p4</td></tr>
    <tr><td><code>E1 &lt;&lt; E2</code> with signed <code>E1</code> ≥ 0 and E1 × 2<sup>E2</sup> not representable</td><td>Undefined</td><td>§6.5.7p4</td></tr>
    <tr><td><code>E1 &gt;&gt; E2</code> with signed <code>E1</code> negative</td><td>Implementation-defined</td><td>§6.5.7p5</td></tr>
    <tr><td><code>&amp;</code>, <code>|</code>, <code>^</code>, <code>~</code> on negative signed values</td><td>Result depends on the representation</td><td>§6.5p4</td></tr>
  </tbody>
</table>

<p>GCC documents its choices in its manual's section on <a href="https://gcc.gnu.org/onlinedocs/gcc/Integers-implementation.html">integer implementation-defined behaviour</a>. GCC supports only two's complement. Its bitwise operators act on the representation "including both the sign and value bits", and "signed '&gt;&gt;' acts on negative numbers by sign extension". It also states that, as an extension, GCC does not use the latitude C99 and later give it to treat certain signed <code>&lt;&lt;</code> cases as undefined — but that <code>-fsanitize=shift</code> (and <code>-fsanitize=undefined</code>) will diagnose them, and that they are diagnosed where constant expressions are required. Code that relies on that is GCC code, not C code. Another compiler, or a static analyser, is entitled to treat the same line as undefined.</p>

<p>Sign extension in practice, compiled with GCC:</p>

<pre><code class="language-c">int8_t s = -128;                       /* bit pattern 0x80 */
printf("%d\\n", s &gt;&gt; 4);                /* prints -8: promoted, then sign-extended */
printf("%d\\n", (uint8_t)s &gt;&gt; 4);       /* prints 8 */</code></pre>

<p>The first line is the kind of result that becomes a bug when a byte read from a bus ends up in a signed <code>char</code> and is then shifted to extract a field. SEI CERT's <a href="https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/recommendations/integers-int/int13-c">INT13-C</a> shows a similar case in a <code>snprintf</code> length calculation: an <code>int</code> holding <code>0x80000000</code> shifted right by 24 gives <code>0xFFFFFF80</code> where an arithmetic shift is used, and the formatted string no longer fits its buffer.</p>

<h2>Precedence: the table that causes half the bugs</h2>

<p>C's precedence is defined by its grammar. Footnote 85 of N1570 says the precedence of operators follows the order of the subclauses of §6.5, highest first. For the operators that appear in bit-manipulation code, that order is:</p>

<ol>
  <li>Unary <code>~</code>, <code>!</code>, casts (§6.5.3–6.5.4)</li>
  <li><code>*</code> <code>/</code> <code>%</code> (§6.5.5)</li>
  <li><code>+</code> <code>-</code> (§6.5.6)</li>
  <li><code>&lt;&lt;</code> <code>&gt;&gt;</code> (§6.5.7)</li>
  <li><code>&lt;</code> <code>&gt;</code> <code>&lt;=</code> <code>&gt;=</code> (§6.5.8)</li>
  <li><code>==</code> <code>!=</code> (§6.5.9)</li>
  <li><code>&amp;</code> (§6.5.10)</li>
  <li><code>^</code> (§6.5.11)</li>
  <li><code>|</code> (§6.5.12)</li>
  <li><code>&amp;&amp;</code>, then <code>||</code> (§6.5.13–6.5.14)</li>
  <li><code>?:</code>, then assignment including <code>&amp;=</code> <code>|=</code> <code>^=</code> <code>&lt;&lt;=</code> <code>&gt;&gt;=</code></li>
</ol>

<p>Two rows cause most of the trouble. <strong>Bitwise AND, XOR and OR bind more loosely than <code>==</code></strong>, so a test written without parentheses compares first. And <strong>shifts bind more loosely than <code>+</code></strong>, so <code>1 &lt;&lt; n + 1</code> is <code>1 &lt;&lt; (n + 1)</code>, and <code>x &lt;&lt; 4 + y</code> is probably not what was meant. The practical rule is to parenthesise every mixed expression.</p>

<h2>Worked example 1: a parity test that is always false</h2>

<pre><code class="language-c">int is_even_wrong(unsigned x) { return x &amp; 1 == 0; }
int is_even(unsigned x)       { return (x &amp; 1u) == 0; }</code></pre>

<p><code>1 == 0</code> is evaluated first and yields 0, so <code>is_even_wrong</code> computes <code>x &amp; 0</code> and returns 0 for every input. The run output:</p>

<pre><code>4: wrong=0 right=1
5: wrong=0 right=0</code></pre>

<p>GCC does catch this one with <code>-Wall</code>:</p>

<pre><code>warning: suggest parentheses around comparison in operand of '&amp;' [-Wparentheses]</code></pre>

<p>Conclusion: turn on <code>-Wall</code> and treat <code>-Wparentheses</code> as an error. The <a href="/posts/static-analysis-embedded-c/">static analysis guide for embedded C</a> covers which other warnings earn their place in a firmware build.</p>

<h2>Worked example 2 (failure case): 1 &lt;&lt; 31 and shifting by the width</h2>

<pre><code class="language-c">#include &lt;stdint.h&gt;
#include &lt;stdio.h&gt;

uint32_t bit_signed(unsigned n)      { return 1 &lt;&lt; n; }    /* int 1 */
uint32_t bit_unsigned(unsigned n)    { return 1u &lt;&lt; n; }   /* unsigned 1 */
uint32_t shl(uint32_t v, unsigned n) { return v &lt;&lt; n; }

int main(void)
{
    volatile unsigned n31 = 31, n32 = 32;   /* stop constant folding */
    printf("1  &lt;&lt; 31 = 0x%08X\\n", (unsigned)bit_signed(n31));
    printf("1u &lt;&lt; 31 = 0x%08X\\n", (unsigned)bit_unsigned(n31));
    printf("v  &lt;&lt; 32 = 0x%08X\\n", (unsigned)shl(1u, n32));
    printf("-16 &gt;&gt; 2 = %d\\n", -16 &gt;&gt; 2);
    return 0;
}</code></pre>

<p>Built with <code>-Wall -Wextra -O2</code>, GCC printed no warnings and this output:</p>

<pre><code>1  &lt;&lt; 31 = 0x80000000
1u &lt;&lt; 31 = 0x80000000
v  &lt;&lt; 32 = 0x00000001
-16 &gt;&gt; 2 = -4</code></pre>

<p>Every line looks plausible, and two of them are bugs. <code>1 &lt;&lt; 31</code> with a 32-bit <code>int</code> asks for 2<sup>31</sup>, which <code>int</code> cannot represent — undefined under §6.5.7p4. It printed the expected bit pattern only because GCC chooses not to exploit that case. <code>v &lt;&lt; 32</code> shifts a 32-bit value by its own width — undefined for unsigned types too under §6.5.7p3. It printed 1, not the 0 a reader might expect, and nothing in the standard says it must print either.</p>

<p>Rebuilt with <code>-fsanitize=shift</code>, the same program reports both at run time:</p>

<pre><code>shift.c:4:49: runtime error: left shift of 1 by 31 places cannot be represented in type 'int'
shift.c:6:49: runtime error: shift exponent 32 is too large for 32-bit type 'unsigned int'</code></pre>

<p>With constant operands the compiler can see the problem. <code>uint32_t b = 1u &lt;&lt; 32;</code> produced <code>warning: left shift count &gt;= width of type [-Wshift-count-overflow]</code> under plain <code>-Wall -Wextra</code>. <code>uint32_t a = 1 &lt;&lt; 31;</code> produced nothing until <code>-Wshift-overflow=2</code> was added, which reported <code>result of '1 &lt;&lt; 31' requires 33 bits to represent, but 'int' only has 32 bits</code>.</p>

<p>Conclusions: use unsigned literals (<code>1u</code>, <code>1ul</code>, <code>UINT32_C(1)</code>) in every shift; run unit tests and host-side test builds with <code>-fsanitize=undefined</code>; and range-check any shift count that is not a constant. SEI CERT rule <a href="https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/rules/integers-int/int34-c">INT34-C</a> requires exactly that check — that the count is non-negative and less than the precision of the promoted left operand — and notes that shifts should generally be done only on unsigned operands.</p>

<h2>Worked example 3 (failure case): ~ on a uint8_t after promotion</h2>

<p>A common integrity check stores a byte and its complement, and verifies that one is the inverse of the other:</p>

<pre><code class="language-c">/* Intended: true when x is the bitwise inverse of y. */
int is_inverse(uint8_t x, uint8_t y)
{
    return x == ~y;             /* ~y is an int: 0xFFFFFF3A for y = 0xC5 */
}

int is_inverse_fixed(uint8_t x, uint8_t y)
{
    uint8_t inv = (uint8_t)~y;  /* truncate back to 8 bits first */
    return x == inv;
}</code></pre>

<p>For <code>x = 0x3A</code>, <code>y = 0xC5</code> the run printed <code>broken: 0  fixed: 1</code>. The broken version can never return true: <code>x</code> is promoted to an <code>int</code> between 0 and 255, and <code>~y</code> is an <code>int</code> with all upper bits set. GCC warned under <code>-Wextra</code>:</p>

<pre><code>warning: comparison of promoted bitwise complement of an unsigned value with unsigned [-Wsign-compare]</code></pre>

<p>An inline cast, <code>x == (uint8_t)~y</code>, gives the right answer too, but GCC 12.2 still emitted the same warning for it. Assigning to a <code>uint8_t</code> first silenced the warning and reads more clearly.</p>

<h2>Bitwise XOR in C: what it is good for</h2>

<p><code>^</code> has two properties that the others lack: <code>x ^ x == 0</code> and <code>x ^ 0 == x</code>, and it is its own inverse, so <code>(x ^ k) ^ k == x</code>. Most uses follow from that.</p>

<h3>Toggling bits</h3>

<p><code>flags ^= 1u &lt;&lt; 3;</code> flips bit 3 and leaves the rest alone; doing it twice restores the original. Toggling an output pin this way on a memory-mapped register is a read-modify-write, with the interrupt hazards covered on the <a href="/posts/bit-masking-in-c/">bit masking page</a>.</p>

<h3>Parity</h3>

<p>XOR-folding a value onto itself collapses it to one bit that is 1 when the number of set bits is odd:</p>

<pre><code class="language-c">static unsigned parity8(uint8_t v)
{
    v ^= v &gt;&gt; 4;
    v ^= v &gt;&gt; 2;
    v ^= v &gt;&gt; 1;
    return v &amp; 1u;
}</code></pre>

<p>The run gave <code>parity8(0x07) = 1</code> (three bits set) and <code>parity8(0x03) = 0</code>. This is the parity bit a <a href="/posts/uart-explained/">UART</a> can append to each frame.</p>

<h3>Simple XOR checksums, and their blind spot</h3>

<p>XORing every byte of a frame together gives an 8-bit check value, sometimes called longitudinal parity:</p>

<pre><code class="language-c">static uint8_t xor8(const uint8_t *p, size_t len)
{
    uint8_t x = 0;
    while (len--)
        x ^= *p++;
    return x;
}</code></pre>

<p>Each bit of the result is the parity of one bit column across the frame. Flip the same bit in two different bytes and the two changes cancel. The test program flipped bit 2 of byte 1 and bit 2 of byte 4 of a six-byte frame; the XOR check value was <code>0x10</code> before and after. It also cannot detect bytes that swap places, because XOR is commutative. Where errors matter, use a CRC; the <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature</a> page compares them, and explains why none of them stops deliberate tampering.</p>

<h3>The XOR swap, and why not to use it</h3>

<p><code>*a ^= *b; *b ^= *a; *a ^= *b;</code> swaps two values without a temporary. Called with two distinct objects holding 7 and 42, it swapped them. Called with the same object for both arguments, the first statement computed <code>x ^ x</code> and the result was 0 — the original value was gone. A swap through a temporary variable has no such case.</p>

<h2>Counting and finding bits: popcount and the GCC builtins</h2>

<p>C11 has no standard operator for counting set bits or finding the lowest one. GCC provides them as <a href="https://gcc.gnu.org/onlinedocs/gcc/Bit-Operation-Builtins.html">bit operation builtins</a>:</p>

<table>
  <thead><tr><th>Builtin</th><th>Returns</th><th>Undefined when</th></tr></thead>
  <tbody>
    <tr><td><code>__builtin_popcount(unsigned int x)</code></td><td>Number of 1 bits</td><td>—</td></tr>
    <tr><td><code>__builtin_parity(unsigned int x)</code></td><td>Number of 1 bits modulo 2</td><td>—</td></tr>
    <tr><td><code>__builtin_ctz(unsigned int x)</code></td><td>Trailing 0 bits, from the least significant bit</td><td><code>x == 0</code></td></tr>
    <tr><td><code>__builtin_clz(unsigned int x)</code></td><td>Leading 0 bits, from the most significant bit</td><td><code>x == 0</code></td></tr>
    <tr><td><code>__builtin_ffs(int x)</code></td><td>One plus the index of the least significant 1 bit; 0 if <code>x</code> is 0</td><td>—</td></tr>
  </tbody>
</table>

<p>Each has <code>l</code> and <code>ll</code> variants for <code>unsigned long</code> and <code>unsigned long long</code>. The GCC manual also lists type-generic forms such as <code>__builtin_popcountg</code> and <code>__builtin_ctzg</code>, which take any unsigned integer type and do not perform integer promotions on the argument; check that your GCC version has them before using them.</p>

<p>For <code>0x00F00100</code> the test program printed popcount 5, parity 1, <code>ctz</code> 8, <code>clz</code> 8 and <code>ffs</code> 9. A portable popcount for compilers without the builtins:</p>

<pre><code class="language-c">static unsigned popcount32(uint32_t v)
{
    unsigned n = 0;
    while (v) {
        v &amp;= v - 1u;    /* clears the lowest set bit */
        n++;
    }
    return n;
}</code></pre>

<p><code>v - 1</code> turns the lowest set bit into 0 and every 0 below it into 1, so ANDing with <code>v</code> removes exactly that bit. The same identity gives the power-of-two test <code>(v &amp; (v - 1)) == 0</code> for non-zero <code>v</code>, which the <a href="/posts/ring-buffer-embedded-c/">ring buffer</a> uses to check its size at compile time.</p>

<p>The undefined-at-zero cases of <code>ctz</code> and <code>clz</code> deserve the same care as shift counts: guard with <code>x != 0</code> before calling them on anything derived from input.</p>

<h2>Bitwise vs logical operators</h2>

<p><code>&amp;</code> and <code>&amp;&amp;</code> look alike and behave differently. <code>&amp;&amp;</code> yields the <code>int</code> 1 if both operands compare unequal to 0 and 0 otherwise, evaluates left to right, and does not evaluate the second operand when the first is 0 (§6.5.13). <code>||</code> is the same for OR (§6.5.14). The bitwise operators always evaluate both sides and work bit by bit, so <code>2 &amp; 1</code> is 0 while <code>2 &amp;&amp; 1</code> is 1. <code>if (n != 0 &amp; total / n &gt; 4)</code> still divides when <code>n</code> is 0, because <code>&amp;</code> evaluates both sides; <code>&amp;&amp;</code> would have skipped the division. GCC's <code>-Wparentheses</code> flags this line too, as a comparison used as an operand of <code>&amp;</code>.</p>

<p>The compound forms <code>&amp;=</code>, <code>|=</code>, <code>^=</code>, <code>&lt;&lt;=</code> and <code>&gt;&gt;=</code> are defined as <code>E1 = E1 op (E2)</code> with <code>E1</code> evaluated once (§6.5.16.2p3). Note the parentheses around <code>E2</code>: <code>x &amp;= a | b</code> means <code>x = x &amp; (a | b)</code>. On an ordinary or <code>volatile</code> object this is still a separate read and write; only on an <code>_Atomic</code> object is it a single atomic read-modify-write.</p>

<h2>The security angle</h2>

<p>Bitwise bugs turn into security bugs when the result becomes a length, an index or a permission decision. CERT's risk assessment for INT13-C says performing bitwise operations on signed numbers "can lead to buffer overflows and the execution of arbitrary code by an attacker in some cases". The patterns to look for in code review:</p>

<ul>
  <li><strong>Shift counts from the outside.</strong> A count taken from a packet header, a descriptor or a config blob must be checked against the operand's width before the shift (INT34-C). Once the shift has executed with a bad count the behaviour is undefined, so no check after it can be relied on.</li>
  <li><strong>Sign extension in field extraction.</strong> A byte read into <code>char</code> or <code>int8_t</code>, then shifted or masked into a length, can become a large value after sign extension and conversion to <code>size_t</code>. Read bus and wire data into <code>uint8_t</code> and keep it unsigned.</li>
  <li><strong>Precedence in checks.</strong> <code>if (flags &amp; MASK == VALUE)</code> compiles, and tests the wrong thing. On an access-control path that is a bypass.</li>
  <li><strong>XOR used as protection.</strong> Anyone who can change the data can recompute an XOR checksum over it. Integrity against an attacker needs a signature; see <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot</a>.</li>
</ul>

<p>Tooling finds most of these cheaply. The INT13-C page lists fourteen analysers with checkers for it, among them Polyspace Bug Finder, PC-lint Plus, Klocwork and SonarQube; the <a href="/posts/static-analysis-embedded-c/">static analysis page</a> covers wiring GCC's warnings, <code>-fanalyzer</code> and Cppcheck into CI so that these never reach a release build.</p>

<h2>Practical rules</h2>

<ul>
  <li>Do all bitwise work on unsigned types of known width: <code>uint8_t</code>, <code>uint32_t</code>, <code>uint64_t</code>.</li>
  <li>Give every shifted literal a suffix: <code>1u</code>, <code>1ul</code>, <code>1ull</code>, or <code>UINT32_C(1)</code>. The left operand decides the width.</li>
  <li>Cast or store back to the narrow type after <code>~</code> or <code>&lt;&lt;</code> on anything narrower than <code>int</code>.</li>
  <li>Parenthesise any expression that mixes bitwise operators with comparison, arithmetic or each other.</li>
  <li>Check non-constant shift counts: <code>n &lt; 32</code> for a 32-bit operand. Guard <code>__builtin_ctz</code> and <code>__builtin_clz</code> against zero.</li>
  <li>Do not right-shift negative signed values in portable code; if you need division, divide.</li>
  <li>Build tests with <code>-Wall -Wextra -fsanitize=undefined</code>; add <code>-Wshift-overflow=2</code>.</li>
  <li>Use XOR for toggling and parity, not for swapping or protecting data.</li>
</ul>
`;
