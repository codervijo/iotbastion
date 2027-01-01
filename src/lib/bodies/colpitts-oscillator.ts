// v3.C — fundamentals: Colpitts oscillator. Primary keyword: "colpitts oscillator".
// Secondaries: "colpitts oscillator frequency", "colpitts oscillator formula",
// "colpitts vs hartley", "clapp oscillator".
// Sources fetched 2027-01-01: Stanford EE133 lecture notes 7 "Oscillations and VCOs"
// (Colpitts analysis after Dutton / T. Lee); Harvey Mudd E84 "Colpitts Oscillators" lecture page;
// Analog Devices university lab activities (wiki.analog.com): Colpitts, Hartley and Clapp
// oscillators; Microchip AN826 (DS00826A); ST AN2867 Rev 25; TI SLOA060 "Sine-Wave Oscillator".
// Derived (calc scripts): worked-example component values, loop gain and start condition
// gm·R·n(1−n) > 1 from the EE133 model, tolerance spread, and the op-amp π-network
// transfer function (symbolic check: H(ω0) = −C_out/C_in). Thermal voltage from SI constants.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "colpitts-oscillator",
  title: "Colpitts Oscillator: Frequency Formula and Design",
  excerpt:
    "Colpitts oscillator frequency derived, feedback ratio and start-up condition, BJT and op-amp versions, Pierce, Hartley, Clapp, and a 1 MHz design.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Which capacitor sets the feedback in a Colpitts oscillator?",
      a: "Both set the frequency, but their ratio sets the feedback. For a common-base stage with C1 from the collector to the tap and C2 from the tap to ground, the fraction fed back is n = C1/(C1+C2). The frequency only depends on their series combination C1C2/(C1+C2), so you can change the ratio for start-up margin and then re-pick L for frequency.",
    },
    {
      q: "Why won't my Colpitts oscillator start?",
      a: "The loop gain is below one at resonance. In the common-base model the start condition works out to gm·R·n(1−n) > 1, where gm is the transistor's transconductance (Ic/VT), R the tank's parallel resistance including any load, and n the capacitive divider ratio. Low bias current, a heavy load across the tank, or a lossy inductor push it below the threshold.",
    },
    {
      q: "Is a Pierce oscillator a Colpitts oscillator?",
      a: "It is a variant. ST's AN2867 describes Pierce oscillators as variants of Colpitts oscillators, and Microchip's AN826 shows Pierce, Colpitts and Clapp as the same three-element circuit with the RF ground placed at different nodes. In a crystal Pierce, the crystal takes the inductor's place and the two load capacitors form the divider.",
    },
    {
      q: "What is the difference between Colpitts and Hartley oscillators?",
      a: "They are duals. A Colpitts taps a capacitive divider across a single inductor; a Hartley taps an inductive divider (two inductors or one tapped coil, L = L1 + L2 when uncoupled) across a single capacitor. Analog Devices' lab versions of both use the same common-base 2N3904 stage.",
    },
    {
      q: "Why does the frequency differ from 1/(2π√(LC))?",
      a: "The formula assumes ideal parts. Transistor and PCB capacitances add to the divider, the load changes the tank, the inductor has losses and self-capacitance, and component tolerances shift L and C directly. With ±5% capacitors alone, the worked example below moves by about ±2.5%. The Clapp variant reduces the effect of transistor capacitance; a crystal removes most of it.",
    },
  ],
};

