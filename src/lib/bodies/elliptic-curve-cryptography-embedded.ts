// v3.B — elliptic curve cryptography for embedded / firmware engineers.
// Primary keyword: "elliptic curve cryptography". Secondaries: "ecc", "ecdsa".
// Sources fetched 2026-12-24: NIST SP 800-186, FIPS 186-5, NIST SP 800-57 Part 1 Rev. 5 (Table 2),
// RFC 6979, RFC 7748, RFC 8032, RFC 8422, MCUboot docs (imgtool.html, design.html, ecdsa.html),
// Mbed TLS documentation, intel/tinycrypt repository, Regulation (EU) 2024/2847 Annex I.
// The nonce-reuse key recovery is derived algebraically from the FIPS 186-5 §6.4.1 signing equation.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "elliptic-curve-cryptography-embedded",
  title: "Elliptic Curve Cryptography (ECC) for Embedded Engineers",
  excerpt:
    "How ECC works at the level firmware needs: P-256 vs Ed25519, key and signature sizes, ECDSA nonce reuse, MCU libraries and signing images with MCUboot.",
  date: "December 24, 2026",
  dateISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "Is ECC better than RSA for microcontrollers?",
      a: "For the same security strength the keys are far smaller. NIST SP 800-57 Part 1 Table 2 puts 128-bit security at RSA with a 3072-bit modulus versus an elliptic curve with a 256 to 383-bit order, such as P-256 or Ed25519. Smaller keys and 64-byte signatures fit flash, RAM and constrained links better. MCUboot's imgtool supports both RSA and ECC signing keys.",
    },
    {
      q: "Should I use ECDSA P-256 or Ed25519 for firmware signing?",
      a: "Both give roughly 128-bit security and both are approved in FIPS 186-5. Ed25519 is deterministic by design, so a bad random number generator on the signer cannot leak the key. P-256 is the choice when you need hardware acceleration or a secure element that only supports NIST curves, or a certificate chain that expects ECDSA; use deterministic ECDSA (RFC 6979) or a well-tested RNG on the signer.",
    },
    {
      q: "Is secp256r1 the same as P-256 and prime256v1?",
      a: "secp256r1 and NIST P-256 are the same curve; RFC 8422 refers to it as secp256r1 (aka NIST P-256), and MCUboot's docs call its ECDSA support SECP256R1. secp256k1 is a different curve: a Koblitz curve from SEC 2 that NIST SP 800-186 Appendix H.2 allows only for blockchain-related applications.",
    },
    {
      q: "Does the device need a good random number generator just to verify signatures?",
      a: "No. Signature verification uses only public values and is deterministic. Randomness matters where private keys are generated and where ECDSA signatures are made. If the device itself signs — attestation tokens, TLS client authentication — its RNG or a deterministic nonce scheme becomes critical.",
    },
    {
      q: "Is ECC safe against quantum computers?",
      a: "No. NIST SP 800-57 Part 1 notes that its security-strength estimates for ECC and RSA will be significantly affected when quantum computing becomes practical. Plan for algorithm agility in the bootloader and update path, so a signature scheme can be replaced without replacing the hardware.",
    },
  ],
};

