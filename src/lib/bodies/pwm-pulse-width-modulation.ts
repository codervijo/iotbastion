// v3.C — fundamentals: PWM (pulse width modulation). Primary keyword: "pwm pulse width modulation".
// Secondaries: "pwm".
// Sources fetched 2027-01-01: ST RM0090 Rev 23 (STM32F4 reference manual: RCC clock tree,
// TIM1/TIM8 §17.3.7 PWM input, §17.3.10 PWM mode, §17.3.11 dead time, §17.3.12 break,
// §17.4 registers CR1/CR2/CCMR1/CCER/BDTR); TI SPRAA88A "Using PWM Output as a
// Digital-to-Analog Converter on a TMS320F280x"; TI SLVAES8 "How to Reduce Audible Noise in
// Stepper Motors"; TI SSZTAY6 "LED Brightness Adjustment: High-frequency PWM Dimming";
// TI SLUA931 "Get the Most Power from a Half-Bridge with High-Frequency Controllable Precision
// Dead Time"; Wikipedia "Lightness" (CIE 1976 L*).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "pwm-pulse-width-modulation",
  title: "PWM (Pulse Width Modulation): Duty, Resolution, Dead Time",
  excerpt:
    "How PWM works on a real timer: duty cycle, frequency vs resolution, RC filtering into a DAC, LED and motor drive, dead time, break input, glitches.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "What PWM frequency should I use?",
      a: "It depends on the load. For LED dimming, TI recommends going above 2 kHz, because 100 Hz to 2 kHz can be perceived and cause eye strain or banding on cameras. For motors, anything below 20 kHz sits in the audible band; TI's stepper-noise note suggests 30 kHz to 50 kHz, since higher frequencies add switching loss. For a filtered PWM DAC, a higher frequency makes the filter's job easier but costs duty-cycle resolution.",
    },
    {
      q: "How many bits of resolution does my PWM have?",
      a: "log2 of the number of timer counts per period. Counts per period = timer clock / (prescaler + 1) / PWM frequency for an edge-aligned up-counter. At 168 MHz and 20 kHz that is 8,400 counts, just over 13 bits. Center-aligned mode halves it, because the counter counts up and then down within one period.",
    },
    {
      q: "Why does my PWM output glitch when I change the duty cycle?",
      a: "Usually the compare register is being written without preload. On STM32 timers, with OCxPE = 0 a new CCRx value 'is taken in account immediately', so a write in the middle of a period can cut a pulse short or add a second pulse. Set OCxPE (and ARPE for the period) so new values load at the next update event.",
    },
    {
      q: "What is the difference between PWM mode 1 and PWM mode 2?",
      a: "They are inverses. On an STM32 timer counting up, PWM mode 1 (OCxM = 110) makes the channel active while CNT < CCRx; PWM mode 2 (OCxM = 111) makes it inactive while CNT < CCRx. The output polarity bit CCxP can invert either one again at the pin.",
    },
    {
      q: "Is a 50% duty cycle half as bright on an LED?",
      a: "Half the light, not half the perceived brightness. Light output follows duty cycle, but perceived lightness is roughly a cube root of luminance: on the CIE 1976 L* scale, mid-grey (L* = 50) is about 18% relative luminance. Dimming code therefore maps a perceptual brightness value to duty through a lookup table.",
    },
    {
      q: "Can PWM replace a DAC?",
      a: "For slow signals, yes: low-pass filter the PWM and the output is the duty cycle times the high level. The filter sets a trade-off between ripple and bandwidth, and the duty-cycle step sets resolution. TI's SPRAA88A walks through this and buffers the filter output with a voltage follower.",
    },
  ],
};

