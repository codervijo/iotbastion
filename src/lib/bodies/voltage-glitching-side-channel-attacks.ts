import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "voltage-glitching-side-channel-attacks",
  title: "Voltage Glitching and Side-Channel Attacks on Microcontrollers",
  excerpt:
    "Fault injection makes a chip skip the instruction that locks it; side-channel analysis reads the key out of its power draw. What each one defeats on an MCU, the published cases, the open tooling, and the firmware patterns that make both harder.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Engineering",
  faq: [
    {
      q: "What is the difference between a side-channel attack and a fault injection attack?",
      a: "A side-channel attack is passive: it observes something the chip leaks while working — timing, power consumption, electromagnetic emission — and infers secrets from it. A fault injection attack is active: it disturbs the chip (a voltage dip, a clock edge, an EM pulse, a laser) so that it computes or branches incorrectly, for example skipping a security check.",
    },
    {
      q: "Does enabling readout protection stop these attacks?",
      a: "Not on its own. Readout protection is enforced by logic that reads a configuration value at boot and acts on it; several published attacks glitch exactly that step. RDP raises the cost and stops casual extraction, but it should be treated as one layer, not a guarantee.",
    },
    {
      q: "Can software alone defend against voltage glitching?",
      a: "Software can make a single successful glitch insufficient — redundant checks, hardened constants, random delays, failing closed — which raises the number of precisely timed faults an attacker needs. It cannot make the silicon immune. Hardware glitch and brown-out detectors, and parts evaluated against physical attacks, are the other half.",
    },
    {
      q: "Is constant-time code enough to stop power analysis?",
      a: "No. Constant-time code removes timing leakage, but power and EM leakage depend on the data being processed even when timing is fixed. Defending against DPA and CPA needs masking or a hardware crypto engine with documented side-channel countermeasures.",
    },
    {
      q: "Is ChipWhisperer the only tool for this?",
      a: "No. It is a widely used open platform — open-source hardware and software, a Python API and Jupyter tutorials — which is why many people start there. Published research also uses custom rigs: the Shaping the Glitch paper (TCHES 2019), for example, built its arbitrary-waveform glitcher from cheap, off-the-shelf hardware.",
    },
  ],
};

