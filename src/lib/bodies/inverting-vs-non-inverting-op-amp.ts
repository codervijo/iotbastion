// v3.C — fundamentals: inverting and non-inverting op amp (op-amp cluster leaf).
// Primary keyword: "inverting and non inverting op amp". Secondaries: "non inverting op amp",
// "inverting op amp".
// Sources fetched 2027-01-01: Microchip MCP6001/1R/1U/2/4 datasheet DS20001733L (reference
// part for every device parameter: GBWP, AOL, VOS, IB, IOS, ZCM, VCMR, output swing, slew,
// noise-gain definition, PCB leakage); TI SLOA011B "Understanding Operational Amplifier
// Specifications"; TI SBOA092B "Handbook of Operational Amplifier Applications"; TI SLOA030A
// "Single-Supply Op Amp Design Techniques"; TI SBOA122 "Transimpedance Considerations for
// High-Speed Amplifiers" (noise-gain definition).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "inverting-vs-non-inverting-op-amp",
  title: "Inverting and Non-Inverting Op Amp: Gain and Bandwidth",
  excerpt:
    "Both gain equations derived from the ideal rules, why input impedance differs, noise gain vs signal gain, and worked MCP6002 examples into a 3.3 V ADC.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Can a non-inverting amplifier have a gain below 1?",
      a: "No. Its gain is 1 + RF/RG, which is 1 at minimum (the voltage follower) because resistors cannot be negative. To attenuate, either divide the signal down with resistors before a follower, or use an inverting stage with RF smaller than RG, which gives any gain magnitude you like, including below 1.",
    },
    {
      q: "Why does an inverting amplifier with gain −1 have the same bandwidth as a non-inverting amplifier with gain +2?",
      a: "Bandwidth is set by noise gain, not signal gain. Both circuits use equal RF and RG, so both feed back half the output (b = 1/2) and both have a noise gain of 2; the MCP6002 datasheet gives exactly this example, −1 V/V giving a noise gain of +2 V/V. With a dominant-pole op amp the closed-loop bandwidth is approximately GBW divided by noise gain, so both get GBW/2, 500 kHz for a 1 MHz part.",
    },
    {
      q: "Why is my single-supply inverting amplifier output stuck at 0 V?",
      a: "With the non-inverting input grounded, a positive input asks for a negative output, which a single positive supply cannot produce, so the output saturates at the lower rail. Tie the non-inverting input to a reference voltage instead; the output then swings around a level set by that reference, and the input pins sit at the reference rather than at ground.",
    },
    {
      q: "What resistor values should I use for an op amp gain stage?",
      a: "Kilohms to hundreds of kilohms is the usual range. Too low, and the feedback network loads the output, which costs output headroom and short-circuit-limited current (the MCP6002 gives ±23 mA typical at 5.5 V and ±6 mA at 1.8 V). Too high, and resistor noise, parasitic capacitance and PCB leakage take over; on a CMOS part like the MCP6002 the 1 pA typical bias current is rarely the limit at 25 °C. In an inverting stage, RG is also the input impedance the source has to drive.",
    },
    {
      q: "Does an inverting amplifier add a 180° phase shift?",
      a: "For a sine wave, inverting the polarity looks the same as a 180° shift, so yes at low frequency. Near the closed-loop bandwidth the op amp adds further phase lag of its own, in both configurations, because the loop gain is running out.",
    },
  ],
};

