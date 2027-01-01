// v3.C — summing op amp. Primary keyword: "summing op amp".
// Secondaries: "summing amplifier", "inverting summer", "op amp adder",
// "level shift bipolar signal to ADC", "weighted resistor DAC".
// Sources fetched 2027-01-01: TI SBOA272C "Analog Engineer's Circuit: Inverting Summer
// Circuit"; Microchip MCP6001/1R/1U/2/4 datasheet DS20001733L; Raspberry Pi RP2040
// datasheet (GPIO electrical characteristics, Table 646 and Figure 172).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "summing-op-amp",
  title: "Summing Op Amp: Inverting Summer, Level Shift, GPIO DAC",
  excerpt:
    "The summing op amp equation derived from virtual ground, weighted sums, and worked designs: a ±5 V signal into a 3.3 V ADC and a 4-bit DAC from GPIOs.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Why is the inverting summer preferred over the non-inverting one?",
      a: "In the inverting summer every input feeds a virtual ground, so each input's weight is simply Rf/Ri and changing one resistor changes only that input's weight. In the non-inverting summer the inputs meet at a passive node whose voltage depends on all of the resistors together, so every weight depends on every resistor and the sources load each other.",
    },
    {
      q: "Can a summing amplifier run on a single 3.3 V supply?",
      a: "Yes, but not with the non-inverting input grounded. An inverting summer with a grounded reference can only produce outputs at or below 0 V for positive inputs, which a single-supply op amp cannot reach, so it clamps near ground. Bias the non-inverting input at a reference voltage instead; the output then swings around a point you choose.",
    },
    {
      q: "How do I convert a ±5 V signal to 0–3.3 V for an ADC?",
      a: "Scale by 0.3 and add 1.65 V. One single-supply design: an inverting stage with R1 = 100 kΩ and Rf = 30 kΩ (gain −0.3) and the non-inverting input at 1.269 V from a 16 kΩ / 10 kΩ divider off 3.3 V. That gives Vout = 1.65 V − 0.3·Vin: 0.15 V at +5 V and 3.15 V at −5 V. Firmware undoes the inversion.",
    },
    {
      q: "What sets the bandwidth of a summing amplifier?",
      a: "The noise gain, 1 + Rf/(R1 ∥ R2 ∥ …), not the signal gain of any one input. TI's SBOA272 divides the amplifier's gain-bandwidth product by the noise gain. A four-input unity-gain mixer has a noise gain of 5, so a 1 MHz op amp gives about 200 kHz.",
    },
    {
      q: "Is a weighted-resistor DAC from GPIOs accurate?",
      a: "At 3 or 4 bits, reasonably. Each bit's weight depends on its resistor tolerance and on the GPIO's output resistance in series with it, and both errors matter most on the most significant bit. Beyond about 6 bits the resistor spread (2^N:1) and those errors exceed an LSB; use an R-2R ladder, PWM with filtering, or a real DAC.",
    },
  ],
};