export const body = `
<p>Elliptic curve cryptography (ECC) is public-key cryptography built on the points of an elliptic curve over a finite field. A private key is a large integer d; the public key is the curve point Q = [d]G, base point G added to itself d times. Going from d to Q is fast; going back from Q to d — the elliptic curve discrete logarithm problem — is infeasible for well-chosen curves. That one-way step underpins ECDSA and EdDSA signatures and ECDH key agreement, at a fraction of RSA's key size.</p>

<p>On a microcontroller you meet ECC in three places: verifying a signed firmware image in the bootloader, the TLS or DTLS handshake to your cloud, and device identity keys held in a secure element. The maths is the same in all three. The failures are not in the maths.</p>

<h2>What ECC actually computes</h2>

<p>A curve is defined by a field and an equation. NIST's P-curves are short-Weierstrass curves y² = x³ + ax + b over a prime field GF(p); <a href="https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-186.pdf">NIST SP 800-186</a> (February 2023) specifies them, along with the Montgomery and Edwards curves from RFC 7748. The points on the curve, plus a point at infinity, form a group under a well-defined "addition" of points. SP 800-186 §4 frames the problem: every point P generates a cyclic subgroup {kP}, and for a point R in that subgroup the unique k with R = kP is the discrete logarithm of R to the base P. Finding it is the discrete logarithm problem.</p>

<p>Everything a signature scheme needs is captured in its domain parameters. <a href="https://csrc.nist.gov/pubs/fips/186-5/final">FIPS 186-5</a> §6.1 lists them for ECDSA: the field size q, the curve coefficients a and b, a base point G of prime order n, the cofactor h (curve order divided by n), and an optional seed. The order n is the number that matters for security: SP 800-186 states that a curve whose base point has order n gives approximately half the bit length of n in security strength. A 256-bit n means roughly 128-bit security.</p>

<p>The core operation is <strong>scalar multiplication</strong>, [k]P, computed by repeated point doubling and addition driven by the bits of k. Every ECC operation a device performs reduces to one or two of these: key generation computes Q = [d]G, ECDSA signing computes R = [k]G, ECDSA verification computes [u]G + [v]Q (FIPS 186-5 §6.4.2), and ECDH multiplies the peer's public point by your private scalar. It is also where side-channel leakage happens, because the loop's behaviour depends on the secret scalar unless it is written not to.</p>

<h2>The curves you'll meet in embedded</h2>

<table>
  <thead><tr><th>Curve</th><th>Form and field</th><th>Used for</th><th>Key / signature sizes</th><th>Security strength</th></tr></thead>
  <tbody>
    <tr><td>P-256 (secp256r1)</td><td>Weierstrass, a = −3, p = 2<sup>256</sup> − 2<sup>224</sup> + 2<sup>192</sup> + 2<sup>96</sup> − 1, cofactor 1</td><td>ECDSA, ECDH</td><td>Uncompressed public key: 0x04 then X and Y at 32 octets each (RFC 8422 §5.4.1). Signature: r and s, each 256 bits</td><td>128</td></tr>
    <tr><td>P-384</td><td>Weierstrass, a = −3</td><td>ECDSA, ECDH</td><td>X and Y at 48 octets each (RFC 8422)</td><td>192</td></tr>
    <tr><td>Curve25519 (X25519)</td><td>Montgomery, p = 2<sup>255</sup> − 19, A = 486662, cofactor 8</td><td>Key agreement</td><td>X25519 inputs and outputs are 32 bytes (RFC 7748 §5)</td><td>128</td></tr>
    <tr><td>Edwards25519 (Ed25519)</td><td>Twisted Edwards, birationally equivalent to Curve25519</td><td>EdDSA signatures</td><td>Private and public keys 32 octets, signatures 64 octets (RFC 8032)</td><td>128</td></tr>
    <tr><td>Curve448 / Edwards448 (Ed448)</td><td>p = 2<sup>448</sup> − 2<sup>224</sup> − 1</td><td>X448, Ed448</td><td>X448 inputs and outputs 56 bytes; Ed448 private key 57 octets</td><td>224</td></tr>
  </tbody>
</table>

<p>Parameters from SP 800-186 §3.2 (P-256, Curve25519), <a href="https://www.rfc-editor.org/rfc/rfc7748">RFC 7748</a> (Curve25519, Curve448), <a href="https://www.rfc-editor.org/rfc/rfc8032">RFC 8032</a> and FIPS 186-5 §7 (Ed25519, Ed448); security strengths from SP 800-186 Table 1. <a href="https://www.rfc-editor.org/rfc/rfc8422">RFC 8422</a>, the TLS ECC document, uses the name "secp256r1 (aka NIST P-256)".</p>

<p>Two rules from SP 800-186 Table 2 are worth knowing before you pick a curve from a vendor menu. The P-curves are approved for ECDSA and EC key establishment; Edwards25519 and Edwards448 are for EdDSA; Curve25519 and the Weierstrass forms W-25519 and W-448 are alternative representations included for implementation flexibility and are not to be used for ECDSA. And the binary-field curves (K-233, B-233 and the rest) are deprecated — SP 800-186 says new implementations should select a prime-field curve.</p>

<h2>ECC vs RSA: why the keys are so much smaller</h2>

<p>NIST SP 800-57 Part 1 Rev. 5 Table 2 lists comparable security strengths across algorithm families. The ECC column gives f, the bit length of the base-point order n; the RSA column gives k, the modulus size.</p>

<table>
  <thead><tr><th>Security strength (bits)</th><th>Symmetric</th><th>RSA modulus k</th><th>ECC order f</th></tr></thead>
  <tbody>
    <tr><td>112</td><td>3TDEA</td><td>2048</td><td>224–255</td></tr>
    <tr><td>128</td><td>AES-128</td><td>3072</td><td>256–383</td></tr>
    <tr><td>192</td><td>AES-192</td><td>7680</td><td>384–511</td></tr>
    <tr><td>256</td><td>AES-256</td><td>15360</td><td>512+</td></tr>
  </tbody>
</table>

<p>Source: <a href="https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-57pt1r5.pdf">NIST SP 800-57 Part 1 Rev. 5</a>, §5.6.1.1. The same publication notes that combinations below 112 bits (RSA-1024, curves under 224 bits) are no longer approved for applying cryptographic protection to federal government information, and that all of these estimates for RSA and ECC will be significantly affected once quantum computing is practical.</p>

<p>For firmware the practical effect is storage and bandwidth. A P-256 public key in the bootloader is 64 bytes of coordinates (two 32-octet values); the modulus alone of an RSA-3072 key at the same strength is 3072 bits, 384 bytes. A raw ECDSA P-256 signature (two 256-bit integers) or an Ed25519 signature is 64 bytes.</p>

<h2>ECDSA vs EdDSA</h2>

<p>Both are approved signature schemes in <a href="https://csrc.nist.gov/pubs/fips/186-5/final">FIPS 186-5</a>. The difference that matters on embedded systems is where each one gets its per-signature secret.</p>

<h3>ECDSA signing, step by step</h3>

<p>FIPS 186-5 §6.4.1 gives the ECDSA signing algorithm. Condensed:</p>

<ol>
  <li>Hash the message: H = Hash(M), and convert it to an integer e (taking the leftmost bits if the hash is longer than n).</li>
  <li>Generate a per-message secret number k with 0 &lt; k &lt; n.</li>
  <li>Compute the point R = [k]G and set r to its x-coordinate mod n.</li>
  <li>Compute s = k<sup>−1</sup>(e + r·d) mod n, where d is the private key.</li>
  <li>Securely destroy k and k<sup>−1</sup>; output the signature (r, s).</li>
</ol>

<p>FIPS 186-5 §6.3 is explicit that a new secret k shall be generated for each signature and protected from disclosure and modification; if k is precomputed, it must be protected like the private key. The standard also approves <strong>deterministic ECDSA</strong> from <a href="https://www.rfc-editor.org/rfc/rfc6979">RFC 6979</a>, where k is derived from the private key and the message, and says it may be desirable for devices that do not have a good source of quality random numbers. RFC 6979 §1 makes the same point from the other side: k must be chosen uniformly using a cryptographically secure process, even slight biases can be turned into attacks, and that requirement is a hindrance on architectures such as smartcards.</p>

<h3>EdDSA: deterministic by construction</h3>

<p>FIPS 186-5 §7.6 states that EdDSA signatures are deterministic. For Ed25519, the signing nonce r is SHA-512 of the second half of the hashed private key concatenated with the message, so the same key and message always give the same signature and no RNG is involved at signing time. <a href="https://www.rfc-editor.org/rfc/rfc8032">RFC 8032</a> §8.2 explains why: determinism protects against attacks arising from signing with bad randomness, whose effects can range up to full private key compromise. Key generation still needs randomness.</p>

<table>
  <thead><tr><th></th><th>ECDSA (P-256)</th><th>EdDSA (Ed25519)</th></tr></thead>
  <tbody>
    <tr><td>Standard</td><td>FIPS 186-5 §6; curves in SP 800-186</td><td>RFC 8032; approved in FIPS 186-5 §7</td></tr>
    <tr><td>Per-signature secret</td><td>Random k, or deterministic per RFC 6979</td><td>Always derived from key and message</td></tr>
    <tr><td>Hash</td><td>Approved hash at least as strong as the key (FIPS 186-5 §6.1.1)</td><td>SHA-512</td></tr>
    <tr><td>Signature encoding</td><td>Pair (r, s); often ASN.1 DER, variable length</td><td>Fixed 64 octets, R || S</td></tr>
    <tr><td>Hardware support</td><td colspan="2">Varies by part; check which curves your accelerator or secure element implements before choosing</td></tr>
  </tbody>
</table>

<h2>Failure case: nonce reuse and weak randomness</h2>

<p>The most damaging ECDSA mistake involves no broken maths. If the same k is ever used for two different messages, anyone holding the two signatures can compute the private key. It follows directly from the signing equation in FIPS 186-5 §6.4.1.</p>

<p>Take two signatures (r, s<sub>1</sub>) on hash e<sub>1</sub> and (r, s<sub>2</sub>) on hash e<sub>2</sub>, made with the same key d and the same k. Same k gives the same point [k]G, so r is identical in both — the giveaway in a log of signatures. Then, working mod n:</p>

<pre><code>s1 = k^-1 (e1 + r·d)
s2 = k^-1 (e2 + r·d)

s1 - s2 = k^-1 (e1 - e2)
k       = (e1 - e2) / (s1 - s2)
d       = (s1·k - e1) / r
</code></pre>

<p>Two subtractions and two modular inversions recover d. Nothing about the curve or the key length helps. Reuse is the extreme case of a weak k; RFC 6979 §1 warns that even slight biases in the process that generates k may be turned into attacks.</p>

<p>Ways a device or build host can end up with a repeated or predictable k:</p>

<ul>
  <li><strong>RNG not ready.</strong> A signing call runs early in boot, before the true RNG peripheral is clocked or seeded, and the driver returns a default or zero buffer instead of an error.</li>
  <li><strong>Fallback PRNG.</strong> A board-support package wires the crypto library's random callback to a non-cryptographic generator, seeded with a constant or a timer that reads the same value on every cold boot.</li>
  <li><strong>Cloned state.</strong> Devices restored from the same flash image, or a VM snapshot on the build server, resume from identical generator state.</li>
  <li><strong>Unchecked return codes.</strong> The RNG reports a health-test failure and the caller signs anyway.</li>
</ul>

<p>The fixes: sign with Ed25519 or deterministic ECDSA (RFC 6979) wherever you can; where you must use random k, treat an RNG error as fatal and check the library's RNG callback is wired to the hardware generator. For firmware images, do the signing on a build host or HSM — not on devices — so the device only ever verifies, which needs no randomness at all.</p>

<h2>Signing firmware with ECDSA P-256 in MCUboot</h2>

<p>MCUboot is the common open-source bootloader for this on Cortex-M parts. Its <a href="https://docs.mcuboot.com/imgtool.html">imgtool documentation</a> lists the key types it currently supports — rsa-2048, rsa-3072, ecdsa-p256 and ed25519 — and the flow is:</p>

<pre><code class="language-bash"># generate the signing key (keep this file off developer laptops and out of git)
./scripts/imgtool.py keygen -k signing-key.pem -t ecdsa-p256

# emit the public key as a C data structure to build into the bootloader
./scripts/imgtool.py getpub -k signing-key.pem
</code></pre>

<p>Signing then uses <code>imgtool sign [OPTIONS] INFILE OUTFILE</code>; the <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot walkthrough</a> covers the full command line and where teams stop short. Three details from the MCUboot docs matter for ECC specifically:</p>

<ul>
  <li><strong>Signature TLV.</strong> The <a href="https://docs.mcuboot.com/design.html">image format</a> stores an ECDSA signature in <code>IMAGE_TLV_ECDSA_SIG</code> (0x22) and an Ed25519 signature in <code>IMAGE_TLV_ED25519</code> (0x24), alongside a mandatory <code>IMAGE_TLV_SHA256</code> over the header and body and a <code>IMAGE_TLV_KEYHASH</code> naming the public key the bootloader should use.</li>
  <li><strong>Variable-length signatures.</strong> MCUboot's <a href="https://docs.mcuboot.com/ecdsa.html">ECDSA notes</a> explain that signatures are ASN.1-encoded and r and s are 256-bit numbers whose encoding grows by a byte when the high bit is set, so ECDSA signatures are variable length. Parsers that assume a fixed size break on a fraction of images.</li>
  <li><strong>The sample key.</strong> The repository ships a development key; the imgtool docs say that because it is widely distributed it should never be used for production. Check your release build doesn't still embed it.</li>
</ul>

<p>The SHA-256 TLV is what catches corruption; the signature is what makes it trustworthy. The difference between the two is the subject of <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature</a>.</p>

<h2>ECC on microcontrollers: libraries and hardware</h2>

<p><strong>Software libraries.</strong> <a href="https://mbed-tls.readthedocs.io/en/latest/">Mbed TLS</a>, now hosted under TrustedFirmware, provides cryptographic primitives, X.509 and TLS/DTLS, is the reference implementation of the PSA Cryptography API, and describes its small code footprint as suitable for embedded systems. <a href="https://github.com/intel/tinycrypt">TinyCrypt</a> was a minimal primitive set for constrained devices, but Intel archived the repository on 5 March 2024 and no longer maintains it; treat it as legacy in new designs and check whether your RTOS or bootloader still defaults to it.</p>

<p><strong>Hardware.</strong> Some MCUs include a public-key accelerator that performs the field arithmetic or whole scalar multiplications, and a secure element is a separate chip that generates and stores private keys and performs signing or key agreement without exporting the key. Either moves the long-running, leak-prone part out of your C code. Check which curves the part supports before committing to Ed25519 — and whether the vendor driver uses a hardware RNG for ECDSA nonces. On Armv8-M parts, <a href="/posts/trustzone-m-tf-m-firmware/">TrustZone-M and TF-M</a> give you a software middle ground: key storage and crypto run in the Secure state behind the PSA Crypto API, so a bug in the network stack can't read the key.</p>

<h2>Side channels and fault attacks</h2>

<p>FIPS 186-5 §6 is unusually direct about embedded risk: secrecy of the private key is critical, implementations must be protected against side-channel and fault attacks, it is important to verify the correctness of group arithmetic, and these attacks are of particular concern for hardware implementations of deterministic schemes and for embedded or IoT devices and smartcards. Deterministic signing removes the RNG failure but gives an attacker repeatable computations to average over or glitch.</p>

<p>The RFCs say what constant-time means in practice. RFC 7748 §5 requires the conditional swap in the Montgomery ladder to be constant time and notes that memory access patterns and arithmetic must not leak secret bits either. RFC 8032 §8.1 recommends identical instruction sequences and memory accesses regardless of the key, with no data-dependent branches in the field arithmetic — and notes that its own example code does not attempt to be side-channel silent. Example code from an RFC or a textbook is not production code.</p>

<p>Fault attacks hit the verifier too. A bootloader that computes a correct ECDSA verification and then branches on the result can be glitched past that branch. <a href="/posts/voltage-glitching-side-channel-attacks/">Voltage glitching and side-channel attacks</a> covers the attack and the firmware countermeasures, such as redundant checks and hardened comparisons; MCUboot's design docs include a section on testing its fault injection hardening (FIH).</p>

<h2>Where this lands for compliance</h2>

<p>The EU Cyber Resilience Act's essential requirements, in <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a> Annex I Part I point (2), ask manufacturers to protect confidentiality "by state of the art mechanisms" and to protect the integrity of data, commands, programs and configuration against unauthorised modification. Signed firmware with a current curve, a private key that never leaves an HSM or signing service, and documented key handling is how most teams evidence that for the update path. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA guide for embedded engineers</a> covers the rest of Annex I.</p>

<h2>Checklist</h2>

<ul>
  <li>Pick P-256 or Ed25519 for new designs at 128-bit security; avoid binary curves and anything under 224 bits.</li>
  <li>Sign firmware off-device. Keep the private key in an HSM or signing service, never in the repository or CI variables in plain form.</li>
  <li>Prefer Ed25519 or RFC 6979 deterministic ECDSA. Where random k is unavoidable, fail closed on RNG errors.</li>
  <li>Parse ECDSA DER signatures as variable length.</li>
  <li>Confirm the production bootloader embeds your public key, not the sample key.</li>
  <li>Use a maintained library (or a hardware accelerator or secure element) and keep it on your SBOM; don't ship RFC example code.</li>
  <li>Assume the verification branch can be glitched and harden it.</li>
</ul>
`;