export const body = `
<p><strong>An inverting op amp applies the signal through RG to the inverting input and has a gain of −RF/RG; a non-inverting op amp applies the signal directly to the non-inverting input and has a gain of 1 + RF/RG.</strong> The inverting amplifier's input impedance is RG, because its inverting input is a virtual ground; the non-inverting amplifier's input impedance is very high, because the signal drives only an op amp input. With the same two resistors, both have the same noise gain, 1 + RF/RG, and therefore the same bandwidth, so an inverting gain of −1 is as fast as a non-inverting gain of +2, not as fast as a follower.</p>

<p>This page derives both gain equations from the two ideal op amp rules, then compares input impedance, noise gain and bandwidth. It works through single-supply biasing and resistor choice with numbers from one reference part, Microchip's <a href="https://ww1.microchip.com/downloads/en/DeviceDoc/MCP6001-1R-1U-2-4-1-MHz-Low-Power-Op-Amp-DS20001733L.pdf">MCP6001/2/4 (DS20001733L)</a>, a dual in the MCP6002, and ends with three sensor-into-ADC examples, one of them a failure. For the other op amp configurations, see the <a href="/posts/op-amp-circuits/">op amp circuits hub</a>.</p>

<h2>Inverting vs non-inverting op amp at a glance</h2>

<table>
  <thead>
    <tr><th></th><th>Inverting</th><th>Non-inverting</th></tr>
  </thead>
  <tbody>
    <tr><td>Signal applied to</td><td>Inverting input, through RG</td><td>Non-inverting input, directly</td></tr>
    <tr><td>Signal gain</td><td>−RF / RG</td><td>1 + RF / RG</td></tr>
    <tr><td>Possible gain magnitudes</td><td>Any, including below 1</td><td>1 or more</td></tr>
    <tr><td>Noise gain</td><td>1 + RF / RG</td><td>1 + RF / RG</td></tr>
    <tr><td>Input impedance</td><td>RG</td><td>Very high (op amp input)</td></tr>
    <tr><td>Input common-mode voltage</td><td>Fixed at the reference</td><td>Follows the signal</td></tr>
    <tr><td>Bandwidth (dominant-pole op amp)</td><td>GBW / (1 + RF/RG)</td><td>GBW / (1 + RF/RG)</td></tr>
  </tbody>
</table>

<h2>Deriving the inverting amplifier gain</h2>

<p>TI's <a href="https://www.ti.com/lit/an/sboa092b/sboa092b.pdf">Handbook of Operational Amplifier Applications (SBOA092B)</a> states the two rules used throughout:</p>

<ol>
  <li>No current flows into either input terminal of the ideal op amp.</li>
  <li>With negative feedback applied, the differential input voltage approaches zero.</li>
</ol>

<p>In the inverting amplifier the non-inverting input is grounded. By rule 2 the inverting input is also at 0 V, a virtual ground. The current through RG is therefore VIN/RG. By rule 1 none of it enters the op amp, so all of it flows on through RF, and the output must sit where that current produces a drop of VIN × RF/RG below the 0 V node:</p>

<pre><code>VIN / RG = (0 - VOUT) / RF
VOUT / VIN = -RF / RG</code></pre>

<p>TI's <a href="https://www.ti.com/lit/an/sloa011b/sloa011b.pdf">SLOA011B</a> reaches the same result by writing one node equation at the inverting input and setting the node voltage to zero. It also derives the version that keeps a finite open-loop gain a, with feedback factor b = RG/(RG + RF): the closed-loop gain is −((1 − b)/b) × 1/(1 + 1/(ab)), which reduces to −RF/RG as a goes to infinity. The general treatment, including gain error, is on the <a href="/posts/op-amp-gain-formula/">op amp gain formula</a> page.</p>

<h2>Deriving the non-inverting amplifier gain</h2>

<p>In the non-inverting amplifier the signal drives the non-inverting input, and RF and RG form a divider from the output to ground with its tap on the inverting input. By rule 1 the divider is unloaded, so the tap voltage is VOUT × RG/(RG + RF). By rule 2 that tap equals VIN:</p>

<pre><code>VIN = VOUT * RG / (RG + RF)
VOUT / VIN = (RG + RF) / RG = 1 + RF / RG</code></pre>

<p>SLOA011B writes this as A = 1/b with the same b = RG/(RG + RF), and with finite gain as A = (1/b) × 1/(1 + 1/(ab)). The MCP6002 datasheet's front-page typical application is this circuit, labelled Gain = 1 + R1/R2. Set RF = 0 or RG = ∞ and the gain is 1: the voltage follower, covered on <a href="/posts/op-amp-buffer/">op amp buffer</a>.</p>

<h2>Input impedance: RG versus very high</h2>

<p>The handbook states it plainly: in the inverting amplifier "the inverting input is at ground potential so the driving source effectively 'sees' RI as the input impedance". In the non-inverting amplifier no current flows into the input, so the ideal input impedance is infinite. For a real op amp the handbook shows that the closed-loop input impedance of a non-inverting stage is the op amp's own input impedance multiplied by the loop gain, while leakage limits what is achieved in practice. The MCP6002 datasheet gives a common-mode input impedance of 10^13 Ω in parallel with 6 pF. At that level, board leakage matters more than the op amp: the datasheet cites a typical 10^12 Ω between nearby traces.</p>

<p>This is the main practical reason to pick the non-inverting configuration: a sensor with a high source impedance, or a resistive divider, would be loaded by an inverting stage's RG. It is also the reason to pick the inverting one for summing, since each input then sees only its own resistor (see <a href="/posts/op-amp-circuits/">op amp circuits</a> for the summing and difference forms).</p>

<h2>Noise gain versus signal gain</h2>

<p><em>Signal gain</em> is what the signal experiences: −RF/RG or 1 + RF/RG. <em>Noise gain</em> is 1/b, the gain seen by a voltage source in series with the non-inverting input. TI's <a href="https://www.ti.com/lit/an/sboa122/sboa122.pdf">SBOA122</a> defines it as 1 + ZF/ZG and describes loop gain as the difference between the open-loop gain and the noise gain on a Bode plot. The MCP6002 datasheet puts it in one line: "For noninverting gains, GN and the signal gain are equal. For inverting gains, GN is 1+|Signal Gain| (e.g., -1 V/V gives GN = +2 V/V)."</p>

<p>So a −1 stage has a noise gain of 2, and a −10 stage a noise gain of 11. Noise gain matters for two reasons. It sets the loop gain, and so the bandwidth and gain accuracy. And it multiplies the op amp's input errors: input offset voltage appears at the output multiplied by the noise gain in both configurations, whatever the signal gain.</p>

<h2>Bandwidth = GBW / noise gain</h2>

<p>SLOA011B defines the gain-bandwidth product as GBW = AVD × f: above the dominant pole the open-loop gain falls in proportion to frequency, so a(f) ≈ GBW/(jf). Substituting that into the closed-loop expressions above (derived):</p>

<pre><code>Non-inverting:  A(f) = (1/b)        / (1 + 1/(a(f)*b))
Inverting:      A(f) = -((1-b)/b)   / (1 + 1/(a(f)*b))

1/(a(f)*b) = jf / (GBW * b)
|1/(a*b)| = 1  when  f = GBW * b = GBW / noise gain</code></pre>

<p>The denominator, the only frequency-dependent part, is identical in both expressions and depends only on b. So the −3 dB frequency is GBW × b in both cases, and b depends only on the resistors, not on where the signal enters.</p>

<p>Take RF = RG. The inverting stage has signal gain −1; the non-inverting stage has signal gain +2. Both have b = 1/2, noise gain 2, and with the MCP6002's 1.0 MHz typical GBWP a bandwidth of 1.0 MHz / 2 = 500 kHz (derived). The follower, with b = 1, gets the full 1 MHz. The handbook observes the same thing: the unity-gain inverter's bandwidth "is decreased by one octave (50%) from that of the voltage follower due to the voltage division effect of the input and feedback resistors". At high gain the difference disappears; the handbook's ×1000 inverting and non-inverting examples have essentially the same Bode plot. GBWP is a typical figure and the single-pole model is an approximation, so treat these bandwidths as estimates.</p>

<h2>Single-supply inverting amplifier: it needs a bias</h2>

<p>TI's <a href="https://www.ti.com/lit/an/sloa030a/sloa030a.pdf">SLOA030A</a> analyses what happens when an inverting amplifier with a grounded non-inverting input runs on a single positive supply: for any positive input the output "should be negative voltage", which it cannot produce, "so the output saturates at the lower power supply rail". Only negative inputs produce a useful output.</p>

<p>The fix is to tie the non-inverting input to a reference VREF between the rails. Applying the same two rules, the inverting input now sits at VREF, the current through RG is (VIN − VREF)/RG, and (derived):</p>

<pre><code>VOUT = VREF * (1 + RF/RG) - VIN * (RF/RG)</code></pre>

<p>The output now swings around VREF × (1 + RF/RG) instead of 0 V. Two consequences follow from the rules. The op amp's input pins sit at VREF whatever VIN does, so a source that swings below ground never drives an op amp pin negative. That matters even on the MCP6002, whose input range stops at VSS − 0.3 V and whose datasheet warns that "a significant amount of current can flow out of the inputs" below ground. And the source sees RG returned to VREF, not to ground, so it must tolerate a DC current of (VIN − VREF)/RG. The non-inverting stage on a single supply has the opposite problem: its reference is usually ground, but its inputs follow the signal, so the signal itself must stay inside the input common-mode range. On the MCP6002 it should also stay clear of the input-stage transition at VDD − 1.1 V, which the datasheet says to avoid in non-inverting gains for best linearity.</p>

<h2>Choosing resistor values</h2>

<p>The ratio sets the gain; the absolute value is a trade-off between three things.</p>

<ul>
  <li><strong>Output loading.</strong> In both circuits RF + RG (to ground or VREF) loads the output alongside the real load. The MCP6002's output swing is specified with a 10 kΩ load, and its headroom to each rail grows with output current (datasheet Figure 2-14). Short-circuit current is only ±6 mA typical at 1.8 V and ±23 mA at 5.5 V. A low-value feedback network spends output current and headroom that the real load needs.</li>
  <li><strong>Bias-current and leakage offset.</strong> Input bias current flows through the resistance each input sees; at the inverting input that is RF in parallel with RG. On the MCP6002, IB is ±1.0 pA typical at 25 °C, so even 1 MΩ gives about 1 µV (derived), but it rises to 19 pA at 85 °C and 1100 pA at 125 °C. The handbook's remedy for bipolar-input parts, "balancing the resistances from the two inputs to ground", still helps at high temperature, because the error then depends on the input offset current (±1.0 pA typical) rather than the full IB.</li>
  <li><strong>Noise, parasitics and source loading.</strong> The MCP6002 datasheet's filter section notes that as resistance increases "the noise generated also increases", and parasitic capacitance starts to shape the response. In an inverting stage, RG is also the input impedance, so it has to be large compared with the source impedance, or the source's impedance adds to RG and changes the gain.</li>
</ul>

<h2>Worked example 1: a 0–100 mV sensor into a 3.3 V ADC (non-inverting)</h2>

<p>Assume a sensor whose output spans 0 to 100 mV, referenced to ground, feeding a 12-bit MCU ADC with a 3.3 V reference (1 LSB = 3.3 V / 4096 ≈ 0.81 mV, derived). The amplifier is an MCP6002 on the same 3.3 V rail, so it cannot drive the ADC pin above its supply. The signal is unipolar and starts at ground, well inside the −0.3 V to 3.6 V input range and far below the 2.2 V input-stage transition, so a non-inverting stage referenced to ground fits.</p>

<ul>
  <li><strong>Gain.</strong> The MCP6002's open-loop gain is specified for outputs from 0.3 V to VDD − 0.3 V, which is 3.0 V here. RG = 10 kΩ and RF = 280 kΩ give 1 + 28 = 29, so 100 mV becomes 2.9 V, inside that window (derived).</li>
  <li><strong>Bottom of the range.</strong> Outputs below 0.3 V, sensor inputs below about 0.3 V / 29 ≈ 10 mV, fall outside the specified-gain region. The swing specification, 25 mV from the rail at 5.5 V and 10 kΩ, suggests the output keeps moving down to tens of millivolts, but with less accuracy (derived; the datasheet gives no 3.3 V swing figure).</li>
  <li><strong>Offset.</strong> VOS is ±4.5 mV maximum at 25 °C. Multiplied by the noise gain of 29, that is ±130 mV at the output, about ±162 LSB (derived). A negative offset also pins the output at its floor for the first few millivolts of sensor signal. This stage needs a calibration step or a lower-offset part.</li>
  <li><strong>Bias current.</strong> RF‖RG = 10 kΩ ‖ 280 kΩ ≈ 9.66 kΩ. At 1 pA that is about 10 nV at the input; even at 125 °C, 1100 pA gives 10.6 µV, or 0.31 mV at the output (derived). It is negligible next to offset.</li>
  <li><strong>Bandwidth and slew.</strong> GBWP / noise gain = 1.0 MHz / 29 ≈ 34 kHz. A 2.9 V step takes at least 2.9 V ÷ 0.6 V/µs ≈ 4.8 µs to slew (derived). The <a href="/posts/sar-adc-successive-approximation/">SAR ADC page</a> covers what the ADC input needs from its driver during sampling.</li>
</ul>

<p>Conclusion: topology, gain, bandwidth and swing are all fine for a slowly changing sensor. The DC error budget, dominated by VOS × 29, is what decides whether the MCP6002 is good enough.</p>

<h2>Worked example 2: a ±0.5 V signal into the same ADC (inverting with bias)</h2>

<p>Now the source swings from −0.5 V to +0.5 V around ground, and the ADC should see it centred at 1.65 V, mid-scale of 3.3 V. A non-inverting stage would put −0.5 V on an op amp pin, beyond the MCP6002's VSS − 0.3 V limit. An inverting stage with a bias keeps the pins at VREF.</p>

<ul>
  <li><strong>Gain.</strong> A ±1.0 V output swing needs |gain| = 2: RG = 10 kΩ, RF = 20 kΩ.</li>
  <li><strong>Reference.</strong> From VOUT = VREF × (1 + 2) − 2·VIN, a mid-scale output of 1.65 V at VIN = 0 requires VREF = 1.65 V / 3 = 0.55 V (derived). Deriving VREF from the ADC reference with a divider keeps the output centre proportional to the ADC's full scale; the second half of the MCP6002 can buffer that divider, the circuit the datasheet recommends for an unused amplifier.</li>
  <li><strong>Output range.</strong> VIN = +0.5 V gives 0.65 V; VIN = −0.5 V gives 2.65 V. Both are inside the 0.3 V to 3.0 V specified-gain window (derived).</li>
  <li><strong>Input pins.</strong> Both sit at 0.55 V, inside the common-mode range and below the 2.2 V transition, whatever the source does.</li>
  <li><strong>Input impedance and bandwidth.</strong> The source sees 10 kΩ returned to 0.55 V. Noise gain is 1 + 2 = 3, so bandwidth is 1.0 MHz / 3 ≈ 333 kHz (derived). The noise gain is 3 although the signal gain is −2.</li>
</ul>

<h2>Failure case: a non-inverting stage with the gain set too high</h2>

<p>A bridge sensor gives a few millivolts, and a single MCP6002 non-inverting stage is set to gain 1001 with RG = 1 kΩ and RF = 1 MΩ. The handbook's ×1000 example shows the same circuit. Working through the datasheet numbers (all derived):</p>

<ul>
  <li><strong>Bandwidth.</strong> 1.0 MHz / 1001 ≈ 1.0 kHz. A 1 kHz signal is already at the −3 dB point and is attenuated and phase-shifted.</li>
  <li><strong>Gain accuracy.</strong> The minimum DC open-loop gain is 88 dB, 25,119 V/V. The loop gain ab is then 25,119 / 1001 ≈ 25, so the 1/(1 + 1/(ab)) term is about 0.962, a gain error of about 3.8% even at DC.</li>
  <li><strong>Saturation.</strong> VOS of up to ±4.5 mV × 1001 ≈ ±4.5 V at the output. On a 3.3 V or 5 V supply, offset alone can drive the output to a rail before any signal arrives.</li>
</ul>

<p>The stage fails on all three counts. Splitting the gain between two stages of ×31 each (31 × 31 = 961) gives each stage about 1.0 MHz / 31 ≈ 32 kHz of bandwidth, but it does not fix offset: the first stage's VOS is still multiplied by the total gain. High-gain DC amplification needs a part with far lower offset than the MCP6002, or a topology that removes offset, such as AC coupling when the signal has no DC content. The handbook cites low-drift chopper-stabilised amplifiers for offset-critical integrators for the same reason.</p>

<h2>Which one to choose</h2>

<ul>
  <li><strong>Non-inverting</strong> when the source has high impedance, the gain is 1 or more, polarity must be preserved, and the signal fits inside the input common-mode range.</li>
  <li><strong>Inverting</strong> when you need gain below 1, summing of several inputs, a signal that swings below ground on a single supply, or input pins that stay at a fixed voltage, and the source can drive RG.</li>
  <li><strong>Either way</strong>, compute bandwidth from noise gain, check output swing and the specified-gain output range at your actual supply and load, and multiply offset by noise gain before trusting the numbers.</li>
</ul>
`;