export const body = `
<p><strong>PWM (pulse width modulation) controls the average power or voltage delivered to a load by switching a digital output fully on and fully off at a fixed frequency and varying the fraction of each period it spends on — the duty cycle.</strong> A 3.3 V output at 25% duty averages 0.825 V; a motor, a heater or an LED integrates the pulses, and an RC filter turns them into an analog voltage. In a microcontroller, a hardware timer generates PWM: a counter sets the frequency, a compare register sets the duty cycle, and the CPU only touches it to change the setting.</p>

<p>This page works through PWM on a real timer (the STM32F4's advanced-control TIM1), derives the frequency-versus-resolution trade-off, filters PWM into a DAC, covers LED, motor and half-bridge loads including dead time, measures PWM with input capture, and ends with the three failures that show up on the bench: a frequency that is too low, a duty-cycle glitch, and shoot-through.</p>

<h2>Duty cycle, frequency and average voltage</h2>

<p>A PWM signal has two independent parameters:</p>

<ul>
  <li><strong>Frequency</strong> f = 1/T, where T is the period. It is fixed for a given application and chosen for the load.</li>
  <li><strong>Duty cycle</strong> D = t<sub>on</sub>/T, from 0 (always off) to 1 (always on). This is the control variable.</li>
</ul>

<p>TI's application report <a href="https://www.ti.com/lit/an/spraa88a/spraa88a.pdf">SPRAA88A</a> gives the reason the average works: a PWM signal decomposes into a DC component plus a zero-average square wave, and from its Fourier series the DC component A<sub>0</sub> = K·p, "the PWM amplitude multiplied by the PWM duty cycle". Everything else is harmonics "at integer multiples of the PWM carrier frequency". A load or filter that responds slowly compared with the period sees mostly the DC term, so V<sub>avg</sub> = D × V<sub>high</sub>. The harmonics are what a filter must remove — or what a motor turns into noise if they are in the audible band.</p>

<p>The output is still digital: the switch is either fully on or fully off. That is why PWM is efficient when driving power loads through a transistor — a switch that is fully on or fully off dissipates little, unlike a linear pass element that drops the difference. How to size the transistor for this is covered in <a href="/posts/mosfet-as-a-switch/">using a MOSFET as a switch</a>, including when the gate charge becomes the limit at higher PWM frequencies.</p>

<p>Two common specialisations get their own pages: <em>Arduino PWM</em> (what <code>analogWrite</code> does on AVR and ESP32 timers) and <em>servo PWM</em>, where the information is the pulse width itself rather than the duty cycle. Both reuse the timer mechanics below.</p>

<h2>How a timer generates PWM: ARR, CCR and PWM modes</h2>

<p>The STM32F4 reference manual <a href="https://www.st.com/resource/en/reference_manual/rm0090-stm32f405415-stm32f407417-stm32f427437-and-stm32f429439-advanced-armbased-32bit-mcus-stmicroelectronics.pdf">RM0090</a> (Rev 23) describes PWM mode in one sentence: it generates "a signal with a frequency determined by the value of the TIMx_ARR register and a duty cycle determined by the value of the TIMx_CCRx register." The pieces:</p>

<ul>
  <li><strong>Prescaler (PSC)</strong> divides the timer clock: "The counter clock frequency (CK_CNT) is equal to f<sub>CK_PSC</sub> / (PSC[15:0] + 1)."</li>
  <li><strong>Counter (CNT) and auto-reload (ARR).</strong> In upcounting mode "the counter counts from 0 to the auto-reload value (content of the TIMx_ARR register), then restarts from 0". One period is therefore ARR + 1 counter ticks. TIM1 and TIM8 have a 16-bit counter, so ARR is at most 65535.</li>
  <li><strong>Compare (CCRx).</strong> In PWM mode the timer continuously compares CNT with CCRx. Writing <code>110</code> to the OCxM bits selects <strong>PWM mode 1</strong>: in upcounting, the channel "is active as long as TIMx_CNT &lt; TIMx_CCR1 else inactive". <code>111</code> selects <strong>PWM mode 2</strong>, the inverse.</li>
</ul>

<p>In PWM mode 1 the output is active for CCRx ticks out of ARR + 1, so <strong>D = CCRx / (ARR + 1)</strong> (derived from the two quoted rules). The manual covers the ends: if CCRx is greater than ARR, the reference "is held at '1'"; if CCRx is 0 it "is held at '0'". Its Figure 118 shows the waveforms for ARR = 8 with CCRx = 4, 8, greater than 8, and 0.</p>

<h3>Edge-aligned vs center-aligned</h3>

<p>The CMS bits in TIMx_CR1 select the alignment. <code>00</code> is edge-aligned: the counter counts up (or down) and every pulse starts at the same edge of the period. Any other value selects center-aligned mode, where "the counter counts from 0 to the auto-reload value (content of the TIMx_ARR register) – 1, generates a counter overflow event, then counts from the auto-reload value down to 1 and generates a counter underflow event." One period is then 2 × ARR ticks, and each pulse is symmetric about the middle of the period. The cost is half the resolution at the same frequency. The manual warns that "It is not allowed to switch from edge-aligned mode to center-aligned mode as long as the counter is enabled (CEN=1)".</p>

<h3>Preload: why new values wait for the update event</h3>

<p>CCRx and ARR each have a preload (buffer) register and a shadow (active) register. RM0090 says that in PWM mode "The corresponding preload register must be enabled by setting the OCxPE bit in the TIMx_CCMRx register, and eventually the auto-reload preload register ... by setting the ARPE bit in the TIMx_CR1 register." With OCxPE = 1, "TIMx_CCR1 preload value is loaded in the active register at each update event". Because nothing reaches the shadow registers until an update event, the manual adds that "before starting the counter, the user must initialize all the registers by setting the UG bit in the TIMx_EGR register." Skipping preload is the root of the glitch in the failure cases below.</p>

<h2>Frequency vs resolution: the trade-off, derived</h2>

<p>The number of distinct duty-cycle steps is the number of counter ticks in one period. Fewer ticks per period means a higher frequency and coarser duty steps:</p>

<p><strong>counts per period = f<sub>timer</sub> / ((PSC + 1) × f<sub>PWM</sub>)</strong> (edge-aligned), and <strong>resolution in bits = log<sub>2</sub>(counts)</strong>.</p>

<p>SPRAA88A makes the same point for a TI C2000 device: 100 kHz PWM from a 100 MHz clock gives "1000 clock counts per cycle", which "equates to just less than 10-bit resolution", and halving the PWM frequency halves the step size.</p>

<p><strong>Timer clock on an STM32F407.</strong> RM0090 gives the STM32F405/407 limits: "The maximum frequency of the AHB domain is 168 MHz. The maximum allowed frequency of the high-speed APB2 domain is 84 MHz." TIM1 is on APB2 (its enable bit is in RCC_APB2ENR), and the timer clock rule is: if the APB prescaler is 1, the timers run at the APB frequency; "Otherwise, they are set to twice (×2) the frequency of the APB domain". At full speed the APB2 prescaler must be 2 (168 → 84 MHz), so TIM1's clock is 2 × 84 = <strong>168 MHz</strong> (derived).</p>

<table>
  <thead><tr><th>Target (TIM1 at 168 MHz)</th><th>Mode</th><th>PSC</th><th>ARR</th><th>Counts per period</th><th>Resolution (derived)</th></tr></thead>
  <tbody>
    <tr><td>20 kHz motor drive</td><td>Edge-aligned</td><td>0</td><td>8399</td><td>8,400</td><td>13.04 bits</td></tr>
    <tr><td>20 kHz motor drive</td><td>Center-aligned</td><td>0</td><td>4200</td><td>2 × 4200 = 8,400 ticks; 4,200 duty steps</td><td>12.04 bits</td></tr>
    <tr><td>1 kHz LED dimming</td><td>Edge-aligned</td><td>2</td><td>55999</td><td>56,000 (168 MHz / 3 = 56 MHz)</td><td>15.77 bits</td></tr>
    <tr><td>200 kHz PWM DAC</td><td>Edge-aligned</td><td>0</td><td>839</td><td>840</td><td>9.71 bits</td></tr>
  </tbody>
</table>

<p>The 1 kHz row shows why the prescaler exists: 168 MHz / 1 kHz = 168,000 counts, which does not fit a 16-bit ARR, so PSC = 2 divides the clock by 3 first. For 25% duty on the 20 kHz edge-aligned row, CCR1 = 0.25 × 8400 = 2100.</p>

<h2>PWM as a DAC: RC filtering and ripple</h2>

<p>Filtering PWM leaves the DC term D × V<sub>high</sub>. SPRAA88A frames the design: "Use a filter with too low a cut-off frequency, and DAC bandwidth suffers. Use a filter with too high a cut-off frequency or with slow stop-band rolloff, and DAC resolution suffers." The simplest filter is a single RC with time constant τ = RC and bandwidth 1/RC rad/s; its stop-band rolloff is "a sluggish 20 dB/decade". A second-order filter gives 40 dB/decade.</p>

<p><strong>Ripple of a first-order RC, derived.</strong> When τ is much longer than the PWM period T, the capacitor voltage barely moves from V<sub>avg</sub> = D·V within a period. During the on-time the resistor carries about (V − D·V)/R, for a time D·T, so the capacitor voltage rises by:</p>

<p><strong>ΔV<sub>p-p</sub> ≈ V · D(1 − D) · T / (RC)</strong></p>

<p>It is worst at D = 0.5, where D(1 − D) = 0.25.</p>

<h3>Worked example 1: a 3.3 V PWM DAC at 20 kHz</h3>

<ul>
  <li>TIM1 at 168 MHz, 20 kHz edge-aligned: 8,400 counts, so one duty step is 3.3 V / 8400 = 0.39 mV (derived).</li>
  <li>RC filter with R = 10 kΩ and C = 1 µF: τ = 10 ms, −3 dB bandwidth 1/(2π × 10 ms) ≈ 15.9 Hz.</li>
  <li>Ripple at 50% duty: 3.3 V × 0.25 × 50 µs / 10 ms ≈ <strong>4.1 mV peak to peak</strong> — about ten duty steps.</li>
  <li>Settling after a step to within one duty step (1/8400 of the change) takes ln(8400) ≈ 9.0 time constants ≈ 90 ms.</li>
</ul>

<p>Conclusion: with a first-order filter, ripple, not timer resolution, limits this DAC to roughly 10 useful bits, and the bandwidth is under 16 Hz. Each fix has a cost, as SPRAA88A says: raising the PWM frequency shrinks ripple but costs counts, a lower cutoff costs bandwidth, and a higher-order filter costs parts. For a setpoint or a bias voltage this is often fine. The filter's output impedance is R, so anything that draws current from it shifts the voltage; SPRAA88A puts a voltage follower after the filter, which is the <a href="/posts/op-amp-buffer/">op amp buffer</a> circuit.</p>

<h2>Driving loads: MOSFETs, LEDs and motors</h2>

<p>A GPIO pin cannot supply load current, so PWM drives a transistor, and the transistor switches the load. The low-side N-channel MOSFET is the default; the <a href="/posts/mosfet-as-a-switch/">MOSFET switch page</a> covers gate resistor, pull-down, conduction loss, gate charge against PWM period, and the flyback diode an inductive load needs.</p>

<h3>LEDs: flicker and perceptual brightness</h3>

<p>TI's article <a href="https://www.ti.com/lit/pdf/ssztay6">SSZTAY6</a> explains why PWM dimming is used: it switches the LED "at a frequency above 100Hz" without changing the current during the on-time, so "LED color is preserved". It also gives the limit: "Low-frequency dimming is in the 100Hz to 2kH range, making it perceptible by humans (subtly) and inducing eye strain or fatigue", with banding on cameras and a stroboscopic effect on moving objects, and it concludes "you should set the PWM dimming frequency higher than 2kHz."</p>

<p>Light output follows duty cycle, but perceived brightness does not. The CIE 1976 lightness scale (<a href="https://en.wikipedia.org/wiki/Lightness">L*</a>) is roughly a cube root of relative luminance; an approximately 18% grey "has a lightness value of 50", halfway between black and white. A linear duty ramp therefore looks as though it jumps quickly at the low end and barely changes at the top. Dimming code maps a perceptual level to duty through a lookup table, and that mapping needs fine duty steps near zero — one more reason to keep enough counts per period.</p>

<h3>Motors: keep the PWM out of the audible band</h3>

<p>TI's note on stepper noise, <a href="https://www.ti.com/lit/pdf/slvaes8">SLVAES8</a>, states that "Human audible frequency range is generally considered as 20Hz to 20kHz, but the human ear is most sensitive to frequencies between 2kHz and 15kHz", and that if the PWM frequency "falls within the audible band, it manifests itself as a whine". It also warns that higher PWM frequency "leads to higher switching losses" and suggests "between 30kHz and 50kHz" for that class of driver. Magnetic and mechanical noise from the motor itself is a separate source that PWM frequency does not fix.</p>

<h2>Half-bridges and dead time</h2>

<p>A half-bridge stacks a high-side and a low-side switch between supply and ground, with the load on the midpoint. Driving it needs two complementary PWM signals, and they must never both be on. TI's <a href="https://www.ti.com/lit/pdf/slua931">SLUA931</a> states the rule: "To prevent the high-side and low-side FETs from turning on simultaneously, dead time is employed between each switching transition when both FETs are turned off. An improper dead time can create shoot-through and short the supply to ground".</p>

<p>STM32 advanced-control timers generate the pair in hardware. RM0090 §17.3.11: TIM1 and TIM8 "can output two complementary signals" OCx and OCxN, and the dead time "has to be adjust[ed] depending on the devices connected to the outputs and their characteristics (intrinsic delays of level-shifters, delays due to power switches...)". OCx follows the reference with its rising edge delayed; OCxN is the inverse, also with its rising edge delayed. One DTG[7:0] field in TIMx_BDTR sets the delay for all channels:</p>

<ul>
  <li>DTG[7:5] = 0xx: DT = DTG[7:0] × t<sub>DTS</sub></li>
  <li>DTG[7:5] = 10x: DT = (64 + DTG[5:0]) × 2 × t<sub>DTS</sub></li>
  <li>DTG[7:5] = 110: DT = (32 + DTG[4:0]) × 8 × t<sub>DTS</sub></li>
  <li>DTG[7:5] = 111: DT = (32 + DTG[4:0]) × 16 × t<sub>DTS</sub></li>
</ul>

<p>t<sub>DTS</sub> comes from the CKD bits in TIMx_CR1: <code>00</code> gives t<sub>DTS</sub> = t<sub>CK_INT</sub>, <code>01</code> twice that, <code>10</code> four times. If the dead time is longer than a pulse, the manual notes, "the corresponding pulse is not generated".</p>

<h3>Worked example 2: 500 ns dead time at 168 MHz</h3>

<p>With CKD = 00, t<sub>DTS</sub> = 1/168 MHz ≈ 5.95 ns. 500 ns / 5.95 ns = 84 ticks, which fits the first range (up to 127). DTG = 84 = <code>0x54</code> gives 84 × 5.95 ns = 500 ns (derived). The value to aim for comes from the power stage, not the timer: RM0090 names the inputs as the delays of level shifters and power switches, which are in the gate driver and MOSFET data sheets. The encoder below rounds up, so the programmed dead time is never shorter than requested:</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;

/* Encode a dead time, in tDTS ticks, into DTG[7:0] (RM0090, TIMx_BDTR).
   Rounds up. Returns -1 if longer than the largest encodable value. */
int dtg_encode(uint32_t ticks)
{
    if (ticks &lt;= 127u)
        return (int)ticks;                                  /* 0xx: x1  */
    if (ticks &lt;= (64u + 63u) * 2u)
        return (int)(0x80u | ((ticks + 1u) / 2u - 64u));    /* 10x: x2  */
    if (ticks &lt;= (32u + 31u) * 8u)
        return (int)(0xC0u | ((ticks + 7u) / 8u - 32u));    /* 110: x8  */
    if (ticks &lt;= (32u + 31u) * 16u)
        return (int)(0xE0u | ((ticks + 15u) / 16u - 32u));  /* 111: x16 */
    return -1;
}</code></pre>

<p>Compiled with <code>gcc -Wall -Wextra -std=c11</code> without warnings; decoding its output with the four formulas above returns 84 → 84, 129 → 130, 255 → 256, 505 → 512 and 1008 → 1008 ticks, and 1009 returns −1.</p>

<h2>Safe output state: the break input</h2>

<p>A PWM output that drives a power stage needs a defined state when something goes wrong, and it should not depend on firmware still running. TIM1 and TIM8 have a <strong>break</strong> function for this (RM0090 §17.3.12). The break source "can be either the break input pin or a clock failure event, generated by the Clock Security System (CSS)". When the selected level appears on the break input:</p>

<ul>
  <li>"The MOE bit is cleared asynchronously, putting the outputs in inactive state, idle state or in reset state (selected by the OSSI bit). This feature functions even if the MCU oscillator is off."</li>
  <li>"Each output channel is driven with the level programmed in the OISx bit in the TIMx_CR2 register as soon as MOE=0."</li>
  <li>With complementary outputs, "OCx and OCxN cannot be driven to their active level together."</li>
</ul>

<p>Unless AOE is set, MOE "remains low until it is written to '1' again. In this case, it can be used for security and the break input can be connected to an alarm from power drivers, thermal sensors or any security components." Because the input acts on level, MOE cannot be set while break is still asserted.</p>

<p>The same block guards against firmware itself. The LOCK bits in TIMx_BDTR "offer a write protection against software errors": level 1 freezes the dead time, idle levels and break configuration; level 3 adds the PWM mode and preload bits. "The LOCK bits can be written only once after the reset." A stray pointer write or a compromised task then cannot remove dead time or disable the break input without a reset. Proving that path — comparator to BKIN to outputs off — is a hardware test, not a code review; the <a href="/posts/hardware-in-the-loop-testing/">hardware-in-the-loop testing</a> page builds a rig that injects an over-current on BKIN and checks the outputs.</p>

<p>A minimal TIM1 channel 1 setup with complementary outputs, preload, idle-low on break and the break input enabled, using RM0090 bit positions (GPIO alternate-function and RCC clock enable omitted; <code>TIM_TypeDef</code> is the register struct from ST's CMSIS device header):</p>

<pre><code class="language-c">#define CR1_CEN          (1u &lt;&lt; 0)
#define CR1_ARPE         (1u &lt;&lt; 7)
#define EGR_UG           (1u &lt;&lt; 0)
#define CCMR1_OC1PE      (1u &lt;&lt; 3)
#define CCMR1_OC1M_PWM1  (6u &lt;&lt; 4)    /* OC1M = 110: PWM mode 1 */
#define CCER_CC1E        (1u &lt;&lt; 0)
#define CCER_CC1NE       (1u &lt;&lt; 2)
#define BDTR_OSSI        (1u &lt;&lt; 10)
#define BDTR_OSSR        (1u &lt;&lt; 11)
#define BDTR_BKE         (1u &lt;&lt; 12)   /* BKP (bit 13) = 0: BRK active low */
#define BDTR_MOE         (1u &lt;&lt; 15)

void tim1_pwm_start(TIM_TypeDef *t, uint16_t psc, uint16_t arr,
                    uint16_t ccr, uint8_t dtg)
{
    t-&gt;CR1   = 0;                              /* stopped, edge-aligned */
    t-&gt;PSC   = psc;
    t-&gt;ARR   = arr;
    t-&gt;CCR1  = ccr;
    t-&gt;CCMR1 = CCMR1_OC1M_PWM1 | CCMR1_OC1PE;  /* CC1S = 00: output */
    t-&gt;CCER  = CCER_CC1E | CCER_CC1NE;         /* OC1 and OC1N */
    t-&gt;CR2   = 0;                              /* OIS1 = OIS1N = 0: idle low */
    t-&gt;BDTR  = BDTR_OSSI | BDTR_OSSR | BDTR_BKE | dtg;
    t-&gt;CR1   = CR1_ARPE;
    t-&gt;EGR   = EGR_UG;                         /* preloads -&gt; shadows */
    t-&gt;BDTR |= BDTR_MOE;                       /* outputs on */
    t-&gt;CR1  |= CR1_CEN;
}</code></pre>

<p>Called as <code>tim1_pwm_start(TIM1, 0, 8399, 2100, 84)</code> it gives 20 kHz, 25% duty and 500 ns dead time at 168 MHz. The snippet was compile-checked with gcc against a stub of the register struct, not run on hardware. OSSI = 1 keeps the pins driven at their idle level after a break instead of releasing them, so the idle level — not a floating gate — decides what the power stage sees. RM0090 also notes that writes to BKE and BKP take one APB clock cycle to become effective.</p>

<h2>Measuring PWM: input capture in PWM input mode</h2>

<p>Timers also measure PWM — from a sensor with a PWM output, a fan tachometer, or to check your own output. RM0090 §17.3.7 describes PWM input mode, "a particular case of input capture mode" in which two capture channels watch the same pin on opposite edges and the rising edge resets the counter. Its procedure for measuring "the period (in TIMx_CCR1 register) and the duty cycle (in TIMx_CCR2 register)" of a signal on TI1:</p>

<ol>
  <li>CC1S = 01 in TIMx_CCMR1 (TI1 to IC1); CC1P = CC1NP = 0 (rising edge).</li>
  <li>CC2S = 10 in TIMx_CCMR1 (TI1 to IC2); CC2P = 1, CC2NP = 0 (falling edge).</li>
  <li>TS = 101 in TIMx_SMCR (trigger TI1FP1); SMS = 100 (slave reset mode).</li>
  <li>CC1E = CC2E = 1 in TIMx_CCER.</li>
</ol>

<p>CCR1 then holds the period and CCR2 the high time, both in counter ticks, so duty = CCR2 / CCR1 and frequency = CK_CNT / CCR1 (derived). The measurement range follows from the prescaler: at 168 MHz with PSC = 0, a 16-bit counter wraps after 65,536 ticks, so signals slower than about 2.56 kHz need a larger prescaler. If the capture results feed a control loop, read them from the capture interrupt and keep that handler short; the rules are in <a href="/posts/interrupt-service-routine/">writing an interrupt service routine</a>.</p>

<h2>Failure cases</h2>

<h3>Worked example 3 (failure): duty-cycle glitch from writing CCR without preload</h3>

<p>Setup: 20 kHz edge-aligned PWM mode 1, ARR = 8399, CCR1 = 2000, OC1PE = 0. A control loop raises the duty by writing CCR1 = 5000 from a task that is not synchronised to the timer.</p>

<p>With OC1PE = 0, RM0090 says the new value "is taken in account immediately". Suppose the write lands when CNT = 3000. The output went low at CNT = 2000. Now CNT &lt; CCR1 again, so the output goes high at 3000 and low at 5000. That period contains two pulses — 2000 ticks, a 1000-tick gap, then another 2000 ticks — instead of one clean pulse. The opposite write (5000 down to 2000 while CNT = 3000) cuts the current pulse short at 3000. On an LED this shows as an occasional flicker; on a power stage it is one period with the wrong energy delivered, at a moment the control loop did not choose. The fix is OC1PE = 1 and ARPE = 1, so new values wait for the update event, plus a UG write before starting the counter. If the loop must run once per period, trigger it from the update interrupt (UIE) and write CCR1 there.</p>

<h3>Too-low frequency: flicker and whine</h3>

<p>A PWM frequency chosen for resolution alone can land inside a perception band. An LED at a few hundred hertz sits in the 100 Hz–2 kHz range that SSZTAY6 says is "perceptible by humans (subtly)" and visible as banding on video. A motor PWM at 8 kHz — chosen to get more counts — sits in the 2–15 kHz band SLVAES8 identifies as where the ear is most sensitive. In both cases raise the frequency and recover resolution elsewhere: a faster timer clock, dithering the duty cycle over several periods, or, for LEDs, a higher-frequency dimming input on the driver.</p>

<h3>No dead time: shoot-through</h3>

<p>Driving a half-bridge from two independent PWM channels, or from complementary outputs with DTG = 0, lets the incoming switch turn on before the outgoing one has turned off. For that overlap the supply is shorted through both switches — the shoot-through SLUA931 describes, which "can heat up the FETs and decrease efficiency". The check on the bench is to look at both gate signals on a scope at the switching edge and confirm a gap at both transitions, at the worst-case temperature and gate-driver supply. In firmware, set the dead time in hardware (DTG), lock it (LOCK level 1 or above), and never build complementary signals from two separately timed channels.</p>

<h2>Practical checklist</h2>

<ul>
  <li>Pick the frequency from the load first (LED above 2 kHz, motor above 20 kHz, DAC from the filter), then compute counts = f<sub>timer</sub> / ((PSC + 1) × f<sub>PWM</sub>) and check the resolution is enough.</li>
  <li>Use PWM mode 1 with D = CCRx / (ARR + 1); use CCRx = 0 and CCRx &gt; ARR for hard 0% and 100%.</li>
  <li>Enable OCxPE and ARPE, write UG before CEN, and update duty from the update interrupt if timing matters.</li>
  <li>For a PWM DAC, compute ripple with ΔV ≈ V·D(1 − D)·T/RC, compare it with one duty step, and buffer the filter output.</li>
  <li>For half-bridges, use complementary outputs with DTG from the power-stage timing, rounded up.</li>
  <li>Wire the power stage's fault signal to BKIN, set OISx/OISxN and OSSI for a safe idle level, add pull-downs on gates, and set LOCK once the configuration is final.</li>
  <li>Test the break path and the dead time on hardware, not only in code review.</li>
</ul>
`;
