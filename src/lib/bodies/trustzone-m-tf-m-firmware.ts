import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "trustzone-m-tf-m-firmware",
  title: "Arm TrustZone-M and Trusted Firmware-M (TF-M) for Firmware Engineers",
  excerpt:
    "How TrustZone works on Armv8-M — secure and non-secure states, SAU and IDAU, NSC veneers, CMSE — and what Trusted Firmware-M builds on top: the SPM, partitions, isolation levels, PSA APIs and the MCUboot boot flow.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Engineering",
  faq: [
    {
      q: "Is TrustZone on Cortex-M the same as TrustZone on Cortex-A?",
      a: "This post covers only Armv8-M, where the mechanism is specific: the security state changes on branches. Non-secure code calls secure code through SG secure gateways in Non-secure Callable memory, and secure code returns or calls out with BXNS/BLXNS. Arm's CMSE specification describes the Armv8-M model; Cortex-A TrustZone is a separate architecture with its own documentation.",
    },
    {
      q: "Do I need TF-M to use TrustZone-M?",
      a: "No. You can write your own secure image with CMSE and configure the SAU yourself; vendor SDKs often ship examples doing exactly that. TF-M gives you a maintained secure runtime, partition isolation, standard PSA service APIs and a secure bootloader, at the cost of flash, RAM and integration effort.",
    },
    {
      q: "What does the non-secure side see when it calls a TF-M service?",
      a: "The PSA client API — for example psa_sign_hash, psa_its_set or psa_initial_attest_get_token. In the non-secure image these are thin functions that cross the boundary through NSC veneers. The keys and storage stay in the secure side; the caller gets handles and results.",
    },
    {
      q: "Does TrustZone protect against physical attacks?",
      a: "No. TrustZone is a software isolation boundary enforced by the core and bus. It does not stop voltage glitching, power analysis or debug access if the debug authentication is misconfigured. Physical resistance comes from the silicon and from fault-hardening options such as TF-M's FIH profile.",
    },
  ],
};

