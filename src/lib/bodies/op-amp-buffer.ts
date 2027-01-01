// v3.C — op amp buffer (unity-gain voltage follower).
// Primary keyword: "buffer op amp". Secondaries: "voltage follower op amp".
// Sources fetched 2027-01-01: Microchip MCP6001/1R/1U/2/4 datasheet DS20001733L
// (DC/AC specification tables; §4.1 rail-to-rail inputs, phase reversal, input-stage
// transition at VDD − 1.1 V; §4.2 rail-to-rail output; §4.3 capacitive loads and RISO;
// §4.4 supply bypass; §4.5 buffered reference; §4.7.1 unity-gain buffer); Microchip
// AN884 DS00884B "Driving Capacitive Loads With Op Amps" (Eq. 2–3, Table 1);
// Microchip AN723 DS00723A "Operational Amplifier AC Specifications and Applications"
// (GBWP, unity-gain stability, buffer application); ST AN2834 Rev 10 (§3.2.7 charging
// time constant, §4.2.7 external analog buffer usage, §4.4.3 extra-high-impedance
// workaround); ST DS8626 Rev 12 (STM32F405/407 Table 67 ADC characteristics,
// Equation 1); ST RM0090 Rev 23 (ADC_SMPRx SMPx encoding); TI SBOS165D
// OPA627/OPA637 datasheet (gain-stability options).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "op-amp-buffer",
  title: "Buffer Op Amp: Voltage Follower Design for ADC Inputs",
  excerpt:
    "Why a unity-gain op amp buffer helps a SAR ADC, when it doesn't, how to keep it stable into capacitance, and why its output never quite reaches 0 V.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is a voltage follower the same as a buffer amplifier?",
      a: "Yes, in op-amp usage the terms are interchangeable: the output is tied straight to the inverting input and the signal goes into the non-inverting input, giving a gain of +1. 'Buffer' describes the job (isolating a source from a load); 'voltage follower' describes the behaviour (the output follows the input).",
    },
    {
      q: "Why use a buffer if the gain is only 1?",
      a: "Because the point is impedance, not gain. The follower's input draws almost no current (the MCP6002 specifies about 1 pA of bias current at 25 °C), so the source is not loaded, and its output is a low-impedance voltage source that can charge an ADC's sampling capacitor or drive a cable without the source voltage sagging.",
    },
    {
      q: "Can any op amp be used as a unity-gain buffer?",
      a: "No. It has to be unity-gain stable. Microchip's AN723 states that an amplifier used as a buffer must be unity-gain stable; decompensated parts are faster but only stable above a minimum gain. TI's OPA637, for example, is specified as stable in gains of 5 or more, while its sibling OPA627 is unity-gain stable.",
    },
    {
      q: "Why does my op amp buffer oscillate?",
      a: "The usual cause is capacitive load on the output: a long cable, a large filter capacitor at the ADC pin, or a reference decoupling capacitor. Load capacitance erodes phase margin, and a follower is the most sensitive configuration. Add a small series resistor between the op amp output and the capacitor (RISO), or choose a part specified for the load. Check also that the part is unity-gain stable and that the supply pin is bypassed.",
    },
    {
      q: "Why can't a rail-to-rail op amp buffer output 0 V?",
      a: "'Rail-to-rail' means close to the rails, not at them. The MCP6002's output swing is specified as VSS + 25 mV maximum at the low end and VDD − 25 mV minimum at the top, with a 10 kΩ load and 5.5 V supply. Its open-loop gain is also only specified from 0.3 V to VDD − 0.3 V, so follower accuracy degrades before the hard limit. For signals that must reach ground, add a small negative supply or offset the signal.",
    },
    {
      q: "Does a buffer let me use the shortest ADC sampling time?",
      a: "Not automatically. ST's AN2834 says the sampling time must still be several times longer than the amplifier's response, because the op amp has to recharge the sampling capacitor through its own feedback loop. A 1 MHz op amp settles far more slowly than the 0.1 µs minimum sampling time of an STM32F4 ADC at 30 MHz, so the buffer mainly lowers DC source impedance rather than enabling the fastest sampling setting.",
    },
  ],
};