export const body = `
<p>A <strong>side-channel attack</strong> recovers secrets by observing what a chip leaks while it runs — how long an operation takes, how much power it draws, what it radiates. A <strong>fault injection attack</strong> disturbs the chip so that it misbehaves — a voltage glitch, a malformed clock edge, an electromagnetic pulse — typically to skip the instruction that enforces a security decision. On microcontrollers, the first is how keys leak out of crypto routines; the second is how readout protection and secure-boot checks get bypassed. Both are cheap enough now that a product shipping in volume should assume someone will try.</p>

<p>This post separates the two families, lists what each one has defeated in published work, and spends most of its length on what firmware can do about it.</p>

<h2>Two families, one root cause</h2>

<p>Both families exploit the gap between the abstract machine your code describes and the physical device executing it. In the abstract machine, <code>if (sig_ok)</code> always takes the right branch and AES takes the same time whatever the key. In silicon, the branch is a voltage on a wire at a particular nanosecond, and every bit the AES engine flips costs a measurable amount of charge.</p>

<table>
  <thead><tr><th></th><th>Side-channel analysis</th><th>Fault injection</th></tr></thead>
  <tbody>
    <tr><td>Attacker role</td><td>Passive observer</td><td>Active interferer</td></tr>
    <tr><td>Typical target</td><td>Keys inside crypto operations</td><td>Security decisions: RDP level, signature check, debug lock</td></tr>
    <tr><td>Physical access</td><td>Usually; remote timing attacks exist</td><td>Almost always</td></tr>
    <tr><td>Main firmware defence</td><td>Constant-time code, masking, hardened crypto engines</td><td>Redundancy, hardened constants, random timing, failing closed</td></tr>
  </tbody>
</table>

<h2>Side-channel analysis</h2>

<h3>Timing attacks</h3>

<p>Kocher's 1996 paper, <a href="https://paulkocher.com/doc/TimingAttacks.pdf"><em>Timing Attacks on Implementations of Diffie-Hellman, RSA, DSS, and Other Systems</em></a> (CRYPTO '96), showed that by measuring how long private-key operations take, an attacker can recover the key. On an MCU, the everyday version is not RSA — it is <code>memcmp</code> on a MAC or a password, which returns at the first differing byte. An attacker who can time the response can recover the expected value a byte at a time. Timing leakage can be remote: <a href="https://www.usenix.org/conference/usenixsecurity20/presentation/moghimi">TPM-FAIL</a> (Moghimi, Sunar, Eisenbarth and Heninger, USENIX Security 2020) found secret-dependent timing in elliptic-curve signing on TPM 2.0 devices, and demonstrated recovering a StrongSwan IPsec VPN server's private key by timing handshakes over the network.</p>

<h3>Simple and differential power analysis</h3>

<p>Kocher, Jaffe and Jun's <a href="https://www.doi.org/10.1007/3-540-48405-1_25"><em>Differential Power Analysis</em></a> (CRYPTO '99, attacking DES) introduced the two classical forms:</p>

<ul>
  <li><strong>SPA</strong> — read the secret straight off one or a few power traces. Square-and-multiply exponentiation that branches on key bits shows the key as a visible pattern of operations.</li>
  <li><strong>DPA</strong> — collect many traces of the same operation on different inputs, guess a few key bits, and partition the traces by a predicted intermediate value. The right guess produces a statistical difference; wrong guesses average out.</li>
</ul>

<p><strong>CPA</strong> (Brier, Clavier and Olivier, <a href="https://www.iacr.org/archive/ches2004/31560016/31560016.pdf"><em>Correlation Power Analysis with a Leakage Model</em></a>, CHES 2004) refines DPA by correlating traces against a leakage model — in the paper, the Hamming distance of the handled data from an unknown reference state — and the authors show it also explains the defects of earlier DPA approaches.</p>

<p>The real-world case that most embedded teams should know is <a href="https://eprint.iacr.org/2016/1047"><em>IoT Goes Nuclear: Creating a ZigBee Chain Reaction</em></a> (Ronen, O'Flynn, Shamir and Weingarten, IEEE S&amp;P 2017). The authors developed a side-channel attack to extract the global AES-CCM key — one per device type — that Philips uses to encrypt and authenticate new firmware for Hue lamps, using equipment costing a few hundred dollars, and combined it with a bug in the ZigBee Light Link Touchlink implementation to describe a worm that spreads lamp to lamp. One leaky key, shared across a product type, made every device of that type a target.</p>

<h3>Electromagnetic analysis</h3>

<p>The same attacks work on near-field EM probes instead of a shunt resistor. EM is often more practical on a finished board — no need to cut the supply trace — and can localise leakage to one part of the die.</p>

<h2>Fault injection</h2>

<h3>The injection methods</h3>

<ul>
  <li><strong>Voltage glitching</strong> — briefly pull the core supply down (or up) so that a register latches a wrong value or an instruction is skipped. The usual rig shorts the supply to ground through a MOSFET for a very short, precisely timed window, often after removing decoupling capacitors so the glitch is not filtered out. Cheapest and most widely published.</li>
  <li><strong>Clock glitching</strong> — insert an abnormally short clock cycle so the critical path does not settle. Only works when the attacker controls the clock — an external oscillator input, not an internal RC oscillator or PLL.</li>
  <li><strong>Electromagnetic fault injection (EMFI)</strong> — a pulsed coil above the die. No electrical connection needed and spatially selective; more expensive and less repeatable than voltage glitching.</li>
  <li><strong>Optical / laser</strong> — highest precision and highest cost; requires decapsulation.</li>
</ul>

<p>The fault models people report are, roughly: an instruction skipped, an instruction corrupted into another, a load returning a wrong value (often all-zeros or all-ones), and a comparison or branch going the wrong way. You do not need to know which happened to exploit it — you only need the security check to come out wrong.</p>

<h3>What fault injection has defeated on MCUs — published cases</h3>

<ul>
  <li><strong>STM32F0 readout protection.</strong> Obermaier and Tatschner, <a href="https://www.usenix.org/conference/woot17/workshop-program/presentation/obermaier"><em>Shedding too much Light on a Microcontroller's Firmware Protection</em></a> (USENIX WOOT 2017), reported three weaknesses with low-cost equipment: "cold-boot stepping" to extract protected data, a security downgrade in which UV-C light alters the option bytes (optical fault injection), and a debug-interface race condition for iterative firmware extraction.</li>
  <li><strong>Hardware wallets on STM32.</strong> The <a href="https://media.ccc.de/v/35c3-9563-wallet_fail">wallet.fail</a> talk at 35C3 (Roth, Datko and Nedospasov, December 2018) showed voltage glitching at boot downgrading the STM32's readout protection from RDP level 2 to level 1, after which SRAM could be read over SWD; the Trezor One uses an STM32F205.</li>
  <li><strong>nRF52 APPROTECT.</strong> LimitedResults' 2020 research, presented at Black Hat Europe 2020 as <a href="https://i.blackhat.com/eu-20/Wednesday/eu-20-LimitedResults-Debug-Resurrection-On-nRF52-Series.pdf"><em>Debug Resurrection on nRF52 Series</em></a>, glitched the supply during boot to re-enable the debug interface. It is recorded as <a href="https://nvd.nist.gov/vuln/detail/CVE-2020-27211">CVE-2020-27211</a>: "The flash read-out protection (APPROTECT) can be bypassed by injecting a fault during the boot phase."</li>
  <li><strong>ESP32 secure boot and eFuse keys.</strong> <a href="https://nvd.nist.gov/vuln/detail/CVE-2019-15894">CVE-2019-15894</a>: fault injection bypasses the Secure Boot digest check at startup; Espressif's <a href="https://www.espressif.com/en/news/Espressif_Security_Advisory_Concerning_Fault_Injection_and_Secure_Boot">advisory</a> credits Riscure analysts, with independent disclosure by LimitedResults. <a href="https://nvd.nist.gov/vuln/detail/CVE-2019-17391">CVE-2019-17391</a>: a power-supply glitch shortly after reset reads read-protected eFuses, including flash-encryption and secure-boot keys — reported by LimitedResults (<a href="https://www.espressif.com/en/news/Security_Advisory_Concerning_Fault_Injection_and_eFuse_Protections">advisory</a>).</li>
  <li><strong>Optimising the glitch.</strong> Bozzato, Focardi and Palmarini, <a href="https://tches.iacr.org/index.php/TCHES/article/view/7390"><em>Shaping the Glitch: Optimizing Voltage Fault Injection Attacks</em></a> (IACR TCHES 2019, issue 2), generated arbitrary glitch waveforms with cheap, off-the-shelf hardware and demonstrated firmware extraction on six microcontrollers from STMicroelectronics, Texas Instruments and Renesas.</li>
  <li><strong>Bootloaders.</strong> Van den Herrewegen, Oswald, Garcia and Temeiza, <a href="https://doi.org/10.46586/tches.v2021.i1.56-81"><em>Fill your Boots: Enhanced Embedded Bootloader Exploits via Fault Injection and Binary Analysis</em></a> (IACR TCHES 2021, issue 1), paired binary analysis with voltage glitching against bootloaders on NXP LPC, STM8 and Renesas 78K0 parts, including a multi-glitch attack on STM8.</li>
</ul>

<p>The pattern across all of them: a single, decisive check — "is the debug port locked?", "is the signature valid?" — executed once at a predictable time after reset. That is exactly what a glitch is good at.</p>

<h2>Open tooling: ChipWhisperer</h2>

<p><a href="https://www.newae.com/chipwhisperer">ChipWhisperer</a>, from NewAE Technology, is the open platform most people learn on. It was introduced by O'Flynn and Chen in <a href="https://doi.org/10.1007/978-3-319-10175-0_17"><em>ChipWhisperer: An Open-Source Platform for Hardware Embedded Security Research</em></a> (COSADE 2014). The <a href="https://chipwhisperer.readthedocs.io/en/latest/">documentation</a> covers the capture/glitch hardware (ChipWhisperer-Nano, -Lite, -Husky and -Pro), and NewAE's ChipSHOUTER is a separate electromagnetic fault injection tool; the software is an open-source Python package with Jupyter tutorials.</p>

<p>The shape of a voltage-glitch sweep in its Python API looks like this — the parameters are the point of the exercise, so they are named, not filled in:</p>

<pre><code class="language-python">import chipwhisperer as cw

scope = cw.scope()
target = cw.target(scope)
scope.default_setup()

scope.glitch.clk_src = "clkgen"        # glitch timing derived from target clock
scope.glitch.output = "glitch_only"
scope.glitch.trigger_src = "ext_single"
scope.io.glitch_lp = True              # low-power MOSFET crowbar on VCC

for width in WIDTH_RANGE:              # your sweep, per target
    for offset in OFFSET_RANGE:
        for ext_offset in EXT_OFFSET_RANGE:
            scope.glitch.width = width
            scope.glitch.offset = offset
            scope.glitch.ext_offset = ext_offset
            reset_target(scope)
            scope.arm()
            result = run_check(target)  # e.g. read back a protected value
            log(width, offset, ext_offset, result)
</code></pre>

<p>The attribute names are from the ChipWhisperer source (<code>ChipWhispererGlitch.py</code>). They differ by hardware — for example, the <code>"clkgen"</code> glitch clock source is not available on Husky — so check the documentation for your model and software version.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Your bench run. The target (part number and board), what you glitched (a password loop, an RDP check, a signature-check branch), the rig (ChipWhisperer model or custom; which supply rail; decoupling removed or not), and a photo. The parameter region where you observed faults and the outcome counts from your own log — successes, resets, no-effect — exactly as recorded, with the number of attempts. A screenshot of the result plot. If you did not get a successful glitch, say so; that is useful data too.</blockquote>

<blockquote class="fill-me"><strong>‹FILL›</strong> — If you ran CPA: the target, the number of traces captured, and the trace count at which the correct key byte became distinguishable in your run, with the correlation plot. Your numbers only.</blockquote>

<h2>Firmware countermeasures</h2>

<p>None of these make a device immune. Each one raises the number of faults an attacker must land, or the precision they need, or the number of traces they must collect. Stack them.</p>

<h3>1. Never decide on a single boolean</h3>

<p>A glitch that zeroes a register, or skips a compare, turns <code>if (!ok) fail();</code> into a pass. Use values with large Hamming distance from each other and from 0 and all-ones, so that a stuck-at fault produces an invalid value rather than the success value:</p>

<pre><code class="language-c">typedef enum {
    SEC_FAIL = 0x5AA5C33Cu,   /* neither all-zeros nor all-ones   */
    SEC_OK   = 0xA55A3CC3u,   /* bitwise complement of SEC_FAIL   */
} sec_result_t;
</code></pre>

<h3>2. Check twice, differently, and fail closed</h3>

<pre><code class="language-c">volatile sec_result_t r1 = verify_signature(img);
random_delay();
volatile sec_result_t r2 = verify_signature(img);   /* recompute, do not copy */

if (r1 != SEC_OK)  { fault_response(); }
if (r2 != SEC_OK)  { fault_response(); }
if (r1 != r2)      { fault_response(); }
/* reach here only if every check passed */
boot(img);
</code></pre>

<p>The <code>volatile</code> keeps the compiler from merging the checks; inspect the disassembly anyway, because optimisers are good at removing exactly the redundancy you added. <code>fault_response()</code> must not return: lock the device, wipe keys if your threat model justifies it, or reset with a counter that escalates after repeated failures. An attacker sweeping glitch parameters needs thousands of attempts; a device that permanently locks after a handful of detected faults is a very different target.</p>

<h3>3. Confirm the control flow actually happened</h3>

<p>Skipping the call to <code>verify_signature()</code> entirely defeats both checks above. Count the steps that must have run and check the count before acting:</p>

<pre><code class="language-c">volatile uint32_t flow = 0;
flow += STEP_HASH;      hash_image(img);
flow += STEP_VERIFY;    r1 = verify_signature(img);
flow += STEP_ROLLBACK;  check_rollback(img);
if (flow != (STEP_HASH + STEP_VERIFY + STEP_ROLLBACK)) fault_response();
</code></pre>

<h3>4. Randomise timing</h3>

<p>Glitching needs a repeatable delay from a trigger — reset release, a UART byte — to the instruction under attack. A random delay seeded from a hardware TRNG before the decisive checks makes every attempt land at a different point. It does not prevent a glitch; it divides the success rate.</p>

<h3>5. Constant-time comparison and crypto</h3>

<pre><code class="language-c">int ct_equal(const uint8_t *a, const uint8_t *b, size_t n)
{
    uint8_t diff = 0;
    for (size_t i = 0; i &lt; n; i++)
        diff |= a[i] ^ b[i];
    return diff == 0;      /* same time whatever the position of a mismatch */
}
</code></pre>

<p>For anything beyond comparisons, use a maintained crypto library or the MCU's hardware engine rather than your own AES. If power analysis is in your threat model, read the part's documentation for what side-channel protection the engine actually claims — many hardware accelerators are fast, not masked.</p>

<h3>6. Use what the bootloader already has</h3>

<p>MCUboot has a fault-injection hardening option (FIH) with selectable profiles (<code>MCUBOOT_FIH_PROFILE_LOW</code>, <code>_MEDIUM</code>, <code>_HIGH</code>), and Trusted Firmware-M has a matching <code>TFM_FIH_PROFILE</code> build option. If you use either, turn it on rather than reinventing it; see <a href="/posts/secure-boot-isnt-just-turn-it-on/">the secure-boot post's MCUboot section</a> and <a href="/posts/trustzone-m-tf-m-firmware/">TrustZone-M and TF-M</a>.</p>

<h3>7. Use the hardware</h3>

<ul>
  <li>Enable the brown-out detector at its strictest usable threshold, and any dedicated glitch, clock or tamper detectors the part offers.</li>
  <li>Run from an internal oscillator for security-critical code if the part allows it; that takes clock glitching off the table.</li>
  <li>Choose parts that claim — and have had independently evaluated — resistance to physical attacks when the asset justifies it, such as secure elements.</li>
  <li>Never rely on readout protection to keep a secret that unlocks the fleet. Per-device keys mean one extracted device is one compromised device.</li>
</ul>

<h2>Where this lands for compliance</h2>

<p>The EU Cyber Resilience Act does not mention glitching. It requires a risk assessment and protections proportionate to it, including for confidentiality and integrity of stored data. For a product where physical access is plausible and the stored secret matters — a fleet-wide key, a payment credential, the only thing between a buyer and a counterfeit clone — "we enabled RDP" is not a risk assessment. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA overview</a> covers how that assessment is structured.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Your judgement call from real products: where you have drawn the line between "physical attacks are in scope" and "out of scope", and what made the difference (asset value, field access, fleet key versus per-device key). One paragraph.</blockquote>

<h2>Related</h2>

<ul>
  <li><a href="/posts/reading-jtag-output-locked-out/">Reading JTAG output when you are locked out</a> — what a protected debug port tells you</li>
  <li><a href="/posts/binwalk-firmware-extraction/">Binwalk firmware extraction</a> — what happens once the image is out</li>
  <li><a href="/posts/trustzone-m-tf-m-firmware/">TrustZone-M and TF-M</a> — isolation for the keys glitching goes after</li>
  <li><a href="/posts/secure-boot-isnt-just-turn-it-on/">Secure boot is a chain, not a switch</a></li>
</ul>
`;
