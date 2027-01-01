// v3.C — HMAC (HMAC-SHA-256) for embedded engineers.
// Primary keyword: "hmac hash". Secondaries: "hmac-sha-256", "hmac".
// Sources fetched 2027-01-01: RFC 2104, RFC 4231, RFC 5869, RFC 6234, RFC 6979, FIPS 198-1 (PDF),
// NIST SP 800-107 Rev. 1 (PDF), NIST SP 800-224 ipd page, NIST SP 800-90A Rev. 1 (PDF),
// Rosulek "The Joy of Cryptography" §12.3 (LibreTexts), C11 draft N1570 §7.24.4.1,
// PSA Crypto API 1.2 MAC chapter, Mbed TLS md.h docs (v3.6.0 and development),
// Mbed TLS 3.6.2 constant_time.h, OpenSSL CRYPTO_memcmp.pod.
// Both C examples were compiled (gcc -Wall -Wextra -std=c11, Mbed TLS 3.6.2 sources) and run:
// RFC 4231 test cases 1, 2, 5 and 6 pass; the failure-case functions compile cleanly.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "hmac",
  title: "HMAC Hash: How HMAC-SHA-256 Works and How to Verify It",
  excerpt:
    "HMAC-SHA-256 step by step: ipad and opad, why SHA-256(key‖msg) fails, tag truncation, constant-time checks, and shared keys vs signatures on devices.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is HMAC a hash?",
      a: "Not exactly. HMAC is a message authentication code built from a hash: it runs the hash twice with a secret key mixed in. The output looks like a hash (32 bytes for HMAC-SHA-256), but it can only be computed or checked by someone who holds the key, whereas anyone can compute a plain SHA-256.",
    },
    {
      q: "How long should an HMAC-SHA-256 key be?",
      a: "32 bytes of random data. RFC 2104 says keys shorter than the hash output (32 bytes for SHA-256) are strongly discouraged and longer ones add no significant strength. A key longer than the 64-byte block is hashed down to 32 bytes anyway. Don't use a password or serial number directly as the key; derive keys with HKDF.",
    },
    {
      q: "Can I truncate an HMAC-SHA-256 tag to 8 or 16 bytes?",
      a: "Yes, by keeping the leftmost bytes. RFC 2104 recommends at least half the hash length and at least 80 bits, which means 16 bytes for SHA-256. NIST SP 800-107 allows down to 32 bits but ties forgery probability to the number of failed verifications allowed: with a 64-bit tag and 2^20 allowed failures the chance of accepting a forgery is 2^-44. Short tags need a limit on retries.",
    },
    {
      q: "Is HMAC-SHA1 still safe?",
      a: "For HMAC, SHA-1's weakness in collisions is not the property that matters. NIST SP 800-107 Rev. 1 notes that SHA-1 does not give the collision resistance needed for 112-bit digital signatures but does provide the 112 bits of preimage resistance needed for 112-bit HMAC. For new designs, use HMAC-SHA-256 anyway; it is what libraries and hardware accelerators support best.",
    },
    {
      q: "Does HMAC encrypt the message?",
      a: "No. HMAC provides integrity and authenticity: the receiver can tell the message wasn't changed by someone without the key. The message itself travels in the clear. If you also need confidentiality, use an authenticated encryption mode or encrypt separately with an independent key.",
    },
    {
      q: "Why does my HMAC not match between the device and the server?",
      a: "Check the inputs byte for byte before suspecting the algorithm: hex string vs raw key bytes, a trailing newline or NUL in the key or message, different byte order in length fields you include, and whether one side truncates the tag. Running RFC 4231 test case 2 (key \"Jefe\") on both ends separates a library problem from an input problem.",
    },
  ],
};

