// v3.C — fundamentals: crystal oscillators (oscillator hub). Primary keyword: "crystal oscillator".
// Secondaries: "oscillator circuit", "crystal load capacitance", "pierce oscillator",
// "gain margin crystal", "clock security system".
// Sources fetched 2027-01-01: ST AN2867 Rev 25 "Guidelines for oscillator design on STM8AF/AL/S
// and STM32 MCUs/MPUs" (Oct 2026); Microchip AN826 "Crystal Oscillator Basics and Crystal
// Selection for rfPIC and PICmicro Devices" (DS00826A); ST RM0090 Rev 23 (STM32F4 RCC chapter:
// HSE/HSI/LSE, CSS, RCC_CR/RCC_CIR bits, memory map); SiTime SiT8008 datasheet Rev 1.11;
// Murata CERALOCK tolerance comparison page; ChipWhisperer scope API docs (glitch.output).
// Derived (calc script): Fp shift vs CL for the AN2867 Table 2 crystal, gmcrit values,
// ppm -> seconds/day. C example compiled with gcc -Wall -Wextra -std=c11 -c: no warnings.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "crystal-oscillator",
  title: "Crystal Oscillator: Load Caps, Gain Margin and ppm",
  excerpt:
    "How an MCU crystal oscillator works: the quartz model, load capacitors with stray capacitance, gain margin, drive level, ppm drift and STM32 CSS.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Why does my crystal run a little fast or slow even though it is a 10 ppm part?",
      a: "The ppm rating holds only at the load capacitance the crystal was specified for. If the two capacitors plus PCB and pin stray capacitance add up to a different CL, the crystal is pulled off frequency. With the AN2867 example crystal, moving CL from 10 pF to 15 pF shifts the frequency by roughly -210 ppm (derived), far more than the 10 ppm tolerance.",
    },
    {
      q: "Can I just use 22 pF capacitors on every crystal?",
      a: "Only if the arithmetic works out. CL = CL1·CL2/(CL1+CL2) + Cs, so two 22 pF capacitors with 5 pF of stray give 16 pF. That is right for a 16 pF crystal and wrong for a 6 pF, 8 pF or 12.5 pF one. Compute the pair from the crystal's CL and an estimate of Cs, then trim on real boards.",
    },
    {
      q: "What gain margin do STM32 oscillators need?",
      a: "ST's AN2867 recommends gm/gmcrit above 5, and for parts that specify Gm_crit_max instead, that the crystal's gmcrit stays below it (Gm_crit_max = gm/5). Measured as a safety factor, the ratio of negative resistance to ESR should be at least 5 for HSE and at least 3 for LSE.",
    },
    {
      q: "Do I need the series resistor on OSC_OUT?",
      a: "Only if the crystal is overdriven. AN2867 says to add RExt when the power dissipated in the crystal exceeds the manufacturer's maximum drive level, and to leave it at 0 Ω otherwise. It starts at the reactance of CL2 (1326 Ω at 8 MHz with 15 pF), and the gain margin must be rechecked with RExt added to ESR. For the 32 kHz oscillator, AN2867 does not recommend one.",
    },
    {
      q: "Is the internal RC oscillator good enough for UART?",
      a: "Often, at room temperature. The STM32F4 HSI is factory-calibrated to 1% at 25 °C, but voltage and temperature move it further. That leaves little margin against a UART's total tolerance budget, and none for an RTC, where 1% is about 14 minutes a day. RF links are tighter still: AN826 says 30 ppm or better is generally required.",
    },
    {
      q: "Does the STM32 clock security system stop clock-glitching attacks?",
      a: "Not by itself. The CSS detects that the HSE has failed, switches SYSCLK to the internal HSI and raises an NMI. That catches an attacker stopping or removing the external clock. ST does not document it as a detector for single malformed clock edges, so treat it as one layer alongside running security-critical code from the internal oscillator and software fault hardening.",
    },
  ],
};

