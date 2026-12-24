// v3.B — checksum vs CRC vs cryptographic hash / MAC / signature, for firmware.
// Primary keyword: "checksum". Secondaries: "crc", "checksum vs crc".
// Sources fetched 2026-12-24: CRC RevEng catalogue (reveng.sourceforge.io/crc-catalogue/17plus.htm),
// RFC 1071, RFC 1146, RFC 1950, RFC 3385, Koopman "Checksum and CRC Central" blog
// (2024-03 hash-vs-checksum post), NIST FIPS 180-4, FIPS 198-1, FIPS 186-5,
// MCUboot design docs (docs.mcuboot.com/design.html), Regulation (EU) 2024/2847 Annex I.
// The CRC-32 C code was compiled and run: check value and residue match the catalogue.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "checksum-vs-crc-vs-signature",
  title: "Checksum vs CRC vs Hash vs Signature: What Each One Catches",
  excerpt:
    "A checksum catches accidental corruption, not tampering. Sums, Fletcher, Adler, CRC-32, SHA-256, HMAC and signatures compared, with firmware examples.",
  date: "December 24, 2026",
  dateISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "Is a CRC a checksum?",
      a: "Loosely, yes: both are short check values computed over data to detect accidental errors, and people use the words interchangeably. Strictly, a checksum is built from addition (a simple sum, Fletcher, Adler) while a CRC is the remainder of polynomial division over GF(2). The CRC is usually much better at catching random bit errors; RFC 3385 estimates its probability of undetected independent bit errors as roughly 12,000 times lower than Fletcher and 22,000 times lower than Adler in its iSCSI analysis.",
    },
    {
      q: "Can I use CRC-32 to check firmware updates?",
      a: "Use it to catch corrupted downloads or flash writes, not to decide whether an image is genuine. Anyone who can change the image can recompute the CRC and write the new value in, which RFC 3385 states plainly: error-detection codes do not protect against attacks. Authenticity needs a digital signature verified against a public key the device already trusts.",
    },
    {
      q: "Is SHA-256 alone enough to protect a firmware image?",
      a: "Only if the expected hash reaches the device over a channel the attacker cannot change. A hash shipped alongside the image is recomputed as easily as a CRC. In practice the hash is signed: MCUboot, for example, requires a SHA-256 TLV for integrity and adds an ECDSA, Ed25519 or RSA signature TLV for authenticity.",
    },
    {
      q: "Why not use HMAC instead of a signature for firmware?",
      a: "HMAC (FIPS 198-1) uses a secret key shared between the signer and the verifier, so every device that verifies updates holds the key that creates them. Extract it from one unit and you can produce updates every unit accepts. A signature splits the roles: the device holds only a public key that verifies.",
    },
    {
      q: "Which CRC-32 should I use?",
      a: "Pick one by its full parameter set, not its name. The common one is CRC-32/ISO-HDLC (zip, Ethernet): poly 0x04C11DB7, init and xorout 0xFFFFFFFF, reflected, check value 0xCBF43926. CRC-32C (Castagnoli, poly 0x1EDC6F41, check 0xE3069283) is the one RFC 3385 recommended for iSCSI. Both ends must agree on every parameter.",
    },
  ],
};