export const body = `
<p>HMAC is a way to turn a hash function such as SHA-256 into a message authentication code: HMAC(K, m) = H((K0 ⊕ opad) ‖ H((K0 ⊕ ipad) ‖ m)), where K0 is the secret key padded to the hash's block size, ipad is the byte 0x36 repeated and opad is 0x5c repeated. Anyone holding the key can compute and check the tag; anyone without it cannot produce a valid tag for changed data. HMAC-SHA-256 uses a 64-byte block and gives a 32-byte tag. The nested double hash exists because the obvious shortcut, SHA-256(key ‖ message), can be extended by an attacker without knowing the key.</p>

<p>The <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature</a> page places HMAC on the ladder between a plain hash and a digital signature. This page goes further into HMAC alone: the construction step by step, why the simpler constructions fail, how short a tag can be, how to compare tags without leaking them through timing, and where a shared key is and isn't the right tool on a device.</p>

<h2>The construction, step by step</h2>

<p>HMAC is specified in <a href="https://www.rfc-editor.org/rfc/rfc2104">RFC 2104</a> and standardised by NIST as <a href="https://csrc.nist.gov/pubs/fips/198-1/final">FIPS 198-1</a>. Both define it over any iterated hash H with a block length of B bytes and an output length of L bytes. For SHA-256, <a href="https://www.rfc-editor.org/rfc/rfc6234">RFC 6234</a> processes the message in 512-bit blocks and produces eight 32-bit words, so B = 64 and L = 32.</p>

<p>FIPS 198-1 Table 1 gives the algorithm as nine steps:</p>

<ol>
  <li>If the key is exactly B bytes, K0 = K.</li>
  <li>If the key is longer than B bytes, hash it first and pad the L-byte result with zeros to B bytes: K0 = H(K) ‖ 00…00.</li>
  <li>If the key is shorter than B bytes, append zero bytes to reach B. A 20-byte key gets 44 zero bytes.</li>
  <li>XOR K0 with ipad (0x36 repeated B times).</li>
  <li>Append the message.</li>
  <li>Hash that: the <strong>inner hash</strong>, H((K0 ⊕ ipad) ‖ text).</li>
  <li>XOR K0 with opad (0x5c repeated B times).</li>
  <li>Append the inner hash.</li>
  <li>Hash again: the <strong>outer hash</strong> is the MAC.</li>
</ol>

<p>Two consequences of step 2 matter in practice. A key longer than the block size is not stronger: NIST SP 800-107 Rev. 1 §5.3.4 notes that such a key is replaced by its hash, so its effective strength is capped at the hash output length, and says it is "not sensible" to generate a key longer than the input block size. And a long key costs an extra hash on every key setup.</p>

<p>FIPS 198-1 §6 also allows an optimisation that suits microcontrollers. The hash states after absorbing the two B-byte blocks (K0 ⊕ ipad) and (K0 ⊕ opad) depend only on the key, so they can be computed once and reused for every message, saving two compression-function calls per MAC. The standard adds that these stored intermediate values shall be protected in the same way as the key: anyone who reads them can compute tags.</p>

<h2>Why not just SHA-256(key ‖ message)?</h2>

<p>SHA-256 is a Merkle–Damgård hash: it pads the input, runs a compression function over each block, and outputs the final chaining value. Rosulek's <em>The Joy of Cryptography</em>, in its section on <a href="https://eng.libretexts.org/Under_Construction/Book%3A_The_Joy_of_Cryptography_(Rosulek)/12%3A_Hash_Functions/12.03%3A_Hash_Functions_vs._MACs%3A_Length-Extension_A%1Dttacks">hash functions vs MACs and length extension</a>, points out that a Merkle–Damgård hash outputs its entire internal state. Given a tag t = H(k ‖ m), an attacker who does not know k can resume hashing from t and compute a valid tag for m ‖ p ‖ anything, where p is the padding SHA-256 would have appended to k ‖ m. That padding depends only on the total length, so the attacker needs the key length, not the key.</p>

<p>For firmware this is not academic. A device that accepts "image ‖ tag" where tag = SHA-256(key ‖ image) will also accept the original image with the padding bytes and an attacker-chosen tail appended, with a tag the attacker computed. HMAC's outer hash closes this: the attacker would have to extend the outer hash, whose input begins with the secret K0 ⊕ opad block and ends with a fixed-length inner hash.</p>

<h2>How long the tag must be</h2>

<p>HMAC-SHA-256 produces 32 bytes, but protocols often send fewer. FIPS 198-1 §5 says that when the output is truncated, the λ leftmost bits are used. The minimum is where the sources differ:</p>

<ul>
  <li>RFC 2104 §5 recommends a truncated output of not less than half the hash length and not less than 80 bits. For SHA-256 that means at least 128 bits (derived).</li>
  <li>NIST SP 800-107 Rev. 1 §5.3.3 sets the floor at 32 bits and gives low-bandwidth and audio or video streaming uses as examples of 32-bit tags.</li>
</ul>

<p>The NIST floor only makes sense together with §5.3.5, which ties tag length to how many wrong guesses the system tolerates. If a system allows 2<sup>t</sup> failed verifications per key, the chance of accepting a forgery is (1/2)<sup>λ−t</sup>. The document's own table shows a 64-bit tag with 2<sup>20</sup> allowed failures gives 2<sup>−44</sup>; a 32-bit tag with 2<sup>12</sup> failures gives 2<sup>−20</sup>, and the key must be changed before the failure count reaches that limit. A device that accepts unlimited retries on a short tag has no such bound, so the practical rule on a device is: keep the full 32 bytes unless bandwidth forces otherwise, and if it does, count failures and rate-limit or rekey.</p>

<p>Status note: NIST decided in 2022 to withdraw SP 800-107 Rev. 1 once its remaining requirements move into CMVP implementation guidance, and plans to withdraw FIPS 198-1 in favour of <a href="https://csrc.nist.gov/pubs/sp/800/224/ipd">SP 800-224</a>, published as an initial public draft in June 2024. The HMAC algorithm itself is unchanged; check those pages for current status before quoting a clause in a certification file.</p>

<h2>The key: size, randomness and secrecy</h2>

<p>RFC 2104 §3 says a key shorter than L bytes is strongly discouraged, because it lowers the security of the function, and that keys longer than L bytes do not add significant strength. For HMAC-SHA-256 that points at a 32-byte random key (derived). RFC 2104 §6 adds that keys need to be chosen at random and that periodic key refreshment is a fundamental security practice. On a device, "at random" means from a properly seeded generator; the <a href="/posts/true-random-number-generator/">true random number generator</a> page covers where that entropy comes from.</p>

<p>Secrecy is the part that decides the architecture. SP 800-107 §5.3.2: when the key's secrecy is not preserved, an adversary who knows it "may impersonate any of the users that share that key". Every holder of an HMAC key can both verify and create tags. There is no verify-only HMAC key.</p>

<h2>Worked example 1: HMAC-SHA-256 in C, checked against RFC 4231</h2>

<p><a href="https://www.rfc-editor.org/rfc/rfc4231">RFC 4231</a> publishes HMAC-SHA-224/256/384/512 test vectors, including a short key ("Jefe", Test Case 2), a tag truncated to 128 bits (Test Case 5) and a 131-byte key longer than the block size (Test Case 6). The function below follows the nine FIPS 198-1 steps directly on top of Mbed TLS's SHA-256. It is for understanding and testing; in production use the library's HMAC, shown in the next example.</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;
#include &lt;stdio.h&gt;
#include &lt;string.h&gt;
#include "mbedtls/sha256.h"

#define SHA256_BLOCK 64u   /* B: SHA-256 processes 512-bit blocks */
#define SHA256_LEN   32u   /* L: SHA-256 output length in bytes   */

/* HMAC-SHA-256 as laid out in FIPS 198-1 Table 1. */
static void hmac_sha256(const uint8_t *key, size_t key_len,
                        const uint8_t *msg, size_t msg_len,
                        uint8_t out[SHA256_LEN])
{
    uint8_t k0[SHA256_BLOCK] = {0};          /* steps 1-3: K0, zero-padded */
    uint8_t pad[SHA256_BLOCK];
    uint8_t inner[SHA256_LEN];
    mbedtls_sha256_context ctx;

    if (key_len &gt; SHA256_BLOCK)              /* step 2: long key is hashed */
        mbedtls_sha256(key, key_len, k0, 0);
    else
        memcpy(k0, key, key_len);

    for (size_t i = 0; i &lt; SHA256_BLOCK; i++) /* step 4: K0 ^ ipad */
        pad[i] = k0[i] ^ 0x36;
    mbedtls_sha256_init(&amp;ctx);               /* steps 5-6: inner hash */
    mbedtls_sha256_starts(&amp;ctx, 0);
    mbedtls_sha256_update(&amp;ctx, pad, SHA256_BLOCK);
    mbedtls_sha256_update(&amp;ctx, msg, msg_len);
    mbedtls_sha256_finish(&amp;ctx, inner);

    for (size_t i = 0; i &lt; SHA256_BLOCK; i++) /* step 7: K0 ^ opad */
        pad[i] = k0[i] ^ 0x5c;
    mbedtls_sha256_starts(&amp;ctx, 0);          /* steps 8-9: outer hash */
    mbedtls_sha256_update(&amp;ctx, pad, SHA256_BLOCK);
    mbedtls_sha256_update(&amp;ctx, inner, SHA256_LEN);
    mbedtls_sha256_finish(&amp;ctx, out);
    mbedtls_sha256_free(&amp;ctx);

    /* the padded key and inner hash are key material: wipe them */
    volatile uint8_t *p = k0;
    for (size_t i = 0; i &lt; sizeof k0; i++) p[i] = 0;
    p = pad;
    for (size_t i = 0; i &lt; sizeof pad; i++) p[i] = 0;
}

/* Compare every byte; the time does not depend on where they differ. */
static int tag_equal(const uint8_t *a, const uint8_t *b, size_t n)
{
    uint8_t diff = 0;
    for (size_t i = 0; i &lt; n; i++)
        diff |= a[i] ^ b[i];
    return diff == 0;
}</code></pre>

<p>A test harness (not shown) decodes the RFC 4231 hex strings for Test Cases 1, 2, 5 and 6, builds the 131 × 0xaa key for Test Case 6, and compares the first <code>mac_len</code> bytes with <code>tag_equal()</code>. Compiled with <code>gcc -Wall -Wextra -std=c11</code> against the Mbed TLS 3.6.2 sources, it printed:</p>

<pre><code>TC1 key= 20 bytes  tag=32 bytes  PASS
TC2 key=  4 bytes  tag=32 bytes  PASS
TC5 key= 20 bytes  tag=16 bytes  PASS
TC6 key=131 bytes  tag=32 bytes  PASS</code></pre>

<p>Test Case 6 exercises step 2 (the long key is hashed first); Test Case 5 is the leftmost-bits truncation from FIPS 198-1 §5. As an independent check, <code>openssl dgst -sha256 -hmac Jefe</code> over "what do ya want for nothing?" gives the same Test Case 2 tag, 5bdcc146…ec3843.</p>

<h3>The same thing with the Mbed TLS API</h3>

<p>In Mbed TLS 3.6, the <a href="https://mbed-tls.readthedocs.io/projects/api/en/v3.6.0/api/file/md_8h/">md.h API</a> provides a one-shot <code>mbedtls_md_hmac()</code> and a streaming <code>mbedtls_md_hmac_starts()</code> / <code>_update()</code> / <code>_finish()</code> / <code>_reset()</code> set; a context used for HMAC must be set up with a non-zero <code>hmac</code> argument to <code>mbedtls_md_setup()</code>. The streaming form is the one to use over a firmware image arriving in chunks. The one-shot form, with a constant-time comparison:</p>

<pre><code class="language-c">#include &lt;stdio.h&gt;
#include &lt;string.h&gt;
#include "mbedtls/md.h"
#include "mbedtls/constant_time.h"

int main(void)
{
    /* RFC 4231 Test Case 2 */
    static const unsigned char key[] = "Jefe";
    static const unsigned char msg[] = "what do ya want for nothing?";
    static const unsigned char expected[32] = {
        0x5b,0xdc,0xc1,0x46,0xbf,0x60,0x75,0x4e,0x6a,0x04,0x24,0x26,0x08,0x95,0x75,0xc7,
        0x5a,0x00,0x3f,0x08,0x9d,0x27,0x39,0x83,0x9d,0xec,0x58,0xb9,0x64,0xec,0x38,0x43 };
    unsigned char tag[32];

    const mbedtls_md_info_t *sha256 = mbedtls_md_info_from_type(MBEDTLS_MD_SHA256);
    if (sha256 == NULL ||
        mbedtls_md_hmac(sha256, key, sizeof key - 1, msg, sizeof msg - 1, tag) != 0)
        return 1;

    int ok = (mbedtls_ct_memcmp(tag, expected, sizeof tag) == 0);
    printf("RFC 4231 TC2: %s\\n", ok ? "PASS" : "FAIL");
    return ok ? 0 : 1;
}</code></pre>

<p>Built with a two-line configuration (<code>MBEDTLS_MD_C</code>, <code>MBEDTLS_SHA256_C</code>) it printed <code>RFC 4231 TC2: PASS</code>. Plan for the next major version: the <a href="https://mbed-tls.readthedocs.io/projects/api/en/development/api/file/md_8h/">development md.h documentation</a> says that from TF-PSA-Crypto 1.0 and Mbed TLS 4.0 the <code>hmac</code> argument must be 0 and HMAC is available only through the <code>psa_mac_</code> API. There, <code>PSA_ALG_HMAC(PSA_ALG_SHA_256)</code> names the algorithm, and the <a href="https://arm-software.github.io/psa-api/crypto/1.2/api/ops/macs">PSA Crypto MAC API</a> provides <code>psa_mac_verify()</code>, which recomputes the tag and returns <code>PSA_ERROR_INVALID_SIGNATURE</code> if it does not match. The key stays behind a key handle, which also suits hardware key storage.</p>

<h2>Worked example 2 (failure): verifying with memcmp</h2>

<p>The most common HMAC bug is not in the HMAC. It is in the comparison:</p>

<pre><code class="language-c">#include &lt;stdbool.h&gt;
#include &lt;stdint.h&gt;
#include &lt;string.h&gt;

/* DON'T: memcmp may stop at the first byte that differs. */
bool update_tag_ok_bad(const uint8_t received[32], const uint8_t computed[32])
{
    return memcmp(received, computed, 32) == 0;
}

/* Equivalent hand-written loop, same problem: it returns early. */
bool update_tag_ok_bad2(const uint8_t received[32], const uint8_t computed[32])
{
    for (size_t i = 0; i &lt; 32; i++)
        if (received[i] != computed[i])
            return false;
    return true;
}</code></pre>

<p>Both compile cleanly and both return the right answer. The problem is how long they take. The C standard defines only what <code>memcmp</code> returns (<a href="https://www.open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf">N1570</a> §7.24.4.1), not how long it takes, and the loop version visibly returns at the first byte that differs. If an attacker can submit tags and measure the response time, a tag whose first byte is right takes slightly longer to reject than one whose first byte is wrong. That lets them recover the expected tag byte by byte instead of guessing all 256 bits at once. The PSA Crypto API specification warns about exactly this: comparing MAC values with a function such as <code>memcmp()</code> is risky because the time taken by the comparison might leak information about the MAC value and allow an attacker to guess a valid MAC.</p>

<p>The fix is a comparison whose time depends only on the length, such as <code>tag_equal()</code> above, which ORs every byte difference together before deciding. Prefer the library's version, because a compiler is free to rewrite a hand-written loop: <a href="https://raw.githubusercontent.com/openssl/openssl/master/doc/man3/CRYPTO_memcmp.pod">OpenSSL's <code>CRYPTO_memcmp()</code></a> takes time dependent on the length but independent of the contents, and Mbed TLS's <code>mbedtls_ct_memcmp()</code> header says it is "likely to be compiled" to branch-free code, which is an honest statement of what C can promise. Better still, let <code>psa_mac_verify()</code> do compute-and-compare in one call. Timing is one member of a larger family; <a href="/posts/voltage-glitching-side-channel-attacks/">side-channel and fault attacks on microcontrollers</a> covers power analysis and glitching the branch that acts on the result.</p>

<h2>HMAC vs a digital signature for firmware updates</h2>

<p>HMAC is fast, small and needs only a hash engine, which makes it tempting for firmware update authentication. The catch is the shared key. To verify an HMAC-tagged image, the device must hold the same key that creates tags.</p>

<h3>Worked example 3 (failure): one fleet key, extracted from one device</h3>

<p>A product line ships with a single HMAC key compiled into every unit's bootloader. The update server tags each release with it, and every device verifies with it. An attacker buys one unit and gets the key out: through an unlocked debug port, a firmware dump, or a fault-injection bypass of readout protection of the kind described in the <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching</a> article. With that key they can tag any image they like, and every device in the field accepts it. That is SP 800-107's impersonation sentence applied to a fleet: a key shared by a million devices is exposed by the weakest one.</p>

<p>Two designs avoid this:</p>

<ul>
  <li><strong>Sign the image.</strong> A signature splits the roles: the server signs with a private key and each device holds only a public key that verifies. Extracting it from a device gives the attacker nothing they can sign with. This is the normal choice for firmware images and the one <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot</a> is built on; the <a href="/posts/elliptic-curve-cryptography-embedded/">ECC for embedded</a> page covers ECDSA and Ed25519 on small parts.</li>
  <li><strong>Per-device HMAC keys.</strong> Each device gets its own key, for example derived on the server from a master secret and the device's serial number. A stolen key then forges messages only for that one device. The cost is that the server must compute a separate tag for every device, so it fits per-device traffic (commands, telemetry, a challenge-response during provisioning) better than one image broadcast to a fleet.</li>
</ul>

<p>A common split is to use both: a signature for the image, because it is published and identical for every unit, and per-device HMAC keys for the session traffic, where HMAC's speed matters and the shared-secret property is acceptable.</p>

<h2>HKDF and HMAC_DRBG: HMAC as a building block</h2>

<p>HMAC also appears inside other primitives a device is likely to use.</p>

<p><strong>HKDF</strong> (<a href="https://www.rfc-editor.org/rfc/rfc5869">RFC 5869</a>) derives keys from a shared secret in two stages. Extract computes PRK = HMAC-Hash(salt, IKM), concentrating the possibly dispersed entropy of the input keying material; if no salt is given, a string of HashLen zero bytes is used. Expand then chains T(1) = HMAC-Hash(PRK, T(0) ‖ info ‖ 0x01), T(2), and so on, up to 255 × HashLen bytes, which is 8,160 bytes for SHA-256 (derived). The <code>info</code> field binds each derived key to its purpose, so "ota-session" and "telemetry" keys derived from the same secret are independent. This is the natural way to do the per-device derivation above, with the serial number in <code>info</code>.</p>

<p><strong>HMAC_DRBG</strong> is one of the deterministic random bit generators in <a href="https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-90Ar1.pdf">NIST SP 800-90A Rev. 1</a> (§10.1.2). Its internal state is a value V and a Key, each the hash output length, plus a reseed counter, and it uses HMAC both to update that state and to produce output. It still needs a seed with real entropy, which is where the <a href="/posts/true-random-number-generator/">TRNG</a> comes in. It also sits underneath deterministic ECDSA: <a href="https://www.rfc-editor.org/rfc/rfc6979">RFC 6979</a> §3.3 says its nonce-generation process is derived from HMAC_DRBG, which is why a signer without a good RNG can still produce safe ECDSA signatures.</p>

<h2>Practical checklist</h2>

<ul>
  <li>Use the library's HMAC (Mbed TLS <code>mbedtls_md_hmac_*</code> in 3.6, <code>psa_mac_*</code> in 4.0; or your vendor's accelerator driver) and test it against RFC 4231 on the target, not only on the host.</li>
  <li>Never build a MAC as SHA-256(key ‖ message).</li>
  <li>Use a 32-byte key from a properly seeded generator. Don't use a password or a serial number as the key itself; derive with HKDF.</li>
  <li>Keep the full 32-byte tag unless you must truncate. If you do, keep at least the leftmost 128 bits (RFC 2104's rule) and limit failed verifications.</li>
  <li>Compare tags in constant time, or better, call a verify function that compares for you.</li>
  <li>If you precompute the inner and outer hash states, store them as carefully as the key.</li>
  <li>Don't authenticate fleet-wide firmware with a shared HMAC key. Sign it.</li>
</ul>
`;