export const body = `
<p><strong>A crystal oscillator is an amplifier plus a quartz resonator wired in a positive feedback loop, so that the loop only has enough gain and the right phase at the crystal's resonant frequency.</strong> In a microcontroller the amplifier is an inverter inside the chip, and the crystal sits between the OSC_IN and OSC_OUT pins with a capacitor from each pin to ground. That circuit is a Pierce oscillator. Two numbers decide whether it works: the <em>load capacitance</em> the crystal sees, which sets how accurate the frequency is, and the <em>gain margin</em>, which decides whether it starts at all.</p>

<p>This page is the hub for oscillators on this site. It covers the quartz equivalent circuit, series and parallel resonance, how to compute the two load capacitors including stray capacitance, gain margin and negative resistance, drive level, start-up time, what ppm accuracy means in baud-rate error and clock drift, how a crystal compares with MEMS, ceramic and RC oscillators, and what STM32's HSE, LSE and clock security system do. The discrete LC version of the same idea, with the frequency derivation, is on the <a href="/posts/colpitts-oscillator/">Colpitts oscillator</a> page.</p>

<h2>What is inside the crystal: the motional RLC and C0</h2>

<p>Quartz is piezoelectric: an electric field bends it, and bending it produces a voltage. Near one resonance, a crystal behaves like the circuit in ST's <a href="https://www.st.com/resource/en/application_note/an2867-oscillator-design-guide-for-stm8afals-stm32-mcus-and-mpus-stmicroelectronics.pdf">AN2867 oscillator design guide</a> (Rev 25) and Microchip's <a href="https://ww1.microchip.com/downloads/en/AppNotes/00826a.pdf">AN826</a>. A series <em>motional arm</em> sits in parallel with a shunt capacitance:</p>

<ul>
  <li><strong>Lm</strong> (motional inductance) models the vibrating mass of the quartz.</li>
  <li><strong>Cm</strong> (motional capacitance) models its elasticity. AN826 puts it in the femtofarad range.</li>
  <li><strong>Rm</strong> (motional resistance) models the losses.</li>
  <li><strong>C0</strong> is the shunt capacitance of the electrodes and holder. AN826 gives 3 to 7 pF as the usual range.</li>
</ul>

<p>The motional values are extreme compared with any discrete LC circuit. AN2867's example 8 MHz crystal has Rm = 8 Ω, Lm = 14.7 mH, Cm = 0.027 pF and C0 = 5.57 pF. That extremeness is where the Q comes from. AN826 puts standard crystals at a Q of 20,000 to 200,000, against roughly 200 for a good LC tank. A very high Q means a very steep phase-versus-frequency slope, so the loop can only close at the resonant frequency.</p>

<h2>Series vs parallel resonance</h2>

<p>The model has two zero-phase points. The formulas are from AN2867:</p>

<pre><code>Fs = 1 / (2π·√(Lm·Cm))                 series resonance: impedance minimum
Fa = Fs·√(1 + Cm/C0)                   anti-resonance: impedance maximum
Fp = Fs·(1 + Cm / (2·(C0 + CL)))       load (parallel) frequency with CL across it</code></pre>

<p>Between Fs and Fa the crystal looks <em>inductive</em>, and that is the region where an MCU oscillator runs. The inductive crystal resonates with the load capacitance around it. For the Table 2 crystal, AN2867 computes Fs = 7,988,768 Hz and Fa = 8,008,102 Hz, and shows that the crystal oscillates at 7,995,695 Hz with a 10 pF load. The consequence is in the third formula: <strong>the frequency depends on CL</strong>. That is why crystal datasheets specify the load capacitance at which the marked frequency holds.</p>

<p>"Series" and "parallel" crystals are not built differently. AN826 says the two are manufactured exactly alike. A parallel-resonant crystal is simply calibrated to hit its marked frequency with a stated CL across it, around 100 ppm above series resonance. A series-resonant crystal is specified with no load and is meant for circuits with no reactive parts in the loop. MCU oscillators use parallel-resonant crystals, so you must buy one with a stated CL and then build a circuit that presents that CL.</p>

<h2>Computing the two load capacitors, including stray capacitance</h2>

<p>The crystal sees CL1 and CL2 in series through ground, plus the stray capacitance of the pins and traces. AN2867 section 3.3 and AN826 give the same equation:</p>

<pre><code>CL = (CL1 · CL2) / (CL1 + CL2) + Cs

With CL1 = CL2:   CL1 = CL2 = 2 · (CL − Cs)</code></pre>

<p>Cs is the sum of the OSC_IN/OSC_OUT pin capacitance and the PCB capacitance. AN826 suggests assuming 2 to 5 pF. AN2867's worked example uses CL = 15 pF and Cs = 5 pF, which gives CL1 = CL2 = 20 pF. Applying the same formula, a 12.5 pF crystal with 5 pF of stray needs two 15 pF capacitors, and an 8 pF crystal with 3 pF of stray needs two 10 pF capacitors.</p>

<p>The formula gives a starting point. AN2867's selection procedure (section 4.2) calls the calculated values approximations, and its loop for finishing the job goes like this. Measure the frequency on the real board. If it is slow, decrease both capacitors; if it is fast, increase them. Repeat until it matches. Larger capacitors pull the frequency down toward Fs, which is AN826's point too. Use C0G/NP0 capacitors so the load does not drift with temperature.</p>

<h3>Pullability: how many ppm a picofarad costs</h3>

<p>How hard CL errors hit depends on the crystal's <em>pullability</em>, which AN2867 and AN826 both give as:</p>

<pre><code>Pullability (ppm/pF) = Cm · 10^6 / (2 · (C0 + CL)^2)      (capacitances in pF)</code></pre>

<p>AN2867's example uses a 45 ppm/pF crystal loaded with two 7 pF, ±5% C0G capacitors. Their series contribution to CL moves by ±0.175 pF, which shifts the frequency by about 7.8 ppm, about 0.7 s/day for an RTC. A higher CL means lower pullability, which is why AN2867 recommends CL ≥ 6 pF for a low-drift 32.768 kHz design, with 7 pF as the compromise between drift and power. AN2867's PPM budget (Step 5 of section 4.2) is the crystal's own tolerance plus the CL deviation times pullability, before temperature effects.</p>

<h2>Inside the MCU: the Pierce oscillator</h2>

<p>AN2867 section 3.1 describes the circuit every STM32 uses and notes that "Pierce oscillators are variants of Colpitts oscillators". It has these parts:</p>

<ul>
  <li>An <strong>inverter</strong> used as an amplifier. It supplies 180° of phase shift.</li>
  <li>An internal <strong>feedback resistor RF</strong> that biases the inverter at Vout = Vin, in its linear region. AN2867 gives typical values of 10 to 25 MΩ at 32.768 kHz and 1 to 5 MΩ at 10 MHz.</li>
  <li>The <strong>crystal</strong>, together with <strong>CL1 and CL2</strong>, which forms a π network supplying the other 180°.</li>
  <li>An optional external <strong>RExt</strong> on OSC_OUT to limit drive.</li>
</ul>

<p>AN826 adds the reason this topology is popular. With large shunt capacitances to ground on both sides of the crystal, stray reactances and bias resistors appear across CL1 and CL2 rather than across the crystal, so the frequency is relatively insensitive to them.</p>

<p>If your clock is already a logic-level signal, for example from a MEMS oscillator or another chip, the inverter is not used. On STM32F4 you set <code>HSEBYP</code> and <code>HSEON</code> in <code>RCC_CR</code>, drive OSC_IN with a roughly 50% duty-cycle clock, and leave OSC_OUT Hi-Z (<a href="https://www.st.com/resource/en/reference_manual/rm0090-stm32f405415-stm32f407417-stm32f427437-and-stm32f429439-advanced-armbased-32bit-mcus-stmicroelectronics.pdf">RM0090</a> §6.2.1).</p>

<h2>Gain margin and negative resistance: will it start?</h2>

<p>AN2867 models the loop as an active branch (the amplifier) feeding a passive branch (the crystal, the capacitors and the parasitics). To sustain oscillation, the amplifier's transconductance must equal the loss of the passive branch. To <em>start</em> reliably from noise, it must be several times larger. The minimum transconductance the passive part needs is:</p>

<pre><code>gmcrit = 4 · ESR · (2π·F)^2 · (C0 + CL)^2

gain margin = gm / gmcrit        (AN2867: must be > 5)</code></pre>

<p>AN2867's worked example uses an STM32F1 HSE with gm = 25 mA/V and an 8 MHz Fox crystal with C0 = 7 pF, CL = 10 pF and ESR = 80 Ω. That gives gmcrit ≈ 0.23 mA/V and a gain margin of about 107. Newer parts specify <strong>Gm_crit_max</strong> instead, and the crystal's gmcrit must be below it. For the STM32G0 HSE that limit is 1.5 mA/V, and the conversion is Gm_crit_max = gm/5.</p>

<p>The formula shows what hurts. Gain margin falls with the <em>square</em> of CL and C0 and linearly with ESR. Small crystal packages have higher ESR, as both AN826 and AN2867 point out, so a small crystal with a large CL is the classic combination that fails to start.</p>

<p>The bench check is the <strong>safety factor</strong> (AN2867 §3.8). Put a resistor RADD in series with the crystal and increase it until the oscillator no longer starts. That value is the oscillator's negative resistance, and Sf = (RADD + ESR)/ESR. AN2867 rates HSE as safe at Sf ≥ 5 and LSE as safe at Sf ≥ 3. The margin is there because ESR changes with ageing, moisture and temperature, and gm changes with supply voltage and temperature. A board that starts on the bench with a gain margin of 2 can fail at a corner of the operating range.</p>

<h2>Drive level: don't overdrive the quartz</h2>

<p>Drive level is the power dissipated in the crystal, DL = ESR × IQ², with IQ the RMS crystal current (AN2867 §3.5). Both app notes warn about exceeding the manufacturer's maximum. AN2867 says it can damage the crystal or shorten its life. AN826 lists excessive ageing, frequency shift and quartz fracture.</p>

<p>There are two ways to measure it. One is a current probe on a crystal lead. The other, from AN2867 §3.5.2, measures Vpp at CL1 with a probe of 1 pF or less and computes IQ = 2πF × VRMS × Ctot, where Ctot = CL1 + Cs/2 + Cprobe. For the LSE, AN2867 recommends a 0.1 pF probe because the 32 kHz loop is so sensitive to loading.</p>

<p>If DL is too high, add RExt. AN2867 starts it at the reactance of CL2, RExt = 1/(2πF·CL2), which is 1326 Ω at 8 MHz with 15 pF. Adjust it with a potentiometer on the board, then <em>recompute gmcrit with ESR + RExt</em>. Too large an RExt and the oscillator stops starting. RExt also forms a low-pass filter with CL2, which helps keep the oscillator on the fundamental rather than an overtone.</p>

<h2>Start-up time</h2>

<p>Start-up time is the time for oscillation to build from noise to a stable amplitude. AN2867 §3.6 gives typical figures: a few milliseconds for a crystal of a few MHz, and 1 to 5 s for a 32.768 kHz crystal. A higher Q makes start-up slower, so ceramic resonators start faster than quartz. Higher frequency makes it faster. A poorly dimensioned gain margin, caused by CL1/CL2 too small or too large or by ESR too high, is the usual cause of slow or failed starts.</p>

<p>STM32 hides most of this behind ready flags. The clock is not released until <code>HSERDY</code> or <code>LSERDY</code> is set (RM0090 §6.2.1, §6.2.4). Firmware that waits on those flags without a timeout will hang on a board whose crystal never starts, so give the wait a timeout and fall back to the internal oscillator.</p>

<h2>What ppm means: baud error and RTC drift</h2>

<p>One ppm is a fractional frequency error of 10⁻⁶. Converted to time (derived):</p>

<table>
  <thead><tr><th>Frequency error</th><th>Drift per day</th><th>Drift per 30 days</th><th>Drift per year</th></tr></thead>
  <tbody>
    <tr><td>10 ppm</td><td>0.86 s</td><td>26 s</td><td>5.3 min</td></tr>
    <tr><td>20 ppm</td><td>1.73 s</td><td>52 s</td><td>10.5 min</td></tr>
    <tr><td>50 ppm</td><td>4.32 s</td><td>130 s</td><td>26.3 min</td></tr>
    <tr><td>1% (10,000 ppm)</td><td>14.4 min</td><td>7.2 h</td><td>3.65 days</td></tr>
  </tbody>
</table>

<p>The arithmetic is 86,400 s/day × error. So 20 ppm × 86,400 = 1.728 s/day. For an RTC clocked from the LSE, a crystal's ppm rating is directly visible as clock error, and AN2867's pullability example (7.8 ppm from capacitor tolerance alone) shows why the load capacitors matter as much as the crystal.</p>

<p>For a UART the picture is different. The receiver resynchronises on every start bit, so what matters is the combined error of both ends against a tolerance measured in percent. The per-frame budget is worked through on the <a href="/posts/uart-explained/">UART explained</a> page. Any crystal (tens of ppm, i.e. a few thousandths of a percent) is negligible there. The internal RC oscillator is not: the STM32F4 HSI is calibrated to 1% at 25 °C and moves further with voltage and temperature, which is why UART problems that appear only hot or cold usually point at an RC clock.</p>

<h2>Crystal vs MEMS vs ceramic resonator vs RC oscillator</h2>

<p>All accuracy figures below come from the cited documents. They are examples from those parts, not category limits.</p>

<table>
  <thead><tr><th>Source</th><th>Accuracy (from the cited document)</th><th>Start-up</th><th>External parts</th><th>Notes</th></tr></thead>
  <tbody>
    <tr><td>Quartz crystal + MCU Pierce</td><td>AN826: 50–100 ppm can do for a frequency-insensitive MCU application; RF generally needs 30 ppm or better. RM0090: LSE crystals "typically a few tens of ppm"</td><td>AN2867: few ms (MHz), 1–5 s (32.768 kHz)</td><td>Crystal + CL1/CL2 (+ RExt)</td><td>Accuracy depends on getting CL right</td></tr>
    <tr><td>MEMS oscillator (<a href="https://www.sitime.com/sites/default/files/mature-datasheets/SiT8008-datasheet.pdf">SiTime SiT8008</a>)</td><td>±20, ±25 or ±50 ppm, <em>including</em> initial tolerance, first-year ageing, temperature, supply and load</td><td>5 ms max</td><td>None; it drives OSC_IN in bypass mode</td><td>AN2867: compatible with all STM32 except F1 and L1</td></tr>
    <tr><td>Ceramic resonator (<a href="https://www.murata.com/en-global/products/timingdevice/ceralock/overview/nem/comparison">Murata CERALOCK</a>)</td><td>±0.5% initial tolerance for standard parts; tighter "tight tolerance" versions exist</td><td>Faster than quartz (lower Q, per AN2867)</td><td>Resonator + caps (AN2867 lists CL1 = CL2 = 33 pF for an 8 MHz part)</td><td>Cheap; fine for an MCU core clock</td></tr>
    <tr><td>Internal RC (STM32F4 HSI, 16 MHz)</td><td>Factory-calibrated to 1% at 25 °C (RM0090 §6.2.2), trimmable via HSITRIM</td><td>Faster than HSE</td><td>None</td><td>Drifts with voltage and temperature</td></tr>
  </tbody>
</table>

<p>Be careful how you compare these. The MEMS figure covers the full operating range. Crystal tolerances are usually quoted at 25 °C, with temperature stability specified separately; AN826 treats them as two distinct specifications. Compare like with like from the datasheets you are actually buying from.</p>

<h2>HSE, LSE and the clock security system on STM32</h2>

<p>On STM32F4 (RM0090 chapter 6), the clock sources are:</p>

<ul>
  <li><strong>HSE</strong>: an external crystal or ceramic resonator, or an external clock in bypass mode. It is enabled with <code>HSEON</code> (bit 16 of <code>RCC_CR</code>), and stability is reported by <code>HSERDY</code> (bit 17).</li>
  <li><strong>HSI</strong>: the internal 16 MHz RC, which is the system clock after reset. It also serves as the backup if the HSE fails.</li>
  <li><strong>LSE</strong>: a 32.768 kHz crystal for the RTC. It lives in the backup domain, so the RTC keeps running from VBAT when VDD is off. It is enabled with <code>LSEON</code> in <code>RCC_BDCR</code>.</li>
  <li><strong>LSI</strong>: an internal RC of about 32 kHz for the independent watchdog and auto-wakeup. RM0090 notes its large process deviation.</li>
</ul>

<p>The LSE oscillators vary more between families than most people expect. AN2867 Table 5 lists Gm_crit_max as low as 0.56 µA/V for first-generation STM32F4 parts (F401/405/407/…), and some families have several configurable drive levels. On STM32F0/F3, high drive mode must only be used with 12.5 pF crystals, or the loop saturates and start-up fails.</p>

<p>The <strong>clock security system</strong> (RM0090 §6.2.7) is enabled by software with <code>CSSON</code>, bit 19 of <code>RCC_CR</code>. Once the HSE has started, a clock detector watches it. On a failure, the hardware:</p>

<ol>
  <li>disables the HSE, and the PLL too if it was clocked from the HSE and used as SYSCLK;</li>
  <li>switches SYSCLK to the HSI;</li>
  <li>sends a clock-failure event to the break inputs of the advanced-control timers TIM1 and TIM8;</li>
  <li>sets <code>CSSF</code> (bit 7 of <code>RCC_CIR</code>) and raises the CSS interrupt, which is wired to the NMI.</li>
</ol>

<p>The NMI keeps re-entering until software clears the flag by writing <code>CSSC</code> (bit 23 of <code>RCC_CIR</code>). RM0090 calls this out explicitly. A minimal bare-metal version, using the RCC base address 0x4002 3800 and the register offsets from RM0090 (0x00 for RCC_CR, 0x0C for RCC_CIR):</p>

<pre><code>#include &lt;stdint.h&gt;

#define RCC_BASE   0x40023800u                         /* RM0090 memory map */
#define RCC_CR     (*(volatile uint32_t *)(RCC_BASE + 0x00u))
#define RCC_CIR    (*(volatile uint32_t *)(RCC_BASE + 0x0Cu))

#define RCC_CR_CSSON   (1u &lt;&lt; 19)   /* clock security system enable */
#define RCC_CIR_CSSF   (1u &lt;&lt; 7)    /* set by hardware on HSE failure */
#define RCC_CIR_CSSC   (1u &lt;&lt; 23)   /* write 1 to clear CSSF */

volatile uint32_t hse_fail_count;

void clock_security_enable(void)
{
    RCC_CR |= RCC_CR_CSSON;   /* detector arms itself once HSE is ready */
}

void NMI_Handler(void)
{
    if (RCC_CIR &amp; RCC_CIR_CSSF) {
        RCC_CIR |= RCC_CIR_CSSC;  /* otherwise the NMI re-enters forever */
        hse_fail_count++;         /* SYSCLK is now HSI; log, go safe */
    }
}</code></pre>

<p>After a CSS event, everything derived from the PLL changes frequency: UART baud rates, timer periods, USB. The handler should therefore move the system into a defined degraded state and not simply carry on. The register-access idioms are covered in <a href="/posts/bit-masking-in-c/">bit masking in C</a>.</p>

<h2>Worked examples</h2>

<h3>1. Sizing load capacitors for an 8 MHz HSE</h3>

<p>Crystal: 8 MHz, CL = 10 pF. Stray capacitance estimated at 5 pF. From the formula, CL1 = CL2 = 2 × (10 − 5) = 10 pF. Check the gain margin with AN2867's Fox-crystal numbers (C0 = 7 pF, ESR = 80 Ω): gmcrit ≈ 0.23 mA/V, which is comfortably under an F1's gm of 25 mA/V. Then measure the frequency on built boards and adjust both capacitors in the same direction until it matches.</p>

<h3>2. Failure: ignoring stray capacitance pulls the clock off frequency</h3>

<p>The same 10 pF crystal, but the designer uses CL1 = CL2 = 2 × CL = 20 pF and forgets Cs. The crystal now sees 20·20/40 + 5 = 15 pF. Plugging AN2867's Table 2 motional parameters into the Fp formula shows how far that moves the frequency. Recomputed from those parameters, Fp at CL = 10 pF is 7,995,690 Hz (AN2867 rounds to 7,995,695) and at 15 pF is 7,994,007 Hz, a shift of about <strong>−211 ppm</strong> (derived). A UART would not notice. An RTC with the same error would lose about 18 s/day (derived). An RF link that multiplies the crystal up, the case AN826 discusses, could land outside its regulatory channel.</p>

<h3>3. Failure: a 32 kHz crystal that starts on the bench but not in the field</h3>

<p>The part is an STM32F407, whose LSE is first-generation F4 with a Gm_crit_max of 0.56 µA/V (AN2867 Table 5). The designer picks a 1.2 × 1.0 mm 32.768 kHz crystal with ESR = 90 kΩ, C0 = 1.5 pF and CL = 7 pF. Then gmcrit = 4 × 90 kΩ × (2π × 32,768)² × (8.5 pF)² ≈ 1.10 µA/V, matching the value in AN2867 Table 7. That is twice the limit. The gain margin against the part's minimum gm of 2.8 µA/V is about 2.5, not 5.</p>

<p>AN2867 warns that in exactly this situation "the oscillation can start when designing and testing the final application, but this does not guarantee that the oscillation starts in operating conditions." The units that fail are those at a temperature or supply corner, or with crystals from the high end of the ESR spread. The fix is a crystal Table 7 lists as compatible with F4, such as an 80 kΩ, 4 pF part with gmcrit ≈ 0.41 µA/V, or a different MCU family with a configurable LSE drive.</p>

<h2>Layout and production checklist</h2>

<ul>
  <li>Place the crystal and capacitors as close as possible to the OSC pins, surround them with a ground guard ring, and put a local ground plane underneath. Keep high-speed signals away. Do not ground a metal crystal can to the oscillator ground (AN2867 §7.1).</li>
  <li>Give the MCU a clean supply with proper <a href="/posts/decoupling-capacitors/">decoupling capacitors</a>; AN2867 names supply noise as a source of oscillator instability.</li>
  <li>Apply conformal coating over the LSE area in humid environments. AN2867 notes that leakage can lengthen start-up or stop it entirely, and that flux residue should be cleaned.</li>
  <li>Don't toggle PC13 (for example as RTC_OUT) while relying on the LSE: AN2867 §7.4 says OSC32_IN is sensitive to PC13 activity. Remap RTC_OUT if the part allows.</li>
  <li>Prototype with the exact crystal, capacitors and layout that will go to production, as AN2867's conclusion recommends.</li>
  <li>Measure the safety factor with RADD, and test start-up across the full temperature and voltage range, not only at room temperature.</li>
</ul>

<h2>Security angle: the clock is an attack input</h2>

<p>Whoever controls a chip's clock controls when its flip-flops capture data. An abnormally short clock cycle can make a register latch before its input has settled, the setup-time violation explained on the <a href="/posts/latch-vs-flip-flop/">latch vs flip-flop</a> page. That is the basis of <strong>clock glitching</strong>, one of the fault-injection techniques covered in <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching and side-channel attacks</a>.</p>

<p>Tooling makes it routine. The <a href="https://chipwhisperer.readthedocs.io/en/latest/scope-api.html">ChipWhisperer scope API</a> generates clock glitches by combining glitch pulses with the target's clock (<code>clock_xor</code> or <code>clock_or</code>) and feeding the result to the target.</p>

<p>Two parts of this page matter for that threat:</p>

<ul>
  <li><strong>HSE bypass is a clean injection point.</strong> A board that feeds OSC_IN from an external clock source hands an attacker a logic-level input that is trivially replaced. A crystal is harder to drive cleanly, but it is still external. Security-critical steps, such as readout-protection checks, secure boot verification and key handling, are better run while the core is clocked from the internal HSI.</li>
  <li><strong>CSS detects loss of clock, not a glitch.</strong> RM0090 documents the CSS as detecting an HSE <em>failure</em> and switching to HSI. That catches an attacker who stops or removes the external clock to force a fallback or stall the chip. ST does not document it as a detector for individual malformed edges. Enable it, log the event and treat it as a tamper signal, but pair it with the software fault hardening described on the glitching page.</li>
</ul>

<h2>Related pages</h2>

<ul>
  <li><a href="/posts/colpitts-oscillator/">Colpitts oscillator</a>: the discrete LC version, the frequency derivation, and how Pierce relates to it.</li>
  <li><a href="/posts/uart-explained/">UART explained</a>: the baud-rate tolerance budget that the oscillator feeds into.</li>
  <li><a href="/posts/decoupling-capacitors/">Decoupling capacitors</a>: supply noise is an oscillator problem too.</li>
  <li><a href="/posts/latch-vs-flip-flop/">Latch vs flip-flop</a>: setup time, and why a short clock cycle corrupts state.</li>
  <li><a href="/posts/voltage-glitching-side-channel-attacks/">Voltage glitching and side-channel attacks</a>: clock and voltage fault injection against MCUs.</li>
</ul>
`;