export const body = `
<p><strong>Arm TrustZone for Armv8-M</strong> splits a Cortex-M processor into a Secure and a Non-secure state, with memory regions assigned to each by the Security Attribution Unit (SAU) and an implementation-defined IDAU. Non-secure code can enter secure code only through entry points in Non-secure Callable memory that begin with an <code>SG</code> instruction. <strong>Trusted Firmware-M (TF-M)</strong> is the open-source secure-side firmware that uses this split: a Secure Partition Manager, isolated service partitions exposing the PSA Crypto, Storage and Attestation APIs, and MCUboot as the secure bootloader.</p>

<p>The short version for a firmware engineer: TrustZone-M lets you keep keys and security decisions out of reach of the application, so that a bug in your network stack does not hand an attacker the device identity. TF-M is the reference way to do that without writing a secure kernel yourself.</p>

<h2>Why it exists</h2>

<p>On a classic Cortex-M (Armv7-M and earlier), everything runs in one address space. The MPU separates privileged from unprivileged code, but most products run everything privileged, and the RTOS kernel that configures the MPU is itself as exposed as the rest. A memory-corruption bug in the TCP stack, the MQTT parser or a vendor Wi-Fi blob can read the device's private key, rewrite flash and disable the update check.</p>

<p>Armv8-M and Armv8.1-M (TF-M's documentation lists Cortex-M23, M33, M55 and M85 among the examples) add a hardware boundary below that. The application, RTOS and network stacks live in the Non-secure state; key storage, crypto, the security-critical part of the update path and attestation live in the Secure state. A compromised application then gets a compromised application — not a compromised device identity.</p>

<h2>TrustZone-M mechanics</h2>

<h3>Security state follows the address</h3>

<p>Memory is Secure, Non-secure, or Non-secure Callable (NSC) — secure memory that code in the Non-secure state may call into. Per Arm's <a href="https://arm-software.github.io/acle/cmse/cmse.html">Armv8-M Security Extensions (CMSE) specification</a>, the system boots in the Secure state and changes state through branches: into secure code via a secure gateway, back out via <code>BXNS</code>/<code>BLXNS</code> or a return to the reserved <code>FNC_RETURN</code> value.</p>

<h3>SAU and IDAU</h3>

<p>Two units define an address's security attribute, in the CMSE specification's words:</p>

<ul>
  <li>The <strong>SAU</strong> (Security Attribute Unit) "controls the separation of secure and non-secure memory regions" and is programmed through memory-mapped registers by secure code. In CMSIS, the device's <code>partition_&lt;Device&gt;.h</code> sets it up during <code>SystemInit</code> (<code>TZ_SAU_Setup</code>).</li>
  <li>The <strong>IDAU</strong> (Implementation Defined Attribute Unit) "enables system logic outside the processor to separate secure and non-secure memory regions, similar to the SAU" — the silicon vendor's fixed map. CMSIS notes that devices commonly mirror secure and non-secure peripherals at memory aliases.</li>
</ul>

<p>The SAU and IDAU are the core's view. Bus-level protection for memories and peripherals is a separate, platform-specific layer — TF-M's platform code calls these MPCs and PPCs (memory and peripheral protection controllers). Forgetting that layer is how a Non-secure DMA master ends up able to read secure SRAM even though the core itself is isolated.</p>

<h3>Non-secure Callable veneers and the SG instruction</h3>

<p>Non-secure code enters secure code only through a secure gateway: an <code>SG</code> (Secure Gateway) instruction in an NSC region. When branched to from the Non-secure state, <code>SG</code> switches to the Secure state. The toolchain generates a secure gateway veneer for each entry function — <code>SG</code> followed by a branch to the function in Secure memory — and the specification warns that an NSC region must not contain an inadvertent <code>SG</code> bit pattern, which is why NSC regions should contain only veneers. Secure code must clear secret information from unbanked registers before transitioning to the Non-secure state; for entry functions, the compiler does this for you.</p>

<h3>CMSE in practice</h3>

<p>The Cortex-M Security Extensions (CMSE) are the compiler support. Secure code is compiled with <code>-mcmse</code> and includes <code>arm_cmse.h</code>:</p>

<pre><code class="language-c">#include &lt;arm_cmse.h&gt;

/* Entry point callable from the Non-secure image.
   The compiler emits the SG veneer and clears registers on return. */
int32_t __attribute__((cmse_nonsecure_entry))
secure_sign_digest(const uint8_t *digest, size_t len,
                   uint8_t *sig_out, size_t sig_len)
{
    /* Never trust a Non-secure pointer: check the caller could access it. */
    if (cmse_check_address_range((void *)digest, len,
                                 CMSE_NONSECURE | CMSE_MPU_READ) == NULL)
        return -1;
    if (cmse_check_address_range(sig_out, sig_len,
                                 CMSE_NONSECURE | CMSE_MPU_READWRITE) == NULL)
        return -1;

    return do_sign(digest, len, sig_out, sig_len);  /* key never leaves */
}

/* A Non-secure callback type, for calling back into the application. */
typedef void __attribute__((cmse_nonsecure_call)) ns_callback_t(int32_t);
</code></pre>

<p>The linker produces the secure gateway import library — a relocatable file of veneer addresses (<code>--cmse-implib</code> with <code>--out-implib</code> in GNU ld) — and, per the CMSE specification, linking against it is the only toolchain requirement on the Non-secure side. The attributes are documented in the <a href="https://clang.llvm.org/docs/AttributeReference.html">Clang attribute reference</a>; the address-range check and its <code>CMSE_*</code> flags are declared in <code>arm_cmse.h</code>.</p>

<p>The pointer check is the part people skip. Without it, Non-secure code passes a pointer into Secure memory and asks the secure function to write a signature over it — a confused-deputy bug that turns the boundary into a write primitive. Copy validated input into secure memory before using it, so the caller cannot change it between the check and the use.</p>

<h3>Banked state and interrupts</h3>

<p>The stack pointer is banked per security state, and CMSIS documents a secure MPU, secure SCB and secure SysTick alongside two separate interrupt vector tables. Which state each interrupt targets is set by secure firmware in the NVIC's <code>ITNS</code> registers (CMSIS: <code>NVIC_SetTargetState</code>). Source: <a href="https://arm-software.github.io/CMSIS_6/latest/Core/using_TrustZone_pg.html">CMSIS-Core, Using TrustZone for Armv8-M</a>.</p>

<h2>What Trusted Firmware-M adds</h2>

<p><a href="https://www.trustedfirmware.org/projects/tf-m/">TF-M</a> is the reference implementation of Arm's Platform Security Architecture for Armv8-M and Armv8.1-M, maintained under trustedfirmware.org and licensed BSD-3-Clause (with bundled third-party components under their own licences, such as MCUboot under Apache 2.0). It implements the PSA Firmware Framework for M (PSA-FF-M) and is intended to help chips and devices achieve PSA Certified.</p>

<h3>The pieces</h3>

<ul>
  <li><strong>SPE and NSPE.</strong> TF-M's terms for the Secure Processing Environment (TF-M itself) and the Non-secure Processing Environment (your RTOS and application).</li>
  <li><strong>Secure Partition Manager (SPM).</strong> The secure-side kernel: it schedules secure partitions, routes calls from the NSPE to the right service, and enforces isolation between partitions.</li>
  <li><strong>Secure partitions.</strong> Each service runs in its own partition, declared in a manifest. TF-M supports the two PSA-FF-M programming models: IPC (message-passing, each partition with its own thread) and SFN (secure function, call-based and lighter).</li>
  <li><strong>Isolation levels.</strong> PSA-FF-M defines three, and the <a href="https://trustedfirmware-m.readthedocs.io/en/latest/design_docs/ff_isolation.html">TF-M isolation design document</a> restates them: at level 1 the SPE needs protection from the NSPE; at level 2 the Application Root of Trust also needs protection from the NSPE, and the PSA Root of Trust from both the NSPE and the ARoT; at level 3 each secure partition needs protection from the NSPE and from other secure partitions. Higher levels need more isolation boundaries and MPU regions. The build option is <code>TFM_ISOLATION_LEVEL</code> (default 1); check which levels your platform supports.</li>
</ul>

<h3>The services</h3>

<table>
  <thead><tr><th>Service</th><th>What the NSPE gets</th><th>PSA API</th></tr></thead>
  <tbody>
    <tr><td>Crypto</td><td>Keys held in the SPE, used by handle; sign, MAC, AEAD, key derivation</td><td>PSA Crypto API (<code>psa_import_key</code>, <code>psa_sign_hash</code>, …)</td></tr>
    <tr><td>Internal Trusted Storage (ITS)</td><td>Small secure storage in on-chip flash for keys and critical data</td><td>PSA Secure Storage (<code>psa_its_set</code>, <code>psa_its_get</code>)</td></tr>
    <tr><td>Protected Storage (PS)</td><td>Encrypted, authenticated objects (the reference policy is AES-GCM AEAD), stored through ITS</td><td>PSA Secure Storage (<code>psa_ps_set</code>, <code>psa_ps_get</code>)</td></tr>
    <tr><td>Initial Attestation</td><td>A signed token describing the device and the measured boot state</td><td><code>psa_initial_attest_get_token</code></td></tr>
    <tr><td>Firmware Update</td><td>A standard interface for staging and installing images</td><td>PSA Firmware Update API</td></tr>
  </tbody>
</table>

<p>Calling them from the Non-secure side looks like ordinary library code:</p>

<pre><code class="language-c">#include "psa/crypto.h"
#include "psa/initial_attestation.h"

uint8_t challenge[32];          /* nonce from your server */
uint8_t token[TOKEN_BUF_SIZE];
size_t  token_len;

psa_status_t st = psa_initial_attest_get_token(challenge, sizeof challenge,
                                               token, sizeof token,
                                               &amp;token_len);
if (st != PSA_SUCCESS) { /* handle */ }
/* send token to the verifier; the attestation key never left the SPE */
</code></pre>

<h2>The boot flow: TF-M with MCUboot</h2>

<p>TF-M's secure boot is BL2, built from MCUboot. The chain on a typical platform:</p>

<ol>
  <li><strong>Immutable boot code</strong> verifies BL2. TF-M's secure-boot documentation is explicit that the first-stage bootloader and the root-of-trust public key must be immutable (ROM or write-protected flash; the key can live in OTP), and that if the SoC has a built-in immutable BL1, it must authenticate TF-M's secure boot code. TF-M also documents its own BL1 design.</li>
  <li><strong>BL2 (MCUboot)</strong> verifies the secure image (TF-M) and the non-secure image — either signed together as a single contiguous blob, or signed independently with different keys so they can be updated separately — with rollback protection.</li>
  <li><strong>BL2 shares boot data</strong> with the runtime through MCUboot's measured-boot shared data area.</li>
  <li><strong>TF-M starts</strong> in the Secure state, sets up isolation, initialises the SPM and partitions, and hands control to the Non-secure image.</li>
  <li><strong>Attestation</strong> later reports software-component claims — each with a measurement value, a hash of the component — in the signed token, so a verifier can see which firmware is running.</li>
</ol>

<p>That is the chain described in <a href="/posts/secure-boot-isnt-just-turn-it-on/">Secure boot isn't "just turn it on"</a>, with every link filled in — and its MCUboot section covers image signing, swap modes and rollback counters in detail.</p>

<h3>Building it</h3>

<p>TF-M builds with CMake. The platform and isolation level are configuration options:</p>

<pre><code class="language-bash">git clone https://git.trustedfirmware.org/TF-M/trusted-firmware-m.git
cd trusted-firmware-m
cmake -S . -B build -DTFM_PLATFORM=arm/mps2/an521 -DTFM_ISOLATION_LEVEL=2
cmake --build build -- install
</code></pre>

<p>This is the default-configuration example from the <a href="https://trustedfirmware-m.readthedocs.io/en/latest/building/tfm_build_instruction.html">TF-M build instructions</a> plus the isolation-level option. The SPE build produces the artefacts that the separate non-secure application build consumes; the build instructions describe the steps for your release.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Your bring-up: the board and TF-M version (tag), the exact build commands that worked, the isolation level and profile you chose, and the UART boot log from BL2 through TF-M to the non-secure application, pasted verbatim. Then the measured footprint from your build (flash and RAM for BL2, SPE and NSPE, from the map files) — your numbers only.</blockquote>

<blockquote class="fill-me"><strong>‹FILL›</strong> — One integration problem you actually hit (a peripheral left on the wrong side of the PPC, a DMA that could reach secure SRAM, an RTOS context-switch issue with secure calls, a NS pointer the secure side trusted) and how you found it.</blockquote>

<h2>What it buys you under the CRA</h2>

<p>The EU Cyber Resilience Act's Annex I essential requirements do not name TrustZone or TF-M, and using them does not by itself make a product conform. They do produce evidence for several Part I(2) requirements. Wording quoted from <a href="https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202402847">Regulation (EU) 2024/2847, Annex I</a>:</p>

<table>
  <thead><tr><th>Annex I requirement (Part I)</th><th>What TrustZone-M + TF-M contributes</th></tr></thead>
  <tbody>
    <tr><td>(d) "ensure protection from unauthorised access by appropriate control mechanisms"</td><td>Keys and security services unreachable from the application, by hardware</td></tr>
    <tr><td>(e) "protect the confidentiality of stored, transmitted or otherwise processed data"</td><td>ITS and encrypted Protected Storage</td></tr>
    <tr><td>(f) "protect the integrity of stored, transmitted or otherwise processed data, personal or other, commands, programs and configuration against any manipulation or modification not authorised by the user"</td><td>MCUboot-verified secure and non-secure images; authenticated PS</td></tr>
    <tr><td>(j) "limit attack surfaces, including external interfaces"</td><td>A small secure image with a defined call interface, instead of the whole firmware being trusted</td></tr>
    <tr><td>(k) "reduce the impact of an incident using appropriate exploitation mitigation mechanisms and techniques"</td><td>A compromised application does not expose the device identity or the update path</td></tr>
    <tr><td>(c) "ensure that vulnerabilities can be addressed through security updates"</td><td>Signed updates with rollback protection; a standard Firmware Update API</td></tr>
  </tbody>
</table>

<p>Attestation helps on the vulnerability-handling side: when you need to know which devices run an affected image, a verified token is better evidence than a self-reported version string. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA overview</a> covers the requirements themselves.</p>

<h2>Where teams go wrong</h2>

<ul>
  <li><strong>Unchecked Non-secure pointers</strong> in secure entry functions. Always use the CMSE address-range check and copy before use.</li>
  <li><strong>Peripherals and DMA left Non-secure</strong> when they can reach secure memory or hold secrets — the crypto accelerator, the TRNG, the flash controller.</li>
  <li><strong>Debug left open.</strong> Secure debug must be disabled or authenticated in production; otherwise the debugger walks straight past the boundary. See <a href="/posts/reading-jtag-output-locked-out/">reading a locked-out JTAG response</a> for what that looks like from outside.</li>
  <li><strong>Moving too much into the SPE.</strong> Every line of secure code is trusted. Put protocol parsers in the NSPE and give the SPE narrow, typed interfaces.</li>
  <li><strong>Assuming isolation stops physical attacks.</strong> It does not; enable TF-M's fault-injection hardening option where the threat model includes glitching. See <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching and side-channel attacks</a>.</li>
</ul>

<h2>Related</h2>

<ul>
  <li><a href="/posts/secure-boot-isnt-just-turn-it-on/">Secure boot and MCUboot</a></li>
  <li><a href="/posts/voltage-glitching-side-channel-attacks/">Voltage glitching and side-channel attacks</a></li>
  <li><a href="/posts/binwalk-firmware-extraction/">Binwalk firmware extraction</a></li>
  <li><a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">The EU CRA for embedded engineers</a></li>
</ul>
`;