export const body = `
<p>A checksum is a short value computed from a block of data so that the receiver can recompute it and tell whether the data changed by accident on the way — a flipped bit in flash, a dropped byte on a UART, a truncated download. Simple sums, Fletcher and Adler checksums and CRCs all do this, and CRCs do it best. None of them stops deliberate tampering, because anyone who can change the data can recompute the check value. Protecting against an attacker takes a key: a MAC such as HMAC if both ends share a secret, or a digital signature such as ECDSA or Ed25519 if they don't.</p>

<p>That split — accidental corruption versus an adversary — is the whole question. The rest of this page is the ladder from the cheapest error check to a signature, what each rung actually guarantees, and where firmware teams put the wrong one in the wrong place.</p>

<h2>The ladder, from sums to signatures</h2>

<h3>Simple sums: the Internet checksum</h3>

<p>The simplest useful checksum adds the data up. The Internet checksum used by IP, TCP and UDP is defined in <a href="https://www.rfc-editor.org/rfc/rfc1071">RFC 1071</a>: pair adjacent bytes into 16-bit integers, form their one's-complement sum, and store the one's complement of that sum. To verify, sum everything including the checksum field; the result should be all one bits.</p>

<p>RFC 1071 lists the properties that make it cheap: the sum is commutative and associative, so it can be computed in any order, in either byte order (with a final swap), on wider machine words, and updated incrementally when one field changes. Commutativity is also its weakness. Because the order of the 16-bit words does not affect the sum, two words that swap places produce the same checksum, and the error goes unnoticed.</p>

<h3>Fletcher and Adler: two running sums</h3>

<p>Fletcher's checksum fixes the ordering blind spot with a second accumulator. The 8-bit form in <a href="https://www.rfc-editor.org/rfc/rfc1146">RFC 1146</a> keeps two one's-complement accumulators A and B, both starting at zero; for each byte, A := A + D[i], then B := B + A. A ends up as the plain sum; B weights each byte by its position, which is why RFC 1146 gives Fletcher the ability to detect transposed octets or words. The 16-bit form works the same way on 16-bit accumulators.</p>

<p>Adler-32, used in the zlib format, is the same idea with a prime modulus. <a href="https://www.rfc-editor.org/rfc/rfc1950">RFC 1950</a> defines s1 as the sum of all bytes and s2 as the sum of all s1 values, both modulo 65521, with s1 starting at 1 and s2 at 0; the stored value is s2 × 65536 + s1. RFC 1950 notes that Adler-32 is much faster than CRC-32 while still giving an extremely low probability of undetected errors.</p>

<p>Dual-sum checksums still have structured blind spots. <a href="https://www.rfc-editor.org/rfc/rfc3385">RFC 3385</a> §5.2 gives one: if three consecutive bytes are hit by errors with values x, −2x, x, the error goes undetected. RFC 3385 was written to choose an error check for iSCSI, and its overall estimate was that for independent bit errors the probability of an undetected error with a CRC is about 12,000 times lower than with Fletcher and 22,000 times lower than with Adler.</p>

<h3>CRC: the remainder of a polynomial division</h3>

<p>A cyclic redundancy check treats the message as a long binary polynomial over GF(2) — arithmetic where addition is XOR and there are no carries. It appends zero bits, divides by a fixed generator polynomial, and keeps the remainder. A 32-bit CRC uses a degree-32 generator and produces a 32-bit remainder. In hardware this is a shift register with XOR taps; in software it is a loop that shifts and conditionally XORs, or a table that does eight of those steps at once.</p>

<p>Division mixes every input bit into the result in a way addition does not, which is why CRCs beat sums at catching random bit errors and bursts. The usual measure is <strong>Hamming distance</strong> (HD): the smallest number of flipped bits that can produce an undetected error. HD depends on the polynomial and on the length of the data, so a polynomial that is excellent for short frames can be mediocre for megabyte images. Philip Koopman's <a href="https://checksumcrc.blogspot.com/">Checksum and CRC Central</a> covers polynomial evaluation, including his HDLEN tool for <a href="https://checksumcrc.blogspot.com/2023/12/new-faster-version-of-hdlen.html">finding the maximum data word length for each Hamming distance</a>; use that work, not a polynomial copied from an unrelated protocol, when choosing a CRC for new data lengths.</p>

<p>A CRC is not one algorithm but a parameter set. The <a href="https://reveng.sourceforge.io/crc-catalogue/17plus.htm">CRC RevEng catalogue</a> describes each CRC by width, polynomial, initial value, whether input and output are bit-reflected, a final XOR, and a check value (the CRC of the ASCII string <code>123456789</code>). Two common 32-bit CRCs, transcribed from the catalogue:</p>

<table>
  <thead><tr><th>Name (catalogue)</th><th>Also called</th><th>Poly</th><th>Init</th><th>Reflected</th><th>XorOut</th><th>Check</th><th>Residue</th></tr></thead>
  <tbody>
    <tr><td>CRC-32/ISO-HDLC</td><td>CRC-32, PKZIP, CRC-32/V-42, CRC-32/XZ</td><td><code>0x04C11DB7</code></td><td><code>0xFFFFFFFF</code></td><td>in and out</td><td><code>0xFFFFFFFF</code></td><td><code>0xCBF43926</code></td><td><code>0xDEBB20E3</code></td></tr>
    <tr><td>CRC-32/ISCSI</td><td>CRC-32C, Castagnoli, CRC-32/NVME</td><td><code>0x1EDC6F41</code></td><td><code>0xFFFFFFFF</code></td><td>in and out</td><td><code>0xFFFFFFFF</code></td><td><code>0xE3069283</code></td><td><code>0xB798B438</code></td></tr>
  </tbody>
</table>

<p>Most "my CRC doesn't match" bugs are a parameter mismatch — the right polynomial with the wrong init, or reflection on one side only. The check value is the fastest way to find out: compute the CRC of <code>123456789</code> and compare against the catalogue. RFC 3385 concluded CRC-32C was the right basic error check for iSCSI.</p>

<p>A related caution from Koopman's <a href="https://checksumcrc.blogspot.com/2024/03/why-to-avoid-hash-algorithms-if-what.html">post on hashes versus checksums</a>: general-purpose hash functions are built for bit mixing, not for guaranteeing that small numbers of bit faults are always caught. In his simulation the 32-bit Murmur3 hash behaved like an HD=2 code, while dual-sum and Koopman checksums reached HD=3 and a CRC would be at least as good. If what you need is error detection, a hash is not an upgrade.</p>

<h3>Cryptographic hash: SHA-256</h3>

<p><a href="https://csrc.nist.gov/pubs/fips/180-4/upd1/final">FIPS 180-4</a> specifies the SHA-2 family and calls these hashes secure because it is computationally infeasible to find a message matching a given digest, or two different messages with the same digest; any change to a message will, with very high probability, change the digest. Its Figure 1 gives SHA-256 a 512-bit block, 32-bit words and a 256-bit message digest.</p>

<p>That is a stronger guarantee than a CRC's, but against an attacker it has the same hole: a hash has no key. If the expected digest travels with the data, whoever changes the data recomputes the digest. A hash is only as trustworthy as the channel that delivered the expected value — which is why, in firmware, the hash is what gets signed.</p>

<h3>MAC: HMAC with a shared secret</h3>

<p>A message authentication code adds a key. <a href="https://csrc.nist.gov/pubs/fips/198-1/final">FIPS 198-1</a> specifies HMAC, a mechanism for message authentication using a cryptographic hash function and a secret key shared between the parties. Without the key, an attacker cannot produce a valid tag for modified data.</p>

<p>The catch is the word <em>shared</em>. The verifier holds the same key the creator used. For a link between two endpoints you control, that is fine. For firmware updates verified by a fleet of devices, every device carries the key that can mint a valid update, and extracting it from one unit — through a debug port, a flash dump or a fault attack — compromises all of them.</p>

<h3>Digital signature: ECDSA, EdDSA, RSA</h3>

<p>A signature splits the key in two. The private key signs and stays with the manufacturer; the public key verifies and can be built into every device without being a secret. <a href="https://csrc.nist.gov/pubs/fips/186-5/final">FIPS 186-5</a> (February 2023) says signatures are used to detect unauthorized modifications to data and to authenticate the identity of the signatory, and approves three schemes: RSA, ECDSA and EdDSA. DSA is no longer approved for generating signatures. For firmware on microcontrollers, the elliptic-curve options dominate because the keys and signatures are small — see <a href="/posts/elliptic-curve-cryptography-embedded/">elliptic curve cryptography for embedded systems</a> for P-256 versus Ed25519 and the failure modes that matter.</p>

<h2>Checksum vs CRC vs hash vs MAC vs signature</h2>

<table>
  <thead><tr><th>Mechanism</th><th>Example</th><th>Check value size</th><th>Catches accidental corruption</th><th>Stops deliberate tampering</th><th>Key</th></tr></thead>
  <tbody>
    <tr><td>Simple sum</td><td>Internet checksum (RFC 1071)</td><td>16 bits</td><td>Some; misses reordered words</td><td>No</td><td>None</td></tr>
    <tr><td>Dual-sum checksum</td><td>Fletcher (RFC 1146), Adler-32 (RFC 1950)</td><td>16 or 32 bits</td><td>Better; catches transposition</td><td>No</td><td>None</td></tr>
    <tr><td>CRC</td><td>CRC-32/ISO-HDLC, CRC-32C</td><td>32 bits</td><td>Best of the cheap options; HD depends on polynomial and length</td><td>No</td><td>None</td></tr>
    <tr><td>Cryptographic hash</td><td>SHA-256 (FIPS 180-4)</td><td>256 bits</td><td>Yes</td><td>Only if the expected digest arrives over a trusted path</td><td>None</td></tr>
    <tr><td>MAC</td><td>HMAC-SHA-256 (FIPS 198-1)</td><td>Hash-sized tag</td><td>Yes</td><td>Yes, against anyone without the key</td><td>Shared secret on both ends</td></tr>
    <tr><td>Digital signature</td><td>ECDSA P-256, Ed25519, RSA (FIPS 186-5)</td><td>64 bytes for Ed25519 (RFC 8032); P-256 r and s are 256 bits each</td><td>Yes</td><td>Yes; verifier holds only a public key</td><td>Private key at signer, public key on device</td></tr>
  </tbody>
</table>

<p>Read the table as two questions. <em>Could this data have been damaged by physics or a bug?</em> Use a CRC — it is cheap, fast, and better at that job than a hash. <em>Could someone have changed this data on purpose?</em> Nothing without a key answers that.</p>

<h2>Worked example: CRC-32 over a firmware image</h2>

<p>Suppose a bootloader stores each application image with a 4-byte CRC-32 trailer, written little-endian, and checks it before jumping to the application. The job here is catching a half-finished flash write or a corrupted transfer — not authenticating the image.</p>

<p>This is a table-less CRC-32/ISO-HDLC in C. Reflected CRCs shift right, so the polynomial is used in bit-reversed form: <code>0x04C11DB7</code> reversed is <code>0xEDB88320</code>.</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;
#include &lt;stddef.h&gt;

/* CRC-32/ISO-HDLC: poly 0x04C11DB7 (reflected: 0xEDB88320),
   init 0xFFFFFFFF, refin/refout true, xorout 0xFFFFFFFF. */
uint32_t crc32_update(uint32_t crc, const uint8_t *buf, size_t len)
{
    while (len--) {
        crc ^= *buf++;
        for (int k = 0; k &lt; 8; k++)
            crc = (crc &gt;&gt; 1) ^ (0xEDB88320u &amp; (0u - (crc &amp; 1u)));
    }
    return crc;
}

uint32_t crc32(const uint8_t *buf, size_t len)
{
    return crc32_update(0xFFFFFFFFu, buf, len) ^ 0xFFFFFFFFu;
}
</code></pre>

<p>The <code>0u - (crc &amp; 1u)</code> term is all ones when the low bit is set and zero otherwise, so the loop XORs in the polynomial without a branch. <code>crc32_update</code> takes the running register so you can feed a large image in chunks as you read it from flash.</p>

<p>Two checks prove the implementation matches the catalogue entry:</p>

<ul>
  <li><strong>Check value.</strong> <code>crc32((const uint8_t *)"123456789", 9)</code> returns <code>0xCBF43926</code>, the catalogue's check value.</li>
  <li><strong>Residue.</strong> Append the CRC to the data little-endian and run the register over data plus trailer without the final XOR: <code>crc32_update(0xFFFFFFFFu, image_with_trailer, len + 4)</code> returns <code>0xDEBB20E3</code>, the catalogue's residue, for any intact image. (With the final XOR applied, that is <code>0x2144DF1C</code>.) This lets the bootloader verify an image in one pass without locating the trailer first.</li>
</ul>

<p>Both values were checked by compiling the code above and running it on the catalogue's test string. If your result differs, compare parameters one at a time — init, reflection, final XOR, trailer byte order — against the catalogue entry for the CRC the other side uses.</p>

<p>Conclusion for this example: the CRC is the right tool. It needs no table and no key, it is aimed at exactly the accidental damage an interrupted write or transfer causes, and a mismatch means "fall back to the other slot", not "under attack".</p>

<h2>Failure case: the CRC as the update's integrity check</h2>

<p>Now the same bootloader accepts over-the-air updates, and the only thing it checks before installing and booting the new image is that CRC trailer. This is where a checksum gets mistaken for security.</p>

<p>An attacker who can deliver an update file — through an unauthenticated update endpoint, a compromised mirror, or a USB update path — can patch the image, run the same <code>crc32()</code> over the patched bytes, and overwrite the trailer. The CRC algorithm is public and there is no key, so the forged image passes exactly the check a genuine one does. RFC 3385 §10 puts it in one sentence: in an environment where an attacker can change the data, the attacker can also change the error-detection code to match, so these codes do not protect against attacks. Swapping the CRC for a plain SHA-256 digest in the header changes nothing; the attacker recomputes that instead.</p>

<p>The fix is a signature verified against a key that is already on the device and cannot be replaced from the update path. MCUboot shows how the layers fit. Its <a href="https://docs.mcuboot.com/design.html">image format</a> requires every image to carry a SHA-256 TLV covering the header and body, which the bootloader recomputes and compares; that is the integrity check. An image can also carry a signature TLV — <code>IMAGE_TLV_ECDSA_SIG</code>, <code>IMAGE_TLV_ED25519</code> or an RSA-PSS type — plus a <code>IMAGE_TLV_KEYHASH</code> identifying which public key built into the bootloader should verify it; that is the authenticity check. The hash does the corruption detection; the signature makes the hash trustworthy.</p>

<p>A signature check only helps if the code doing it is itself trusted and the key cannot be swapped, which is the chain-of-trust problem covered in <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot isn't just "turn it on"</a>. And a check that runs once can sometimes be skipped by a well-timed power glitch; <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching and side-channel attacks</a> covers how attackers skip verification branches and what firmware does about it.</p>

<h2>What the CRA expects here</h2>

<p>The EU Cyber Resilience Act puts this distinction into law for products sold in the EU. <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a> Annex I, Part I, point (2)(f) requires products to protect the integrity of stored, transmitted or otherwise processed data, commands, programs and configuration against any manipulation or modification not authorised by the user, and to report on corruptions. "Manipulation not authorised by the user" is deliberate tampering, and a CRC does not address it. A CRC is still a reasonable way to detect and report the <em>corruption</em> half. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA guide for embedded engineers</a> maps the rest of Annex I to firmware.</p>

<p>A signed image also gives you a stable identity to put in your <a href="/posts/sbom-for-embedded-firmware/">firmware SBOM</a>: the SHA-256 of the released image says exactly which bytes the component list describes.</p>

<h2>Choosing the right check</h2>

<ul>
  <li><strong>Serial frames, radio packets, flash pages, RAM self-tests:</strong> a CRC sized to the frame. Choose the polynomial for your data length using Koopman's published evaluations, and record the full parameter set (not just "CRC-16") in the protocol spec.</li>
  <li><strong>Very tight CPU budgets on non-hostile links:</strong> Fletcher or Adler is acceptable if you accept the weaker detection RFC 3385 quantifies. Avoid the plain sum where reordering is a plausible fault.</li>
  <li><strong>"Did I receive the file I meant to download?":</strong> SHA-256, with the expected digest obtained from somewhere the attacker can't edit — typically inside a signed manifest.</li>
  <li><strong>Two endpoints you control, both able to keep a key secret:</strong> HMAC. Rotate the key and keep it out of debug-readable memory.</li>
  <li><strong>Anything a device will execute or trust as configuration:</strong> a signature verified against a public key in immutable storage, with the signing key kept offline or in an HSM. Keep a CRC or the image hash underneath it for fast corruption detection.</li>
  <li><strong>Never</strong> treat a check without a key as proof of origin, whatever its length or name.</li>
</ul>
`;