export const body = `
<p><strong>A Colpitts oscillator is an LC oscillator whose feedback comes from a tapped capacitive divider: two capacitors in series across an inductor, with the amplifier fed from the node between them.</strong> It oscillates where the inductor resonates with the series combination of the two capacitors, f = 1/(2π√(L·C1C2/(C1+C2))). The ratio of the capacitors sets how much of the output is fed back. It is the classic single-transistor sine-wave source from tens of kHz to tens of MHz. The Pierce crystal oscillator inside every microcontroller is a variant of it.</p>

<p>This page derives the frequency and the feedback ratio, states the Barkhausen conditions and what they mean in practice, and shows BJT and op-amp versions. It then compares the crystal Colpitts with the Pierce, places Hartley and Clapp alongside it, and explains how the amplitude stops growing. A worked 1 MHz design with derived component values closes it out, followed by the two ways it fails: no start, and the wrong frequency. For crystal-specific design (load capacitance, gain margin, drive level) see the <a href="/posts/crystal-oscillator/">crystal oscillator</a> hub.</p>

<h2>The Colpitts topology</h2>

<p>Three reactive parts make the frequency-selective network: an inductor <strong>L</strong> and two capacitors <strong>C1</strong> and <strong>C2</strong> in series across it. The node between the capacitors is the tap. The Analog Devices university lab <a href="https://wiki.analog.com/university/courses/electronics/comms-lab-colpitts-osc">"The Colpitts Oscillator"</a> describes the common textbook form:</p>

<ul>
  <li>An NPN transistor (a 2N3904 in the lab) in <strong>common base</strong>. The base is biased by a resistor divider and tied to AC ground by a capacitor.</li>
  <li>The L–C1–C2 tank is the <strong>collector load</strong>, so the stage only has high gain near resonance.</li>
  <li>The tap feeds the <strong>emitter</strong>. In common base, the collector output and the emitter input are in phase, so the fraction fed back is <em>positive</em> feedback. There is no DC path from collector to emitter; the feedback is AC only.</li>
</ul>

<p>Microchip's <a href="https://ww1.microchip.com/downloads/en/AppNotes/00826a.pdf">AN826</a> draws an emitter-follower version with the same tapped divider coupling energy from emitter to base. The Harvey Mudd <a href="https://pages.hmc.edu/ruye/e84/lectures/ch4/node12.html">E84 lecture</a> works through common-base, common-emitter and common-collector versions. The network is the same in each; only the point that is grounded moves.</p>

<h2>Deriving the frequency</h2>

<p>Seen from the inductor, C1 and C2 are in series, so the tank capacitance is</p>

<pre><code>C_eq = C1·C2 / (C1 + C2)          (equivalently 1/C_eq = 1/C1 + 1/C2)</code></pre>

<p>The inductor resonates with it where the reactances cancel, ωL = 1/(ωC_eq):</p>

<pre><code>ω0 = 1 / √(L · C_eq)

f0 = 1 / (2π · √( L · C1·C2/(C1 + C2) ))</code></pre>

<p>The HMC notes reach the same result a different way. They write the tap voltage from KCL, V_t = V_i / (1 + jωR[C2 + C1/(1 − ω²LC1)]), and find the frequency where the imaginary part vanishes. That is ω0 = 1/√(L·C_s) with C_s = (1/C1 + 1/C2)⁻¹. The ADI lab uses the same series-capacitance formula. As a check on the lab's own starting values (L1 = 100 µH, C1 = 4.7 nF, C2 = 1 nF): C_eq = 0.825 nF, so f0 ≈ 554 kHz (derived), inside the "500 KHz to 2 MHz" range the lab gives for its parts.</p>

<h2>The feedback ratio</h2>

<p>The two capacitors form a voltage divider across the tank. With C1 from the collector (top of the tank) to the tap and C2 from the tap to ground, the voltage at the tap is the tank voltage times</p>

<pre><code>n = C1 / (C1 + C2)</code></pre>

<p>(The larger share of the voltage appears across the smaller capacitor.) Stanford's EE133 <a href="https://web.stanford.edu/class/ee133/handouts/lecturenotes2002/notes7oscillators.pdf">oscillator notes</a>, which follow Dutton and Thomas Lee's treatment, use exactly this: a = G_m·R_eq for the amplifier, f = n = C1/(C1+C2) for the feedback, and oscillation when af = 1. For the common-collector version the HMC derivation gets the same divider from the other side: at ω0 the open-loop gain is (C1 + C2)/C1, which is real and greater than one.</p>

<p>The useful consequence is that <strong>frequency depends on the series combination, and feedback depends on the ratio</strong>. You can pick the ratio for start-up margin, then choose L for frequency.</p>

<h2>Barkhausen criteria, stated carefully</h2>

<p>AN826 states the start-up conditions for any feedback oscillator as two parts:</p>

<ul>
  <li>the loop gain exceeds unity at the resonant frequency, and</li>
  <li>the phase shift around the loop is n·2π radians.</li>
</ul>

<p>In steady state the loop gain settles at exactly one. TI's <a href="https://www.ti.com/lit/an/sloa060/sloa060.pdf">SLOA060</a> writes the same condition as Aβ = 1∠−180° for a negative-feedback loop (Aβ = 1∠0° for positive feedback), and notes that nonlinearity in the active device is what brings an initially larger gain down to one.</p>

<p>In practice "exactly one" is never designed for. SLOA060 says worst-case design needs nominal gain above one for manufacturability, while excess gain increases distortion. Design for a start-up loop gain comfortably above one, and let amplitude limiting handle the rest.</p>

<h2>BJT implementation and the start-up condition</h2>

<p>The EE133 model makes the start-up condition concrete. The emitter is the input of a common-base stage, and its input resistance R_in ≈ 1/g_m is seen by the tank through the capacitive divider transformed up by 1/n². At resonance, the tank therefore presents</p>

<pre><code>R_eq = R ∥ 1/(n²·g_m)</code></pre>

<p>where R is the tank's own parallel resistance: inductor loss plus whatever load hangs on the collector. The loop gain is a·f = g_m·R_eq·n. Setting it above one and simplifying gives (derived):</p>

<pre><code>loop gain = n·g_m·R / (1 + n²·g_m·R)  &gt; 1
⟺   g_m · R · n · (1 − n)  &gt;  1</code></pre>

<p>n(1 − n) peaks at n = 0.5, so the least demanding case is g_m·R &gt; 4. Skewed dividers need more: g_m·R &gt; 6.25 at n = 0.2, and &gt; 11.1 at n = 0.1. For a bipolar transistor, g_m = I_C/V_T. V_T = kT/q ≈ 25.85 mV at 300 K (from the SI constants), so 1 mA of collector current gives about 38.7 mA/V. The <a href="/posts/npn-vs-pnp-transistor/">NPN vs PNP</a> page covers biasing the transistor itself.</p>

<p>A FET works in the same position with its own g_m. AN826 describes a crystal Colpitts in the rfPIC transmitter in which the crystal grounds the gate at its series-resonant frequency, so only one pin is needed for the crystal. The trade-offs between the two device types are on <a href="/posts/mosfet-vs-bjt/">MOSFET vs BJT</a>.</p>

<h2>Op-amp implementation</h2>

<p>With an inverting amplifier, the L–C network is drawn as a π: C_out from the amplifier's output node to ground, L in series, and C_in from the far node (which drives the amplifier input) to ground. If the amplifier drives the network through a resistance R, the network transfer function is (derived, and checked symbolically):</p>

<pre><code>V_in / V_out = 1 / ( 1 − ω²·L·C_in + jωR·(C_out + C_in − ω²·L·C_out·C_in) )</code></pre>

<p>The imaginary term vanishes at the same ω0 = 1/√(L·C_out·C_in/(C_out + C_in)). There the transfer is −C_out/C_in: a 180° inversion with attenuation C_out/C_in. An inverting gain stage with |A| ≥ C_in/C_out closes the loop at 360°. The gain itself is set by the feedback resistors, R_f/R_in, derived on the <a href="/posts/op-amp-gain-formula/">op-amp gain formula</a> page. The amplifier's input must not load C_in heavily.</p>

<p>The limit is bandwidth. SLOA060 says LC oscillators are normally built at high frequencies, beyond the range of voltage-feedback op amps. It also says the op amp's own phase shift lowers the oscillation frequency, and that its falling gain can push Aβ below one so oscillation stops. An op-amp Colpitts is therefore a low-frequency teaching circuit more often than a product circuit. The <a href="/posts/op-amp-circuits/">op-amp circuits</a> hub covers the amplifier side.</p>

<h2>Crystal Colpitts vs Pierce</h2>

<p>Replace L with a quartz crystal operated in its inductive region and you have a crystal oscillator. AN826 states that for Pierce and Colpitts oscillators "the crystal replaces the inductor". It also shows Pierce, Colpitts and Clapp as one simplified circuit in which "the RF ground points are at different locations". ST's <a href="https://www.st.com/resource/en/application_note/an2867-oscillator-design-guide-for-stm8afals-stm32-mcus-and-mpus-stmicroelectronics.pdf">AN2867</a> puts it in one line: "Pierce oscillators are variants of Colpitts oscillators." The difference matters in practice (AN826):</p>

<table>
  <thead><tr><th></th><th>Pierce (crystal)</th><th>Colpitts (crystal)</th></tr></thead>
  <tbody>
    <tr><td>Impedance the circuit presents across the crystal</td><td>As low as possible</td><td>High</td></tr>
    <tr><td>Where stray reactances and bias resistors appear</td><td>Across the two capacitors, not the crystal</td><td>Across the crystal, which degrades Q</td></tr>
    <tr><td>Load capacitance</td><td>Series C2·C3/(C2+C3) + stray</td><td>Series C2, C3 in parallel with the transistor input capacitance</td></tr>
    <tr><td>Where AN826 says it is used</td><td>PICmicro MCUs</td><td>rfPIC12C509AG/AF transmitter</td></tr>
  </tbody>
</table>

<p>Most microcontrollers use the Pierce for the reason in the second row. With a large shunt capacitance to ground on both sides of the crystal, the frequency is relatively insensitive to small changes in series resistance or shunt capacitance. Designing the capacitors around a crystal's specified load capacitance is covered on the <a href="/posts/crystal-oscillator/">crystal oscillator</a> page.</p>

<h2>Hartley and Clapp, briefly</h2>

<ul>
  <li><strong>Hartley</strong> is the dual of the Colpitts. It taps an <em>inductive</em> divider (L1 and L2, or one tapped coil) across a single capacitor. With uncoupled coils the frequency uses L = L1 + L2. The ADI <a href="https://wiki.analog.com/university/courses/electronics/comms-lab-hartley-osc">Hartley lab</a> builds it on the same common-base 2N3904 stage.</li>
  <li><strong>Clapp</strong> adds a capacitor C3 in series with the inductor. ADI's <a href="https://wiki.analog.com/university/courses/electronics/comms-lab-clapp-osc">Clapp lab</a> calls it "in effect a series tuned version of the Colpitts oscillator". The tuning capacitance is then the series combination of C1, C2 and C3 (ignoring transistor capacitance). If C3 is much smaller than C1 and C2, it dominates. The frequency then depends mostly on L and C3, and the transistor's capacitances, which add to C1 and C2, matter less.</li>
</ul>

<h2>Start-up and amplitude limiting</h2>

<p>AN826 describes the sequence. At power-on, transients in the bias network excite the tank. Positive feedback and the excess gain grow that small signal until the amplifier's nonlinearity reduces the loop gain to one. The time this takes is the start-up time.</p>

<p>The EE133 notes give the large-signal result for the common-base Colpitts, following Lee. Once limiting is fully developed, the tank amplitude is</p>

<pre><code>V_tank ≈ 2 · I_bias · R · (1 − n)</code></pre>

<p>so amplitude is set by bias current and tank resistance, not by small-signal gain. The ADI lab adds a self-regulating mechanism. The emitter resistor and the divider capacitors form a low-frequency time constant, so the emitter's average DC level follows the feedback amplitude and controls the stage's gain automatically. The lab also notes that the emitter resistor value is "fairly critical", producing "either a large distorted waveform or an intermittent low or no output" if it is wrong. SLOA060 makes the same trade-off: too little gain and oscillation stops under worst-case conditions, too much and the output approaches a square wave.</p>

<h2>Worked example: a 1 MHz common-base Colpitts</h2>

<p>All values below are derived with a short script from the formulas above. Inputs that are choices, not sourced facts, are marked.</p>

<ol>
  <li><strong>Pick L.</strong> Choice: 22 µH. The required tank capacitance for 1 MHz is C_eq = 1/((2π·1 MHz)²·22 µH) = 1.151 nF.</li>
  <li><strong>Pick the ratio.</strong> Choice: n = 0.5, the easiest start-up point. With n = C1/(C1+C2), C_eq = n·C2, so C2 = C_eq/n and C1 = C_eq/(1−n). That gives C1 = C2 = 2.30 nF. The nearest E12 value, 2.2 nF, gives C_eq = 1.1 nF and f0 = <strong>1.023 MHz</strong>.</li>
  <li><strong>Bias.</strong> Choice: I_C = 1 mA, the same current the ADI lab targets. Then g_m ≈ 38.7 mA/V at 300 K.</li>
  <li><strong>Check start-up.</strong> Required: R &gt; 1/(g_m·n·(1−n)) = 103 Ω. Choice: the tank is loaded by a 2.2 kΩ resistor, and the inductor's loss is assumed small beside it. Then g_m·R·n(1−n) = 21 and the small-signal loop gain is 1.9. It starts.</li>
  <li><strong>Expected amplitude.</strong> From the EE133/Lee expression, V_tank ≈ 2 × 1 mA × 2.2 kΩ × 0.5 = <strong>2.2 V</strong> peak at the collector, which a 10 V supply accommodates.</li>
</ol>

<p>Keep the supply clean. The bias point, and with it g_m and the amplitude, follows the rail, so the stage wants local <a href="/posts/decoupling-capacitors/">decoupling</a>, just like an MCU's crystal oscillator.</p>

<h3>Failure case 1: insufficient loop gain, no start</h3>

<p>Suppose the bias divider is miscalculated and I_C comes out at 0.1 mA, with the tank resistance at 1 kΩ. Then g_m ≈ 3.87 mA/V and g_m·R·n(1−n) = 0.97, which is below one: the circuit sits silent. Alternatively, keep the 1 mA bias but connect a 100 Ω load directly across the tank. R drops to 96 Ω (2.2 kΩ ∥ 100 Ω), which is under the 103 Ω minimum, and the product is 0.92. Again, no oscillation.</p>

<p>Both are derived from the same inequality, which is the point: compute g_m·R·n(1−n) at worst-case bias, temperature and load, and buffer the output instead of loading the tank. ST's crystal guidance is the same idea in different units. AN2867 asks for a gain margin of at least 5 because a loop that barely starts on the bench is not guaranteed to start in operating conditions.</p>

<h3>Failure case 2: component tolerance moves the frequency</h3>

<p>Because f0 ∝ 1/√(L·C_eq), a fractional change in C_eq or L moves the frequency by half as much, in the opposite direction. With ±5% capacitors (an example tolerance grade) in the 1 MHz design, the worst-case spread is −2.4% to +2.6% (derived). Add a ±10% inductor and it widens to −7.0% to +8.1%: roughly 952 kHz to 1.106 MHz from a design that nominally reads 1.023 MHz.</p>

<p>Transistor and PCB capacitances add to C1 and C2 on top of that, and they drift with temperature and bias. This is the LC oscillator's basic limitation. AN826 says LC oscillators drift with temperature, supply voltage and mechanical vibration, and sometimes need manual tuning. The remedies, in increasing order of effectiveness, are C0G capacitors and a trimmer; the Clapp arrangement to swamp the transistor capacitance; and replacing L with a crystal, whose Q AN826 puts at 20,000 to 200,000 against about 200 for a good LC tank.</p>

<h2>Practical guidance</h2>

<ul>
  <li>Choose the divider ratio for start-up margin first. n near 0.5 minimises the g_m·R needed. Then set L (or C_eq) for frequency.</li>
  <li>Take the output through a buffer or a light coupling capacitor. Any load across the tank reduces R and can cancel the start-up margin.</li>
  <li>Use C0G/NP0 capacitors in the tank, as AN826 advises for the crystal version.</li>
  <li>If the emitter resistor is "fairly critical" on the bench, as the ADI lab warns, prototype it with a potentiometer and then fix the value with margin on both sides.</li>
  <li>For a microcontroller clock, don't build one. Use the on-chip Pierce with a crystal sized per the <a href="/posts/crystal-oscillator/">crystal oscillator</a> guide.</li>
</ul>

<h2>Related pages</h2>

<ul>
  <li><a href="/posts/crystal-oscillator/">Crystal oscillator</a>: the oscillator hub, covering load capacitors, gain margin, ppm and STM32 clocks.</li>
  <li><a href="/posts/npn-vs-pnp-transistor/">NPN vs PNP transistor</a>: the amplifier device in the BJT version.</li>
  <li><a href="/posts/op-amp-circuits/">Op-amp circuits</a>: the amplifier side of the op-amp version.</li>
  <li><a href="/posts/decoupling-capacitors/">Decoupling capacitors</a>: keeping the bias point, and the frequency, stable.</li>
</ul>
`;
