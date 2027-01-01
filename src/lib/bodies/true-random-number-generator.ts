// v3.C — true random number generator. Primary keyword: "true random number generator".
// Secondaries: "trng", "trng vs prng", "hardware random number generator".
// Sources fetched 2027-01-01: NIST SP 800-90B (Jan 2018) §2.2, §3.1.5.1.1, §4.3, §4.4;
// NIST SP 800-90A Rev. 1 (June 2015) §8.7.1, §8.8, Tables 2–3, Appendix E; NIST SP 800-90C
// (Sept 2025) §1 Table 1, §4, §5; ST RM0090 Rev 23 ch. 24 (RNG), memory map, RCC_AHB2ENR;
// Mbed TLS 3.6 ctr_drbg.h / entropy.h / mbedtls_config.h; ESP-IDF v6.1.1 "Random Number
// Generation" (ESP32); RP2040 datasheet §2.17.5 and ROSC RANDOMBIT; Intel DRNG Software
// Implementation Guide Rev 2.2 §3.2; Saarinen, "On Entropy and Bit Patterns of Ring Oscillator
// Jitter" (arXiv 2102.02196v4); Heninger et al., "Mining Your Ps and Qs" (USENIX Security 2012,
// extended rev. 2); ISO/IEC 9899:201x draft N1570 §7.22.2; RFC 6979 §1; Regulation (EU)
// 2024/2847 Annex I Part I.
// C examples compiled with gcc 12.2 -Wall -Wextra -std=c11 (no warnings) and run on the host
// against Mbed TLS 3.6 built with a minimal MCU-style config, with the RNG registers faked.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "true-random-number-generator",
  title: "True Random Number Generator (TRNG) vs PRNG in Firmware",
  excerpt:
    "How a TRNG works: noise source, conditioning, SP 800-90B health tests, seeding a DRBG from an STM32 RNG in C, and why devices shipped identical keys.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Can I use the TRNG output directly as a key?",
      a: "You can, if the part's entropy source is validated to deliver full-entropy output, but the usual design is to use the TRNG to seed a DRBG from NIST SP 800-90A and draw keys from the DRBG. Intel's DRNG is built that way, and Mbed TLS expects it: mbedtls_ctr_drbg_seed() takes an entropy callback and everything else comes from CTR_DRBG. The DRBG gives you throughput, backtracking resistance and a well-analysed output function; the TRNG gives it an unpredictable seed.",
    },
    {
      q: "Is a TRNG that passes statistical test suites secure?",
      a: "Not necessarily. Statistical suites test whether output looks random, not how much entropy went in; a deterministic generator can look random to them. SP 800-90B instead requires an entropy estimate for the noise source and continuous health tests on the raw samples before conditioning, because a cryptographic conditioner hides statistical defects while leaving the output guessable.",
    },
    {
      q: "What is the difference between a TRNG and a CSPRNG?",
      a: "A TRNG measures a physical process, so its output is unpredictable even to someone who knows the design, but it is slow and can fail. A CSPRNG (a DRBG in NIST terms) is a deterministic algorithm: given the same seed it produces the same output, and it is only as unpredictable as its seed. Secure systems combine them: the TRNG seeds and reseeds the DRBG.",
    },
    {
      q: "What should firmware do when the RNG reports an error?",
      a: "Fail closed. Discard the data, follow the vendor's recovery procedure (on an STM32F4 seed error: clear SEIS, then clear and set RNGEN), and return an error to the caller so no key, nonce or token is produced from it. SP 800-90B requires an entropy source with a persistent failure to stop producing output; firmware that catches the error and carries on with whatever was in the data register defeats that.",
    },
    {
      q: "Is the ESP32's esp_random() a true random number generator?",
      a: "Only under conditions. ESP-IDF's documentation says the hardware RNG produces true random numbers when the RF subsystem (Wi-Fi or Bluetooth) is enabled, when the SAR ADC entropy source has been enabled with bootloader_random_enable(), or while the second-stage bootloader runs. Otherwise its output should be considered pseudo-random only, which matters for keys generated early in boot.",
    },
    {
      q: "Does the EU Cyber Resilience Act say anything about random number generators?",
      a: "Not by name. Annex I requires products to protect the confidentiality of data, such as by encryption with state-of-the-art mechanisms, and to protect integrity against unauthorised modification. Keys, nonces and session secrets drawn from a predictable generator undermine both, so the RNG design is part of showing those requirements are met.",
    },
  ],
};