export const body = `
<p><strong>A summing op amp (summing amplifier) adds several input voltages, each scaled by its own weight. In the inverting form each input drives its own resistor R<sub>i</sub> into the op amp's virtual-ground inverting input, the input currents add, and the sum flows through the feedback resistor R<sub>f</sub>, giving V<sub>out</sub> = −R<sub>f</sub>(V<sub>1</sub>/R<sub>1</sub> + V<sub>2</sub>/R<sub>2</sub> + …).</strong> With all resistors equal, the output is the negative sum of the inputs. Unequal resistors give a weighted sum, which is how the same circuit scales and shifts a sensor signal into an ADC range, mixes audio, or turns a few GPIO pins into a crude DAC.</p>

<p>This page derives the equation, explains why the non-inverting version is less convenient, and then works through three embedded designs with derived resistor values: a ±5 V signal into a 0–3.3 V ADC, a four-input mixer, and a 4-bit weighted DAC driven from GPIOs, including what breaks each one. It is one of the <a href="/posts/op-amp-circuits/">op amp circuit building blocks</a>; the single-input case is covered under <a href="/posts/op-amp-gain-formula/">the op amp gain formula</a>.</p>

<p>Op amp figures come from Microchip's <a href="https://ww1.microchip.com/downloads/en/DeviceDoc/MCP6001-1R-1U-2-4-1-MHz-Low-Power-Op-Amp-DS20001733L.pdf">MCP6001/2/4 datasheet (DS20001733L)</a>: 1.8 V to 6.0 V supply, rail-to-rail input and output, common-mode input range V<sub>SS</sub> − 0.3 V to V<sub>DD</sub> + 0.3 V, 1 MHz typical gain-bandwidth product and 0.6 V/µs slew rate.</p>

<h2>Deriving the inverting summer equation</h2>

<p>Take two inputs, V<sub>1</sub> through R<sub>1</sub> and V<sub>2</sub> through R<sub>2</sub>, both connected to the inverting input; R<sub>f</sub> from output to the inverting input; non-inverting input at ground.</p>

<ol>
  <li><strong>Virtual ground.</strong> With negative feedback the op amp holds the inverting input at the non-inverting input's voltage: 0 V.</li>
  <li><strong>Each input current is independent.</strong> R<sub>1</sub> has V<sub>1</sub> on one end and 0 V on the other, so i<sub>1</sub> = V<sub>1</sub>/R<sub>1</sub>, whatever V<sub>2</sub> is doing. Likewise i<sub>2</sub> = V<sub>2</sub>/R<sub>2</sub>.</li>
  <li><strong>Currents add at the node.</strong> The op amp input draws essentially nothing, so by Kirchhoff's current law the total i<sub>1</sub> + i<sub>2</sub> must leave through R<sub>f</sub>.</li>
  <li><strong>Output.</strong> That current flows from the 0 V node to the output through R<sub>f</sub>, so V<sub>out</sub> = 0 − (i<sub>1</sub> + i<sub>2</sub>)R<sub>f</sub>.</li>
</ol>

<pre><code>V_out = −( (R_f/R_1)·V_1 + (R_f/R_2)·V_2 + … + (R_f/R_n)·V_n )

equal resistors (R_1 = R_2 = … = R_f):  V_out = −(V_1 + V_2 + … + V_n)
average of n inputs:                    R_f = R/n</code></pre>

<p>Step 2 is the whole point. Because the summing node does not move, the inputs cannot see each other: each source drives a fixed resistance R<sub>i</sub> to a fixed voltage, and each weight is set by exactly one resistor ratio. TI's <a href="https://www.ti.com/lit/an/sboa272c/sboa272c.pdf">Analog Engineer's Circuit: Inverting Summer Circuit (SBOA272C)</a> uses this to size each input independently: R<sub>3</sub> = 20 kΩ feedback, and R<sub>1</sub> and R<sub>2</sub> computed from the gain each input needs (−0.98 V/V for a ±2.5 V input and −9.8 V/V for a ±250 mV input, giving 20.4 kΩ → 20.5 kΩ and 2.04 kΩ → 2.05 kΩ). The same note lists the two constraints the topology brings: the input impedance of each channel is its R<sub>i</sub>, so "make sure these values are large when compared to the output impedance of the source", and the common-mode voltage "does not vary with input voltage".</p>

<h3>Bandwidth uses the noise gain</h3>

<p>The signal gain of any one input is R<sub>f</sub>/R<sub>i</sub>, but the op amp sees all the input resistors in parallel. SBOA272 computes bandwidth from the noise gain, NG = 1 + R<sub>f</sub>/(R<sub>1</sub> ∥ R<sub>2</sub> ∥ …), dividing GBP by NG. In its example, R<sub>1</sub> ∥ R<sub>2</sub> = 1.86 kΩ and NG = 11.75 V/V, so a 1.2 MHz op amp gives a 102 kHz closed-loop bandwidth, even though one input has a gain of only about 1. Adding inputs costs bandwidth, even inputs with small gains.</p>

<h2>The non-inverting summer, and why it is less convenient</h2>

<p>The non-inverting version joins the inputs through resistors at the non-inverting pin and amplifies that node with an ordinary non-inverting gain stage. With n inputs through resistors R<sub>a</sub>, R<sub>b</sub>, … (and optionally one more resistor to ground), the node voltage is a weighted average set by conductances:</p>

<pre><code>V_node = (G_a·V_a + G_b·V_b + …) / (G_a + G_b + … + G_ground),   G = 1/R
V_out  = V_node × (1 + R_f/R_g)</code></pre>

<p>It works, and it does not invert, but every weight has every resistor in its denominator. Change R<sub>a</sub> to adjust input a and the weights of b, c and the ground leg change too. The node also moves with the signals, so each source drives current into the others, and a source with significant output impedance shifts every other channel's weight. The inverting summer avoids both problems with its fixed node. For the non-inverting stage itself, and the inversion trade-off, see <a href="/posts/inverting-vs-non-inverting-op-amp/">inverting vs non-inverting op amp</a>.</p>

<p>The difference amplifier is the related circuit for <em>subtracting</em>: one input through the inverting path, one through a divider into the non-inverting pin. With matched ratios it outputs a scaled V<sub>2</sub> − V<sub>1</sub>. It belongs with the other <a href="/posts/op-amp-circuits/">op amp configurations</a> rather than here; the summer's lesson that weights are resistor ratios carries over to it.</p>

<h2>Single supply: where the classic summer breaks</h2>

<p>The textbook circuit assumes ±supplies. On a microcontroller board with one 3.3 V rail it has two failure modes.</p>

<ul>
  <li><strong>The output needs to go negative.</strong> With the non-inverting input at 0 V, any positive weighted sum demands a negative output. A single-supply op amp stops at its lower limit; the MCP6002 datasheet specifies V<sub>OL</sub> no lower than V<sub>SS</sub> + 25 mV (at 5.5 V, 10 kΩ to V<sub>DD</sub>/2). A positive-only sensor through a grounded-reference inverting summer reads as a flat line near 0 V.</li>
  <li><strong>The fix is to move the virtual ground.</strong> Tie the non-inverting input to a reference V<sub>B</sub>. The inverting node then sits at V<sub>B</sub>, and every input current becomes (V<sub>i</sub> − V<sub>B</sub>)/R<sub>i</sub>. The general single-supply result is:</li>
</ul>

<pre><code>V_out = V_B·(1 + R_f/R_par) − Σ (R_f/R_i)·V_i,    R_par = R_1 ∥ R_2 ∥ … ∥ R_n</code></pre>

<p>The weights are unchanged; V<sub>B</sub> adds a constant. Keep V<sub>B</sub> inside the op amp's linear input range. For the MCP6002 that means away from the input-stage transition at V<sub>CM</sub> = V<sub>DD</sub> − 1.1 V (2.2 V on a 3.3 V supply), which the datasheet advises avoiding "for the best distortion and gain linearity, with noninverting gains" — and the V<sub>B</sub> path is a non-inverting gain of 1 + R<sub>f</sub>/R<sub>par</sub>.</p>

<h2>Example 1: a ±5 V signal into a 0–3.3 V ADC</h2>

<p>A sensor or industrial input swings ±5 V; a 3.3 V MCU's <a href="/posts/sar-adc-successive-approximation/">SAR ADC</a> accepts 0 to 3.3 V. Target 0.15 V to 3.15 V, leaving 150 mV of margin at each rail, centred on 1.65 V. That is a gain of magnitude 3.0 V / 10 V = 0.3 and an offset of 1.65 V. Because the input is bipolar, use the inverting form: the op amp's inputs sit at a fixed V<sub>B</sub> and never see the −5 V.</p>

<p>With one signal input, the single-supply equation reduces to V<sub>out</sub> = V<sub>B</sub>(1 + R<sub>f</sub>/R<sub>1</sub>) − (R<sub>f</sub>/R<sub>1</sub>)·V<sub>in</sub>. Derived values:</p>

<ul>
  <li><strong>Gain:</strong> R<sub>f</sub>/R<sub>1</sub> = 0.3 → R<sub>1</sub> = 100 kΩ, R<sub>f</sub> = 30 kΩ (both E24). Input impedance is 100 kΩ; the source supplies at most (5 − 1.27) V / 100 kΩ ≈ 37 µA.</li>
  <li><strong>Offset:</strong> V<sub>B</sub> × 1.3 = 1.65 V → V<sub>B</sub> = 1.269 V. From a divider off 3.3 V: V<sub>B</sub>/3.3 = 0.3846 = 10/26, so R<sub>top</sub> = 16 kΩ and R<sub>bottom</sub> = 10 kΩ give 3.3 × 10/26 = 1.2692 V. Add a capacitor at the divider midpoint to keep supply noise off V<sub>B</sub>.</li>
  <li><strong>Check:</strong> V<sub>in</sub> = +5 V → 1.65 − 1.5 = 0.15 V; 0 V → 1.65 V; −5 V → 3.15 V.</li>
  <li><strong>V<sub>B</sub> location:</strong> 1.27 V is below the MCP6002's 2.2 V transition point on a 3.3 V supply.</li>
</ul>

<p>Firmware converts back with V<sub>in</sub> = (1.65 V − V<sub>adc</sub>)/0.3. If the ADC reference is the same 3.3 V rail that feeds the divider, the offset scales with the reference, so supply variation largely drops out of the offset term (derived: both are proportional to the rail). The gain term has no such cancellation. With 1 % resistors, R<sub>f</sub>/R<sub>1</sub> can be off by up to 1.01/0.99 ≈ 2 % (derived), so calibrate gain and offset against two known inputs, or use 0.1 % parts in R<sub>f</sub> and R<sub>1</sub>.</p>

<h3>Failure case: the output exceeds the ADC's rail</h3>

<p>A common temptation is to run the op amp from 5 V "for headroom". Then an over-range input of −7 V gives V<sub>out</sub> = 1.65 + 0.3 × 7 = 3.75 V (derived), which is above the 3.3 V ADC's own supply. The op amp drives it there without complaint, and the ADC input is now outside the range it is specified for. Power the op amp from the same 3.3 V rail as the ADC: a rail-to-rail output then clamps at the rail on over-range, and the input resistor R<sub>1</sub> limits the current from the source.</p>

<h2>Example 2: a four-input audio mixer</h2>

<p>Four line-level sources into one channel, each at unity weight. On a single supply, each source is AC-coupled (a series capacitor) so that its DC level does not shift the output, V<sub>B</sub> = V<sub>DD</sub>/2 sets the quiescent output, and R<sub>1</sub> = R<sub>2</sub> = R<sub>3</sub> = R<sub>4</sub> = R<sub>f</sub> = 10 kΩ. Every channel presents a 10 kΩ load and cannot hear the others; a per-channel volume trim is just a change to that channel's R<sub>i</sub>.</p>

<p>The bandwidth follows from the noise gain (derived): R<sub>par</sub> = 10 kΩ/4 = 2.5 kΩ, NG = 1 + 10/2.5 = 5, so the MCP6002's 1 MHz GBWP gives about 200 kHz, comfortably above audio. Slew rate bounds the large-signal response: SBOA272 sizes it as SR &gt; 2πfV<sub>peak</sub>. For a 20 kHz, 1.5 V peak output (the largest swing that fits around 1.65 V on a 3.3 V rail), that is 2π × 20 kHz × 1.5 V ≈ 0.19 V/µs, inside the 0.6 V/µs typical (derived). If all four sources peak at once, the sum clips, so scale R<sub>f</sub> down (R<sub>f</sub> = R/4 averages instead of sums) when the sources are uncorrelated full-scale signals.</p>

<h2>Example 3: a 4-bit DAC from GPIOs</h2>

<p>A summing amp with binary-weighted input resistors is a DAC: each GPIO contributes a current proportional to its bit weight. Use R<sub>3</sub> = 10 kΩ (MSB), R<sub>2</sub> = 20 kΩ, R<sub>1</sub> = 40 kΩ, R<sub>0</sub> = 80 kΩ (LSB), each driven from a 3.3 V GPIO that is either 0 V or 3.3 V.</p>

<p>On a single supply, choose R<sub>f</sub> and V<sub>B</sub> so the output spans the rail. From the single-supply equation with k = R<sub>f</sub>/R<sub>par</sub>: all GPIOs low gives V<sub>B</sub>(1 + k), and all high gives V<sub>B</sub>(1 + k) − 3.3k. Setting these to 3.3 V and 0 V gives k = 1 and V<sub>B</sub> = 1.65 V. With R<sub>par</sub> = 10 ∥ 20 ∥ 40 ∥ 80 kΩ = 5.33 kΩ, R<sub>f</sub> = 5.33 kΩ, and (derived):</p>

<pre><code>V_out = 3.3 V − 5.33 kΩ × 3.3 V × (b3/10k + b2/20k + b1/40k + b0/80k)
      = 3.3 V × (1 − code/15),   code = 8·b3 + 4·b2 + 2·b1 + b0</code></pre>

<table>
  <thead>
    <tr><th>code (b3..b0)</th><th>V<sub>out</sub> (ideal, derived)</th></tr>
  </thead>
  <tbody>
    <tr><td>0 (0000)</td><td>3.30 V</td></tr>
    <tr><td>1 (0001)</td><td>3.08 V</td></tr>
    <tr><td>5 (0101)</td><td>2.20 V</td></tr>
    <tr><td>8 (1000)</td><td>1.54 V</td></tr>
    <tr><td>10 (1010)</td><td>1.10 V</td></tr>
    <tr><td>15 (1111)</td><td>0.00 V</td></tr>
  </tbody>
</table>

<p>Sixteen levels, 0.22 V apart, inverted (firmware writes <code>15 - code</code> to get a rising output). The end points 3.30 V and 0.00 V are targets the op amp cannot quite reach, so the first and last step are compressed by the output swing limit. In practice, set R<sub>f</sub> slightly below R<sub>par</sub> to keep the range inside the rails. Update all four pins with one write to the GPIO output register. Pins set one by one pass through intermediate codes, which appear as glitches on the output.</p>

<h3>Failure case: the GPIO is not an ideal voltage source</h3>

<p>The derivation assumes each GPIO is exactly 0 V or 3.3 V with zero output resistance. The <a href="https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf">RP2040 datasheet</a> shows why that is optimistic. At IOVDD = 3.3 V it specifies V<sub>OH</sub> ≥ 2.62 V and V<sub>OL</sub> ≤ 0.5 V at the selected drive current (2, 4, 8 or 12 mA), and explains that "the higher the current load is, the lower the voltage will be at the pin." Treating the 4 mA points as a straight line gives an upper bound on output resistance of (3.3 − 2.62) V / 4 mA = 170 Ω high and 0.5 V / 4 mA = 125 Ω low (derived; the datasheet's typical curves sit well inside these limits, and it gives no low-current figure).</p>

<p>That resistance sits in series with each weighting resistor, and it differs between the high and low states. On the 10 kΩ MSB leg, 170 Ω is a weight error of up to 1.7 %; the MSB carries 8/15 of full scale, so that is roughly 0.9 % of full scale (derived). One LSB of this 4-bit DAC is 1/15 ≈ 6.7 % of full scale, so the error is harmless here. Resistor tolerance adds the same way: a 1 % MSB resistor contributes about 0.5 % of full scale.</p>

<p>Scale the same design up and it fails. At 8 bits an LSB is 1/255 ≈ 0.39 % of full scale, so the same 0.9 % MSB error is more than two LSBs: the DAC is no longer monotonic, and stepping from code 127 to 128 can make the output move the wrong way (derived). The resistor spread also becomes 128:1. Two mitigations:</p>

<ul>
  <li><strong>Make the resistors large relative to the pin.</strong> Scaling R<sub>3</sub>…R<sub>0</sub> and R<sub>f</sub> up by 10× (100 kΩ MSB) cuts the GPIO error tenfold, at the cost of more noise and of sensitivity to stray capacitance (SBOA272 notes high-value resistors "can degrade the phase margin").</li>
  <li><strong>Buffer or switch the references.</strong> Drive the ladder from a clean reference through analog switches, or use an R-2R ladder, whose resistors are all of two values, instead of weighted resistors. Beyond 6 bits or so, an MCU's built-in DAC or a filtered PWM output is usually simpler.</li>
</ul>

<p>Note also that the GPIO's "high" is IOVDD, not the ADC reference or the op amp supply. Any difference between them shows up as a gain error.</p>

<h2>Design checklist</h2>

<ul>
  <li>Use the inverting summer when weights must be set independently. Write each weight as R<sub>f</sub>/R<sub>i</sub>.</li>
  <li>On a single supply, move the virtual ground to V<sub>B</sub> and include the V<sub>B</sub>(1 + R<sub>f</sub>/R<sub>par</sub>) term.</li>
  <li>Keep every R<sub>i</sub> large compared with its source's output impedance, GPIOs included.</li>
  <li>Compute bandwidth from the noise gain 1 + R<sub>f</sub>/R<sub>par</sub>, and check slew rate at the largest output swing.</li>
  <li>Power the op amp from the same rail as the ADC it drives, so over-range clamps at the rail.</li>
  <li>Budget resistor ratio tolerance as gain error, or calibrate it out in firmware.</li>
</ul>
`;