export const body = `
<p><strong>A buffer op amp, or voltage follower, is an op amp wired for a gain of exactly +1: the signal drives the non-inverting input and the output connects directly back to the inverting input, so the output copies the input voltage.</strong> It is used for impedance transformation, not gain. The input draws almost no current, so a high-impedance source such as a resistor divider, sensor or reference is not loaded, and the output is a low-impedance source that can charge an ADC sampling capacitor or drive a cable. The op amp must be unity-gain stable, it needs care when driving capacitance, and even a rail-to-rail part's output stops a few tens of millivolts short of each supply rail.</p>

<p>This page covers why the follower works, the most common embedded use (driving a microcontroller SAR ADC), buffering dividers and references, stability at unity gain, driving capacitive loads with an isolation resistor, and the rail limits that catch out single-supply designs. Parameters come from one part throughout, Microchip's <a href="https://ww1.microchip.com/downloads/en/DeviceDoc/MCP6001-1R-1U-2-4-1-MHz-Low-Power-Op-Amp-DS20001733L.pdf">MCP6001/2/4 datasheet (DS20001733L)</a>, a common low-cost rail-to-rail CMOS op amp; the ADC is ST's STM32F405/407. For where the follower sits among the other configurations, see the <a href="/posts/op-amp-circuits/">op amp circuits hub</a>.</p>

<h2>Why a gain of 1 is useful: impedance transformation</h2>

<p>A follower is the non-inverting amplifier with the feedback resistor shorted and the ground resistor removed, so its gain 1 + R<sub>f</sub>/R<sub>g</sub> becomes 1. The derivation and the finite-gain correction are on the <a href="/posts/op-amp-gain-formula/">op amp gain formula</a> page, and the comparison with the inverting stage is in <a href="/posts/inverting-vs-non-inverting-op-amp/">inverting vs non-inverting op amp</a>. What matters here is what happens at each terminal.</p>

<p><strong>At the input</strong>, the source sees the op amp's non-inverting pin. On the MCP6002 that pin's input bias current is ±1.0 pA typical at 25 °C, rising to 19 pA typical at +85 °C and 1100 pA at +125 °C, and its common-mode input impedance is 10<sup>13</sup> Ω in parallel with 6 pF. A 50 kΩ source driving 1 pA drops 50 nV (derived), which is nothing at 12 bits.</p>

<p><strong>At the output</strong>, feedback forces the output to whatever voltage makes the two inputs equal. Microchip's <a href="https://ww1.microchip.com/downloads/en/AppNotes/00884b.pdf">AN884</a> (Equation 3) gives the closed-loop output impedance as the open-loop output resistance R<sub>O</sub> divided by (1 + A<sub>OL</sub>/G<sub>N</sub>). At a noise gain G<sub>N</sub> of 1 and DC open-loop gain of at least 88 dB (the MCP6002's minimum, about 25,000 V/V derived), the DC output impedance is R<sub>O</sub> divided by roughly 25,000. As frequency rises, open-loop gain falls and output impedance rises back toward R<sub>O</sub>, which is why a follower's output is "low impedance" at DC but not at the speed of an ADC's sampling edge.</p>

<p>ST's <a href="https://www.st.com/resource/en/application_note/an2834-how-to-get-the-best-adc-accuracy-in-stm32-microcontrollers-stmicroelectronics.pdf">AN2834</a> (§4.2.7) puts the ADC case in one sentence: the follower "isolates R<sub>AIN</sub> from R<sub>ADC</sub>", meaning the source impedance no longer sits in the sampling capacitor's charging path.</p>

<h2>Driving a SAR ADC: sampling capacitor kickback and source impedance</h2>

<p>A microcontroller SAR ADC samples by connecting an internal capacitor to the pin for the programmed sampling time. The full mechanism, the binary search and the vendor sampling-time formulas are on the <a href="/posts/sar-adc-successive-approximation/">SAR ADC page</a>; this section covers only what the driver sees.</p>

<p>The STM32F405/407 datasheet (<a href="https://www.st.com/resource/en/datasheet/stm32f405rg.pdf">DS8626</a>, Table 67) specifies the internal sample-and-hold capacitor C<sub>ADC</sub> at 4 pF, the sampling switch resistance R<sub>ADC</sub> at 6 kΩ maximum (at VDD = 1.8 V), and the external input impedance R<sub>AIN</sub> at 50 kΩ maximum, with Equation 1 for the limit at a given sampling time:</p>

<pre><code>R_AIN(max) = (k - 0.5) / (f_ADC * C_ADC * ln(2^(N+2))) - R_ADC
k = sampling cycles, N = 12 bits, error below 1/4 LSB</code></pre>

<p>When the switch closes, the capacitor still holds whatever it held from the previous conversion, possibly a different channel. Charge flows between it and the pin in a step, which shows up as a spike on the pin. AN2834 §4.4.2 describes exactly this: charge from the sample-and-hold capacitor is transferred to the input pin and then discharges through the source impedance until the sampling time ends. This is the "kickback" an ADC driver has to absorb. A high source impedance recovers slowly; a buffer recovers at the speed of its feedback loop.</p>

<p>AN2834 §4.2.7 lists what the buffer costs in return: the amplifier "introduces an offset error that must be taken into account as an additional error", and "the chosen ADC sampling time must be designed to be several times longer than this amplifier propagation delay". A buffer does not make the ADC's minimum sampling time usable; it replaces one time constant (source resistance times capacitance) with another (the amplifier's response).</p>

<h3>How fast is a 1 MHz buffer?</h3>

<p>The MCP6002's gain-bandwidth product is 1.0 MHz typical, with 90° phase margin at G = +1 and a slew rate of 0.6 V/µs. AN884 Equation 3 gives the closed-loop bandwidth as f<sub>GBP</sub>/G<sub>N</sub>, so the follower's −3 dB bandwidth is about 1 MHz. Treated as a single pole, that is a time constant of 1/(2π × 1 MHz) ≈ 159 ns. Settling to within 1/4 LSB at 12 bits takes ln(2<sup>14</sup>) ≈ 9.7 time constants, the same factor in the ST equation, so about 1.5 µs, or 46 ADC clock cycles at 30 MHz (all derived; a single-pole estimate that ignores slew limiting and the rise in output impedance with frequency). The nearest STM32F4 setting at or above it is 56 cycles (<a href="https://www.st.com/resource/en/reference_manual/rm0090-stm32f405415-stm32f407417-stm32f427437-and-stm32f429439-advanced-armbased-32bit-mcus-stmicroelectronics.pdf">RM0090</a> ADC_SMPRx: 3, 15, 28, 56, 84, 112, 144 or 480 cycles). The minimum 3-cycle setting, 0.1 µs at 30 MHz, is far out of reach for this amplifier.</p>

<p>The conclusion: a slow, low-power follower fixes DC loading and lets you use high-value resistors, but to sample fast you need a faster amplifier, and the driver's bandwidth has to be chosen against the sampling time, not left to "it's a buffer, so it's low impedance".</p>

<h2>Worked example 1: buffering a 100 k / 100 k divider into an ADC</h2>

<p><strong>Setup.</strong> A 0 V to 6 V input, halved by two 100 kΩ resistors to 0 V to 3 V, read by a 12-bit STM32F4 ADC at f<sub>ADC</sub> = 30 MHz with V<sub>REF+</sub> = 3.3 V. The divider's Thevenin resistance is 100 k ∥ 100 k = 50 kΩ (derived), exactly the datasheet's R<sub>AIN</sub> ceiling.</p>

<p><strong>Unbuffered.</strong> Evaluating DS8626 Equation 1 for each SMP setting with worst-case R<sub>ADC</sub> = 6 kΩ (derived):</p>

<table>
  <thead>
    <tr><th>Sampling cycles k</th><th>R<sub>AIN</sub> max (derived)</th><th>50 kΩ divider OK?</th></tr>
  </thead>
  <tbody>
    <tr><td>15</td><td>6.45 kΩ</td><td>No</td></tr>
    <tr><td>28</td><td>17.6 kΩ</td><td>No</td></tr>
    <tr><td>56</td><td>41.7 kΩ</td><td>No</td></tr>
    <tr><td>84</td><td>65.7 kΩ (table cap 50 kΩ)</td><td>Yes, at the limit</td></tr>
  </tbody>
</table>

<p>At 15 cycles (0.5 µs), the charging time constant (50 kΩ + 6 kΩ) × 4 pF is 224 ns, so the capacitor closes only about 89% of the gap between its previous voltage and the input; 11% of that step is still there when the switch opens (derived, ignoring pin and PCB capacitance). On a scan that alternates between a 3 V channel and a 0 V channel, an 11% residual of a 3 V step is about 400 LSB (derived). At 84 cycles the same model leaves a residual of about 4 × 10<sup>−6</sup> of the step, under 1/4 LSB. So the unbuffered divider works, but only with 84-cycle sampling and no margin on the 50 kΩ limit.</p>

<p><strong>Buffered with an MCP6002 on 3.3 V.</strong> The follower input sees the divider but draws ±1 pA typical, so the divider error from bias current is negligible (derived: 50 nV). The ADC now sees the op amp output. The errors move to the amplifier:</p>

<ul>
  <li><strong>Offset:</strong> V<sub>OS</sub> is ±4.5 mV maximum. One LSB at 3.3 V / 4096 is 0.806 mV, so offset alone is up to ±5.6 LSB (derived). Calibrate it out, or pick a lower-offset part if that matters.</li>
  <li><strong>Finite gain:</strong> with A<sub>OL</sub> ≥ 88 dB the follower's gain is 0.99996 (0.004% low, derived), negligible at 12 bits.</li>
  <li><strong>Common-mode range:</strong> the input range is V<sub>SS</sub> − 0.3 V to V<sub>DD</sub> + 0.3 V, so 0 V to 3 V is inside. Datasheet §4.1.3 notes the input stage hands over between its two differential pairs at V<sub>CM</sub> = V<sub>DD</sub> − 1.1 V, which is 2.2 V on a 3.3 V supply (derived), and advises avoiding that region for best linearity. This signal crosses it.</li>
  <li><strong>Output swing:</strong> covered below. The bottom of the range does not read 0.</li>
  <li><strong>Sampling time:</strong> about 56 cycles, from the settling estimate above. The buffer saved one SMP step.</li>
</ul>

<p><strong>Power.</strong> The divider draws 6 V / 200 kΩ = 30 µA at full scale (derived). The MCP6002 draws 100 µA typical quiescent current per amplifier. In a battery monitor, the buffer costs more current than the divider it protects. The alternatives are the unbuffered divider at 84 cycles, or AN2834 §4.4.3's high-impedance workaround: a large capacitor on the pin that absorbs the sampling capacitor's charge. AN2834's example, with a 16 pF sampling capacitor, arrives at 150 nF, and it warns the capacitor recharges only slowly between conversions, which limits the sample rate.</p>

<p><strong>Conclusion.</strong> With the divider alone at the ADC's impedance limit, a buffer adds margin and removes the channel-to-channel memory effect, at the cost of about 5.6 LSB of untrimmed offset, a bottom-of-range floor and more current than the divider itself.</p>

<h2>Buffering a reference or a bias voltage</h2>

<p>The same arrangement turns a resistor divider into a stiff voltage. The MCP6002 datasheet (§4.5) shows it for an unused amplifier in a quad package: a resistor divider sets V<sub>REF</sub> = V<sub>DD</sub> × R<sub>2</sub>/(R<sub>1</sub> + R<sub>2</sub>) "and the op amp buffers that reference voltage". Typical jobs are a mid-supply bias for AC-coupled single-supply circuits, a threshold for a comparator, or the reference pin of an ADC or DAC.</p>

<p>A SAR ADC's reference input is not a DC load. Each bit trial switches capacitors onto it, and DS8626 Table 67 gives the STM32F4 V<sub>REF+</sub> current as 300 µA typical, 500 µA maximum in conversion. A reference buffer therefore always ends up driving a decoupling capacitor, and that capacitor is a capacitive load on the op amp: the next section applies directly. The decoupling itself is covered on <a href="/posts/decoupling-capacitors/">decoupling capacitors</a>. For the op amp's own supply, the MCP6002 datasheet (§4.4) asks for 0.01 µF to 0.1 µF within 2 mm of the supply pin and 1 µF or more within 100 mm.</p>

<h2>Stability at unity gain: unity-gain-stable vs decompensated parts</h2>

<p>A follower feeds back the whole output (feedback factor β = 1), so its loop gain is the op amp's full open-loop gain at every frequency. That is the most demanding case for stability. Microchip's <a href="https://ww1.microchip.com/downloads/en/AppNotes/00723a.pdf">AN723</a> defines the property: an amplifier is unity-gain stable if it "does not oscillate when the non-inverting input is used for the signal input and the inverting input is connected directly to the output", which implies a phase shift between 0° and −180° at the frequency where open-loop gain crosses 0 dB. For the buffer application it is blunt: "the amplifier selected must be unity gain stable."</p>

<p>Some amplifiers are deliberately decompensated for more speed and are stable only above a minimum gain. TI's <a href="https://www.ti.com/lit/ds/symlink/opa637.pdf">OPA627/OPA637 datasheet</a> (SBOS165D) shows the split cleanly: "The OPA627 is unity-gain stable. The OPA637 is stable in gains ≥ 5." Wiring an OPA637 as a follower is a design error even though the pinout and DC specifications look interchangeable. Check the datasheet's front page or device table for "unity-gain stable", a minimum stable gain, or a phase-margin figure quoted at G = +1. The MCP6002 quotes 90° at G = +1 with a 60 pF, 10 kΩ load.</p>

<p>AN723's suggested test is a square wave into the buffer: overshoot and ringing on the output reflect the phase margin.</p>

<h2>Driving capacitive loads: the isolation resistor</h2>

<p>The MCP6002 datasheet (§4.3) states the mechanism: "As the load capacitance increases, the feedback loop's phase margin decreases and the closed-loop bandwidth is reduced," producing gain peaking, overshoot and ringing, and "a unity gain buffer (G = +1) is the most sensitive to capacitive loads." The front page quotes 45° phase margin (typical) with a 500 pF load. Above about 100 pF at G = +1, the datasheet recommends a small series resistor R<sub>ISO</sub> between the op amp output and the load, which "improves the feedback loop's phase margin (stability) by making the output load resistive at higher frequencies". Its Figure 4-4 plots recommended R<sub>ISO</sub> against normalised load capacitance C<sub>L</sub>/G<sub>N</sub>, where G<sub>N</sub> is the noise gain: the signal gain for non-inverting stages, 1 + |gain| for inverting ones.</p>

<p>AN884 models why. The closed-loop output impedance rises with frequency like an inductor; with a capacitive load that forms an LC resonance, and the amplifier's output resistance damps it poorly. Its worked example uses a different Microchip part, the MCP6271, and gives estimated responses at G<sub>N</sub> = 1 with no compensation:</p>

<table>
  <thead>
    <tr><th>C<sub>L</sub></th><th>Estimated peaking</th><th>Estimated step overshoot</th></tr>
  </thead>
  <tbody>
    <tr><td>10 pF</td><td>0.0 dB</td><td>0%</td></tr>
    <tr><td>100 pF</td><td>0.0 dB</td><td>5%</td></tr>
    <tr><td>1 nF</td><td>7.5 dB</td><td>50%</td></tr>
    <tr><td>10 nF</td><td>17.3 dB</td><td>81%</td></tr>
  </tbody>
</table>

<p>The same application note's estimates at G<sub>N</sub> = 10 are much milder for the same capacitance, which is why the problem is mostly a buffer problem. AN884 gives R<sub>ISO</sub> design equations; the datasheet's advice for the specific part is to pick R<sub>ISO</sub> from Figure 4-4, then "double-check the resulting frequency response peaking and step response overshoot" on the bench or with the SPICE model.</p>

<p>Placement matters: R<sub>ISO</sub> sits outside the feedback loop, after the point where the inverting input is connected. With a purely capacitive load it carries no DC current and causes no DC error; with a resistive load in parallel it forms a divider. In an ADC driver, R<sub>ISO</sub> plus the pin capacitor is the familiar "op amp, series resistor, capacitor at the pin" network, so the resistor doubles as part of the charge-reservoir filter.</p>

<h2>Worked example 2 (failure): a buffer that rings, and one that can't reach 0 V</h2>

<p><strong>Ringing.</strong> A designer applies AN2834's high-impedance workaround and puts 150 nF on the ADC pin, then decides to buffer the divider as well and connects the MCP6002 output straight to that capacitor. That is 1,500 times the 100 pF point at which the datasheet starts recommending R<sub>ISO</sub> at G = +1 (derived). AN884's MCP6271 estimates already show 81% overshoot at 10 nF, fifteen times smaller. Expect heavy ringing or sustained oscillation, with ADC readings that jump between conversions because the pin voltage is moving. The fix is R<sub>ISO</sub> between the op amp and the capacitor, sized from Figure 4-4 and checked on the bench, or dropping either the buffer or the large capacitor; each solves the kickback problem alone. Note also that recharging 150 nF is slew- and current-limited: the datasheet's peak-detector example shows a 25 mA short-circuit current into 0.1 µF gives only 0.25 V/µs (§4.7.3).</p>

<p><strong>The floor.</strong> A sensor whose output runs from 0 V to 1 V is buffered by the MCP6002 on a single 3.3 V supply. The datasheet specifies the output swing as V<sub>SS</sub> + 25 mV maximum and V<sub>DD</sub> − 25 mV minimum (at V<sub>DD</sub> = 5.5 V, 10 kΩ load to V<sub>DD</sub>/2, 0.5 V input overdrive). Below about 25 mV the output stops following. At 0.806 mV per LSB that is up to about 31 codes at the bottom of the range that read as roughly 31 regardless of the input (derived, using the 5.5 V figure; the datasheet's Figure 2-14 plots headroom against output current). It is worse than the swing limit suggests, because the DC open-loop gain of 88 dB minimum is only specified for V<sub>OUT</sub> = 0.3 V to V<sub>DD</sub> − 0.3 V. Within 0.3 V of a rail, follower accuracy is not guaranteed by the table.</p>

<p>Both the input and output are "rail-to-rail", and the MCP6002 is designed to avoid phase reversal when the inputs go beyond the supplies (§4.1.1), but neither claim means accuracy at 0 V. Remedies: a small negative supply for the op amp, offsetting the signal so zero sits above the floor, or characterising the floor and clipping in firmware.</p>

<h2>Practical checklist for an op amp buffer</h2>

<ul>
  <li>Confirm the part is unity-gain stable. A decompensated part is not a buffer.</li>
  <li>Check the input common-mode range and output swing against the whole signal range, including within 0.3 V of each rail where open-loop gain may not be specified.</li>
  <li>For an ADC driver, size the amplifier's bandwidth against the sampling time: settling to 1/4 LSB at 12 bits takes about 9.7 closed-loop time constants in a single-pole model.</li>
  <li>Add up the amplifier's offset in LSB before deciding the buffer improved accuracy.</li>
  <li>Anything capacitive on the output (cables, ADC reservoir capacitors, reference decoupling) gets an R<sub>ISO</sub> once it exceeds the datasheet's threshold, checked with a step response.</li>
  <li>Bypass the op amp supply pin per the datasheet, and count its quiescent current in the power budget.</li>
</ul>
`;