export const body = `
<p><strong>A true random number generator (TRNG) produces random bits by measuring a physical process — thermal noise, or the timing jitter of free-running oscillators — rather than computing them with an algorithm.</strong> Its output cannot be reproduced from a seed, which is what makes it suitable for keys. On a microcontroller the TRNG is usually a peripheral that returns a 32-bit word per read, and in a sound design it is not used alone: its output seeds a deterministic random bit generator (DRBG), such as CTR_DRBG from NIST SP 800-90A, and the DRBG supplies the keys, nonces and IVs. A pseudo-random number generator (PRNG) such as C's <code>rand()</code> is fully determined by its seed and must never be used for security.</p>

<p>This page covers how the three kinds of generator differ, what is inside a TRNG according to NIST SP 800-90B, how an MCU's RNG peripheral reports failure, a worked C example that reads an STM32 RNG with its error flags checked and seeds Mbed TLS's CTR_DRBG, and the failures that have produced identical keys on thousands of shipped devices.</p>

<h2>TRNG vs PRNG vs CSPRNG (DRBG)</h2>

<p>Three different things get called a "random number generator", and mixing them up is the root cause of most RNG bugs in firmware.</p>

<table>
  <thead>
    <tr><th></th><th>Non-cryptographic PRNG</th><th>CSPRNG / DRBG</th><th>TRNG (entropy source)</th></tr>
  </thead>
  <tbody>
    <tr><td>Examples</td><td><code>rand()</code>, LFSR, linear congruential</td><td>CTR_DRBG, HMAC_DRBG, Hash_DRBG (SP 800-90A)</td><td>MCU RNG peripheral, Intel RDSEED, RO jitter sampler</td></tr>
    <tr><td>Output determined by</td><td>Seed</td><td>Seed (plus reseeds)</td><td>Physical noise</td></tr>
    <tr><td>Predictable from past output?</td><td>Yes; an LFSR's state follows from a small amount of output</td><td>No, without the internal state</td><td>No, if the noise source is healthy</td></tr>
    <tr><td>Throughput</td><td>High</td><td>High</td><td>Limited by the noise source; can stall or fail</td></tr>
    <tr><td>Role</td><td>Simulation, jitter for back-off</td><td>Keys, nonces, IVs, tokens</td><td>Seed the DRBG</td></tr>
  </tbody>
</table>

<p>The C standard is explicit about the first column. <a href="https://www.open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf">N1570</a> §7.22.2 says <code>rand()</code> computes pseudo-random integers from 0 to <code>RAND_MAX</code>, which need only be at least 32767; that calling <code>srand()</code> with the same seed repeats the sequence; and, in footnote 295, that there are no guarantees as to the quality of the sequence and some implementations have "distressingly non-random low-order bits". Saarinen's <a href="https://arxiv.org/pdf/2102.02196">paper on ring-oscillator entropy</a> makes the same point about LFSRs: their internal state can be derived from a small amount of output with linear algebra, after which past and future output can be reproduced.</p>

<p>The middle column is deterministic too, but designed so that output reveals nothing useful about the state. SP 800-90A Rev. 1 §8.8 defines the two properties that matter. <strong>Backtracking resistance:</strong> compromising the current internal state tells an attacker nothing about earlier outputs; every DRBG in the standard is designed to provide it. <strong>Prediction resistance:</strong> compromising the state tells an attacker nothing about later outputs, which can only be achieved by reseeding with fresh entropy, at least equal to the security strength, between requests. That second property is why the TRNG stays in the system after the first seed.</p>

<h2>What is inside a TRNG: the SP 800-90B model</h2>

<p><a href="https://csrc.nist.gov/pubs/sp/800/90/b/final">NIST SP 800-90B</a> (January 2018) describes an entropy source as three parts:</p>

<ul>
  <li><strong>Noise source.</strong> The non-deterministic process, plus the digitisation that turns it into fixed-width samples ("raw data"). The standard calls it the root of security for the whole RBG and is blunt about failure: if the noise source stops producing randomness, no other component can compensate.</li>
  <li><strong>Optional conditioning component.</strong> A deterministic function that reduces bias or increases the entropy per output bit. §3.1.5.1.1 lists the vetted choices: HMAC, CMAC with AES and CBC-MAC with AES (keyed), or an approved hash function, Hash_df or Block_Cipher_df (unkeyed).</li>
  <li><strong>Health tests.</strong> Start-up, continuous and on-demand tests that catch a failing noise source quickly. They run on the raw samples <em>before</em> conditioning (§4.3, requirement 6).</li>
</ul>

<p>Entropy is measured as <strong>min-entropy</strong>: how well an attacker does by always guessing the most likely output. It is deliberately conservative. A source that emits 8-bit samples might be credited with only 2 bits of min-entropy per sample, and the conditioner then compresses several samples into one full-entropy output.</p>

<h3>Common noise sources</h3>

<p><strong>Ring-oscillator jitter.</strong> An odd number of inverters in a loop oscillates freely; the period wanders from cycle to cycle, largely because of Johnson–Nyquist thermal noise. Saarinen describes the typical design as an unsynchronised ring oscillator sampled by a flip-flop clocked from an independent reference such as a crystal, with the accumulated jitter making each sample increasingly unpredictable. ST's <a href="https://www.st.com/resource/en/reference_manual/rm0090-stm32f405415-stm32f407417-stm32f427437-and-stm32f429439-advanced-armbased-32bit-mcus-stmicroelectronics.pdf">RM0090</a> says the STM32F4 RNG's analog circuit is "made of several ring oscillators whose outputs are XORed". The <a href="/posts/ring-oscillator/">ring oscillator page</a> covers how the loop works, why its frequency drifts and how to build one in an FPGA. Sampling an asynchronous oscillator with a flip-flop deliberately violates its setup and hold times, which is the metastability case explained on the <a href="/posts/latch-vs-flip-flop/">latch vs flip-flop</a> page.</p>

<p><strong>Transistor (thermal) noise in a dedicated circuit.</strong> Intel's <a href="https://cdrdv2-public.intel.com/864722/drng-software-implementation-guide.pdf">DRNG Software Implementation Guide</a> (Rev 2.2) describes its noise source as running asynchronously on a self-timed circuit that uses transistor noise within the silicon.</p>

<p><strong>Non-physical sources.</strong> SP 800-90B also recognises sources built from system data — RAM contents, API outputs, system time, user input. On a headless embedded device these are exactly the inputs that look the same on every boot.</p>

<p>Saarinen adds a warning that matters when you evaluate a part: a cryptographic post-processor such as SHA-2 completely masks statistical defects while still allowing guessing attacks. A TRNG whose output passes every statistical suite can still be weak; what counts is the entropy going into the conditioner.</p>

<h2>The SP 800-90B health tests</h2>

<p>SP 800-90B §4.4 approves two continuous tests. If both are present no other continuous test is required, though the developer is told to add tests tailored to the noise source. The standard uses a false-positive probability of α = 2<sup>−20</sup> in its examples and recommends a value between 2<sup>−20</sup> and 2<sup>−40</sup>. Start-up testing must run the continuous tests over at least 1024 consecutive samples, and when a persistent failure is detected the entropy source shall not produce any outputs.</p>

<h3>Repetition Count Test (RCT)</h3>

<p>The RCT catches a noise source stuck on one value. With assessed min-entropy H bits per sample, the cutoff is C = 1 + ⌈−log<sub>2</sub>(α) / H⌉; the test fails if one value repeats C or more times in a row. The standard's example: α = 2<sup>−20</sup>, H = 2.0 gives C = 1 + 20/2 = 11. For a binary noise source credited with one bit per sample, the same formula gives C = 1 + 20 = 21 (derived).</p>

<p>The standard is honest that this test is weak. Its own example: a source assessed at 8 bits per sample, with a cutoff of six, that degrades to 4 bits per sample would take about a million samples before the RCT noticed.</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;

/* SP 800-90B 4.4.1 Repetition Count Test.
 * cutoff C = 1 + ceil(-log2(alpha) / H); alpha = 2^-20, H = 1 bit/sample -&gt; C = 21. */
#define RCT_CUTOFF 21u

typedef struct {
    uint8_t  last;
    uint32_t run;
} rct_state_t;

void rct_init(rct_state_t *s, uint8_t first_sample)
{
    s-&gt;last = first_sample;
    s-&gt;run = 1;
}

/* Feed every raw sample, before conditioning. Returns 1 on failure. */
int rct_update(rct_state_t *s, uint8_t sample)
{
    if (sample == s-&gt;last) {
        if (++s-&gt;run &gt;= RCT_CUTOFF)
            return 1;
    } else {
        s-&gt;last = sample;
        s-&gt;run = 1;
    }
    return 0;
}</code></pre>

<p>That compiles cleanly with <code>gcc -Wall -Wextra -std=c11</code>; a host test confirms 20 identical samples pass, the 21st fails, and an alternating 0101… stream passes. The last result is the point: the RCT cannot see a source that has locked into a periodic pattern. SP 800-90B §4.3 requires developers to document failure modes such as "periodic outputs like 101…01" and add their own tests for them — which is exactly what ST's seed-error check below does.</p>

<h3>Adaptive Proportion Test (APT)</h3>

<p>The APT catches a large loss of entropy: it takes one sample and counts how often that value recurs in the next W − 1 samples. W is 1024 for binary sources and 512 otherwise. Table 2 of the standard gives example cutoffs at α = 2<sup>−20</sup>: for binary data, 589 at H = 1 and 941 at H = 0.2; for non-binary data, 13 at H = 8, 62 at H = 4 and 410 at H = 0.5.</p>

<h2>DRBGs and RBG constructions: SP 800-90A and 800-90C</h2>

<p><a href="https://csrc.nist.gov/pubs/sp/800/90/a/r1/final">SP 800-90A Rev. 1</a> (June 2015) specifies three DRBG mechanisms: <strong>Hash_DRBG</strong> (§10.1.1), <strong>HMAC_DRBG</strong> (§10.1.2) and <strong>CTR_DRBG</strong> (§10.2.1, block cipher in counter mode). Appendix E records that Dual_EC_DRBG was removed in this revision. For Hash_DRBG and HMAC_DRBG, Table 2 allows at most 2<sup>48</sup> generate requests between reseeds and 2<sup>19</sup> bits per request; CTR_DRBG with AES also allows 2<sup>48</sup> requests. These are ceilings — implementations reseed far more often. HMAC_DRBG is built entirely from HMAC, covered on the <a href="/posts/hmac/">HMAC page</a>; CTR_DRBG is the one to pick when the MCU has an AES accelerator.</p>

<p>§8.7.1 recommends a <strong>personalization string</strong> at instantiation — something "as unique as possible", with device serial numbers, per-device values and network addresses among its examples. It is not a secret and the DRBG does not rely on it for entropy, but it guarantees two devices never instantiate from identical inputs even if their entropy sources fail the same way.</p>

<p><a href="https://csrc.nist.gov/pubs/sp/800/90/c/final">SP 800-90C</a> (September 2025) is the glue that combines 90B entropy sources with 90A DRBGs. It defines four classes of construction:</p>

<table>
  <thead>
    <tr><th>Construction</th><th>Entropy source inside</th><th>Reseeding</th><th>Prediction resistance</th><th>Full-entropy output</th></tr>
  </thead>
  <tbody>
    <tr><td>RBG1</td><td>No — seeded once from an external RBG</td><td>No</td><td>No</td><td>No</td></tr>
    <tr><td>RBG2(P) / RBG2(NP)</td><td>Yes — physical / non-physical</td><td>Source available; capability optional</td><td>Optional</td><td>No</td></tr>
    <tr><td>RBG3(XOR) / RBG3(RS)</td><td>Yes — physical</td><td>Yes</td><td>Yes</td><td>Yes</td></tr>
    <tr><td>RBGC (tree of DRBGs on one platform)</td><td>Root: yes; non-root: no, seeded by its parent</td><td>Yes</td><td>Root: optional; non-root: no</td><td>No</td></tr>
  </tbody>
</table>

<p>An MCU with an on-chip TRNG feeding a software DRBG is structurally an RBG2(P). A device with no entropy source at all can still be an RBG1, but only if it is seeded once, over a physically secure channel, from a proper RBG during manufacturing — and it can never reseed or recover from compromise.</p>

<p>Intel's DRNG is a useful reference stack. Its guide describes a noise source feeding an AES-CBC-MAC conditioner that reduces 512 bits of raw noise to one 128-bit conditioned sample; that feeds a hardware CTR_DRBG behind <code>RDRAND</code> and, separately, an enhanced non-deterministic generator behind <code>RDSEED</code>, which Intel describes as an RBG3(XOR) construction in SP 800-90C terms.</p>

<h2>MCU TRNG peripherals: the STM32F4 RNG</h2>

<p>RM0090 (Rev 23) chapter 24 describes a representative peripheral. Several ring oscillators are XORed to form analog seeds, which feed a linear feedback shift register clocked by a dedicated <code>RNG_CLK</code>; the LFSR contents move to the data register after enough seeds have been shifted in. A new 32-bit value is available 40 <code>RNG_CLK</code> periods after the previous one. In parallel, a fault detector monitors the seed and the clock.</p>

<table>
  <thead>
    <tr><th>Register (base 0x5006 0800)</th><th>Bit</th><th>Meaning</th></tr>
  </thead>
  <tbody>
    <tr><td>RNG_CR (0x00)</td><td>2 RNGEN</td><td>Enable the analog part, LFSR and error detector</td></tr>
    <tr><td>RNG_CR</td><td>3 IE</td><td>Interrupt on DRDY, SEIS or CEIS</td></tr>
    <tr><td>RNG_SR (0x04)</td><td>0 DRDY</td><td>RNG_DR holds valid data; returns to 0 after a read</td></tr>
    <tr><td>RNG_SR</td><td>1 CECS</td><td>Clock error now: f<sub>RNG_CLK</sub> &lt; f<sub>HCLK</sub>/16</td></tr>
    <tr><td>RNG_SR</td><td>2 SECS</td><td>Seed error now: more than 64 consecutive identical bits, or more than 32 consecutive 0/1 alternations</td></tr>
    <tr><td>RNG_SR</td><td>5 CEIS / 6 SEIS</td><td>Latched clock / seed error; cleared by writing 0</td></tr>
    <tr><td>RNG_DR (0x08)</td><td>31:0</td><td>Random data; check DRDY first</td></tr>
  </tbody>
</table>

<p>The error rules in §24.3.2 are short and firm. On a <strong>seed error</strong>, generation is interrupted while SECS is 1, and any number in RNG_DR "must not be used because it may not have enough entropy"; recovery is to clear SEIS, then clear and set RNGEN. On a <strong>clock error</strong>, fix the RCC configuration and clear CEIS; previously generated numbers remain usable. §24.3.1 adds a continuous test inherited from FIPS 140-2: discard the first number after setting RNGEN, then compare every number with the previous one and fail if two are equal. The RNG's clock is enabled by bit 6 of RCC_AHB2ENR.</p>

<p>The seed-error condition is the developer-defined test SP 800-90B asks for: it catches both the stuck case and the alternating case that the RCT misses. RM0090 does not state the false-positive rate or entropy estimate behind its thresholds, so don't read them as an SP 800-90B assessment. Its claim that the RNG "passed the FIPS PUB 140-2 tests with a success ratio of 99%" refers to statistical tests on the output.</p>

<h3>Other parts: read the caveats</h3>

<ul>
  <li><strong>ESP32.</strong> <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/system/random.html">ESP-IDF's documentation</a> (v6.1.1) says <code>esp_random()</code> produces true random numbers only while the RF subsystem (Wi-Fi or Bluetooth) is enabled, the SAR ADC source is enabled via <code>bootloader_random_enable()</code>, or the second-stage bootloader is running. Otherwise output "should be considered as pseudo-random only", and after startup normally only pseudo-random numbers are available until Wi-Fi or Bluetooth are initialised.</li>
  <li><strong>RP2040.</strong> The <a href="https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf">datasheet</a> (§2.17.5) offers a ROSC <code>RANDOMBIT</code> register but says it "does not meet the requirements of randomness for security systems", and that it is not random at all if the cores are clocked from the ROSC, because the read timing correlates with the oscillator's phase.</li>
</ul>

<h2>Worked example: STM32 RNG → Mbed TLS CTR_DRBG</h2>

<p>The goal: a function that every crypto operation can draw from, which refuses to produce anything if the hardware reports a fault. Mbed TLS's <a href="https://github.com/Mbed-TLS/mbedtls/blob/mbedtls-3.6/include/mbedtls/ctr_drbg.h">ctr_drbg.h</a> (3.6 LTS) documents the pattern: initialise an entropy context, register sources, then call <code>mbedtls_ctr_drbg_seed()</code> with <code>mbedtls_entropy_func</code>. Its CTR_DRBG uses AES-256 by default with a derivation function, reseeds every 10,000 requests by default (<code>MBEDTLS_CTR_DRBG_RESEED_INTERVAL</code>), and returns <code>MBEDTLS_ERR_CTR_DRBG_ENTROPY_SOURCE_FAILED</code> when seeding fails. Per <a href="https://github.com/Mbed-TLS/mbedtls/blob/mbedtls-3.6/include/mbedtls/entropy.h">entropy.h</a>, a source callback returns 0 or <code>MBEDTLS_ERR_ENTROPY_SOURCE_FAILED</code>, and at least one source must be registered as strong.</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;
#include &lt;stddef.h&gt;
#include &lt;string.h&gt;
#include "mbedtls/entropy.h"
#include "mbedtls/ctr_drbg.h"

/* STM32F4 RNG, RM0090 Rev 23 section 24.4. Base address from the memory map. */
typedef struct {
    volatile uint32_t CR;   /* 0x00 */
    volatile uint32_t SR;   /* 0x04 */
    volatile uint32_t DR;   /* 0x08 */
} rng_regs_t;

#ifndef RNG
#define RNG ((rng_regs_t *)0x50060800u)
#endif

#define RNG_CR_RNGEN  (1u &lt;&lt; 2)
#define RNG_SR_DRDY   (1u &lt;&lt; 0)
#define RNG_SR_CECS   (1u &lt;&lt; 1)
#define RNG_SR_SECS   (1u &lt;&lt; 2)
#define RNG_SR_CEIS   (1u &lt;&lt; 5)
#define RNG_SR_SEIS   (1u &lt;&lt; 6)
#define RNG_SR_ERRORS (RNG_SR_CECS | RNG_SR_SECS | RNG_SR_CEIS | RNG_SR_SEIS)

#define RNG_POLL_LIMIT 100000u

static uint32_t rng_prev;
static int rng_have_prev;

/* Seed error recovery, RM0090 24.3.2: clear SEIS, then clear and set RNGEN.
 * SEIS/CEIS are rc_w0: writing 0 clears, writing 1 leaves them alone. */
static void rng_restart(void)
{
    RNG-&gt;SR = RNG_SR_CEIS;              /* clear SEIS only */
    RNG-&gt;CR &amp;= ~RNG_CR_RNGEN;
    RNG-&gt;CR |= RNG_CR_RNGEN;
    rng_have_prev = 0;                  /* first word after RNGEN is discarded */
}

/* Returns 0 and one checked 32-bit word, or -1. Never returns unchecked data. */
static int rng_read_word(uint32_t *out)
{
    for (;;) {
        uint32_t sr = 0;
        uint32_t n;

        for (n = 0; n &lt; RNG_POLL_LIMIT; n++) {
            sr = RNG-&gt;SR;
            if (sr &amp; (RNG_SR_DRDY | RNG_SR_ERRORS))
                break;
        }
        if (sr &amp; (RNG_SR_SECS | RNG_SR_SEIS)) {
            rng_restart();              /* DR contents must not be used */
            return -1;
        }
        if (sr &amp; (RNG_SR_CECS | RNG_SR_CEIS)) {
            RNG-&gt;SR = RNG_SR_SEIS;      /* clear CEIS; fix RCC clock config */
            return -1;
        }
        if (!(sr &amp; RNG_SR_DRDY))
            return -1;                  /* timeout: RNG not clocked or enabled */

        uint32_t v = RNG-&gt;DR;
        if (!rng_have_prev) {           /* keep first word for comparison only */
            rng_prev = v;
            rng_have_prev = 1;
            continue;
        }
        if (v == rng_prev)              /* continuous test: fail, don't retry */
            return -1;
        rng_prev = v;
        *out = v;
        return 0;
    }
}

/* mbedtls_entropy_f_source_ptr */
static int stm32_rng_poll(void *data, unsigned char *output,
                          size_t len, size_t *olen)
{
    size_t done = 0;
    (void)data;

    while (done &lt; len) {
        uint32_t w;
        size_t n = (len - done &lt; sizeof w) ? len - done : sizeof w;

        if (rng_read_word(&amp;w) != 0) {
            memset(output, 0, done);
            *olen = 0;
            return MBEDTLS_ERR_ENTROPY_SOURCE_FAILED;
        }
        memcpy(output + done, &amp;w, n);
        done += n;
    }
    *olen = done;
    return 0;
}

/* Call after enabling the RNG clock: RCC_AHB2ENR bit 6, plus its RCC clock source. */
int trng_drbg_init(mbedtls_entropy_context *ent, mbedtls_ctr_drbg_context *drbg,
                   const unsigned char *device_id, size_t id_len)
{
    int ret;

    RNG-&gt;CR |= RNG_CR_RNGEN;
    mbedtls_entropy_init(ent);
    mbedtls_ctr_drbg_init(drbg);

    ret = mbedtls_entropy_add_source(ent, stm32_rng_poll, NULL, 32,
                                     MBEDTLS_ENTROPY_SOURCE_STRONG);
    if (ret == 0)
        ret = mbedtls_ctr_drbg_seed(drbg, mbedtls_entropy_func, ent,
                                    device_id, id_len);   /* personalization */
    if (ret != 0) {
        mbedtls_ctr_drbg_free(drbg);
        mbedtls_entropy_free(ent);
    }
    return ret;   /* non-zero: no keys, no nonces, report the fault */
}</code></pre>

<p>Design decisions worth copying:</p>

<ul>
  <li><strong>Check status before touching data.</strong> The poll loop exits on DRDY <em>or</em> any error bit, and the error branches return before RNG_DR is read.</li>
  <li><strong>Clear the latched flags correctly.</strong> SEIS and CEIS are <code>rc_w0</code>: writing 0 clears, writing 1 has no effect. Writing <code>RNG_SR_CEIS</code> clears only SEIS and writes the reserved bits with their reset value of 0.</li>
  <li><strong>Fail closed.</strong> Any fault — seed error, clock error, timeout, repeated word — propagates as <code>MBEDTLS_ERR_ENTROPY_SOURCE_FAILED</code>, the partially filled buffer is wiped, and <code>trng_drbg_init()</code> returns non-zero. The caller must not generate keys until it succeeds.</li>
  <li><strong>Personalise with the device ID.</strong> Passing the MCU's unique ID as the personalization string follows SP 800-90A §8.7.1.</li>
</ul>

<p>How it was checked: the file compiles with no warnings under <code>gcc -Wall -Wextra -std=c11</code> against Mbed TLS 3.6 headers. For a host run, a harness redefined <code>RNG</code> to point at a fake register block whose DR changes on every access, and linked against Mbed TLS 3.6 built with a minimal config (AES, CTR_DRBG, entropy, SHA-256/512, <code>MBEDTLS_NO_PLATFORM_ENTROPY</code>), so the fake RNG was the only entropy source. With healthy fake data, seeding and a 32-byte <code>mbedtls_ctr_drbg_random()</code> call returned 0. With DR stuck on one value, with SEIS/SECS set and with CEIS/CECS set, <code>trng_drbg_init()</code> returned −0x0034, <code>MBEDTLS_ERR_CTR_DRBG_ENTROPY_SOURCE_FAILED</code>. That tests the control flow, not the silicon; the real check is on a board, with the RNG clock deliberately misconfigured.</p>

<h2>Failure cases</h2>

<h3>Seeding <code>rand()</code> from the clock</h3>

<pre><code class="language-c">srand((unsigned)time(NULL));          /* or a tick counter at boot */
for (int i = 0; i &lt; 16; i++)
    key[i] = (uint8_t)rand();         /* never do this */</code></pre>

<p>Everything is wrong here. <code>srand()</code> takes an <code>unsigned int</code>, so the key can never have more possible values than the seed does, and N1570 guarantees the same seed gives the same sequence. A time-of-day seed is guessable to within a window an attacker can search, and on a device without a working clock the value at boot is fixed — one of the conditions Heninger et al. simulated below. Footnote 295 warns that some implementations have non-random low-order bits, which are exactly the bits this cast keeps.</p>

<h3>Ignoring the RNG's error flags</h3>

<p>The common version is a driver that waits for DRDY and reads DR, with no look at SECS or CECS. RM0090 says that with a clock error the RNG can no longer generate random numbers, so such a driver either hangs or, with a timeout, returns whatever is in DR. After a seed error, RM0090 says the value in DR must not be used. The same bug appears one level up when a driver does report the error but its caller ignores the return code, or falls back to a software PRNG.</p>

<h3>Identical keys across devices at first boot</h3>

<p>Heninger, Durumeric, Wustrow and Halderman's <a href="https://factorable.net/weakkeys12.extended.pdf">"Mining Your Ps and Qs"</a> (USENIX Security 2012) scanned the IPv4 address space and found 0.75% of TLS certificates sharing keys because of insufficient entropy at generation. They could compute RSA private keys for 0.50% of TLS hosts and 0.03% of SSH hosts, whose moduli shared prime factors, and DSA private keys for 1.03% of SSH hosts because of insufficient signature randomness. Nearly all vulnerable hosts were headless or embedded devices — routers, server management cards, firewalls — from 54 manufacturers, which typically generate keys automatically on first boot.</p>

<p>The paper traced one cause to a <strong>boot-time entropy hole</strong> in the Linux RNG. In an instrumented kernel with entropy pools zeroed, a fixed clock and a single thread to mimic a headless device, <code>/dev/urandom</code> was "entirely predictable and repeatable": over 1,000 boots, the 32 bytes read where sshd would start took only 27 distinct values, the most common appearing 23.7% of the time.</p>

<p>The firmware lesson: a device must not generate long-term keys until its RNG has real entropy. On an MCU that means a checked hardware TRNG, not a pool fed by timers. On embedded Linux it means deferring key generation until the kernel RNG is initialised. On an ESP32 it means generating keys while one of ESP-IDF's documented entropy conditions holds. Provisioning keys in the factory from a proper RBG — the RBG1 pattern — avoids the problem entirely.</p>

<h2>Where a weak RNG becomes a security failure</h2>

<p>The sharpest case is <strong>ECDSA</strong>. <a href="https://www.rfc-editor.org/rfc/rfc6979">RFC 6979</a> §1 notes that DSA and ECDSA need a fresh random value k for each signature, chosen uniformly by a cryptographically secure process, and that even slight biases can be turned into attacks. Reusing k across two signatures reveals the private key; the algebra, and the deterministic-nonce alternatives (RFC 6979, Ed25519), are on the <a href="/posts/elliptic-curve-cryptography-embedded/">ECC for embedded page</a>. The DSA keys recovered in the Heninger study are this failure at Internet scale.</p>

<p>For products sold in the EU, <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a> (the Cyber Resilience Act), Annex I, Part I, point (2)(e) requires protecting the confidentiality of stored, transmitted or processed data, such as by encrypting it with state-of-the-art mechanisms. Encryption keyed from <code>rand()</code> or from a TRNG whose faults are ignored is hard to defend under that wording. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA guide for embedded engineers</a> covers the other essential requirements, from secure defaults to update delivery.</p>

<h2>Checklist for firmware</h2>

<ul>
  <li>Use the hardware TRNG only to seed and reseed a DRBG from SP 800-90A; draw every key, nonce, IV and token from the DRBG.</li>
  <li>Check every status bit the reference manual defines, before reading data, and fail closed on any error.</li>
  <li>Implement the vendor's start-up procedure, such as discarding the first word after enable and comparing consecutive words.</li>
  <li>Use a per-device personalization string (unique ID, serial number).</li>
  <li>Never let a crypto library's RNG callback fall back to <code>rand()</code>, a timer or a constant. Grep the BSP for it.</li>
  <li>Don't generate long-term keys at first boot until the entropy source is confirmed running, or provision them in the factory.</li>
  <li>Read the part's caveats: on an ESP32, whether RF or the SAR ADC source is on; on an RP2040, that <code>RANDOMBIT</code> is not for security.</li>
  <li>If you need a validated claim, ask the vendor for an SP 800-90B entropy assessment, not a statistical test report.</li>
</ul>
`;
