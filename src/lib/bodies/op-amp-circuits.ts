// v3.C — fundamentals: op amp circuits (op-amp cluster hub).
// Primary keyword: "op amp circuits". Secondaries: "op amp configurations".
// Sources fetched 2027-01-01: Microchip MCP6001/1R/1U/2/4 datasheet DS20001733L (reference
// part for every device parameter: GBWP, slew, VOS, IB, AOL, VCMR, output swing, phase
// reversal, RISO, bypass, PCB leakage, filter bandwidth guidance); TI SBOA092B "Handbook of
// Operational Amplifier Applications" (Carter, Brown); TI SLOA011B "Understanding Operational
// Amplifier Specifications"; TI SLOA030A "Single-Supply Op Amp Design Techniques"; TI SLOA024B
// "Analysis of the Sallen-Key Architecture"; TI SBOA122 "Transimpedance Considerations for
// High-Speed Amplifiers"; TI LM358/LM358B datasheet SLOS068AB (used only for the
// non-rail-to-rail substitution failure case).
// ADI MT-series tutorials were not reachable (connection refused) — nothing cited from them.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "op-amp-circuits",
  title: "Op Amp Circuits: Configurations, Equations and Limits",
  excerpt:
    "The two ideal op amp rules, ten op amp configurations with their equations, and the single-supply limits that break them on a 3.3 V or 5 V board.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Why does my op amp circuit work on paper but clip on the board?",
      a: "Usually an output or input has hit a supply-dependent limit the ideal model ignores. Even a rail-to-rail part has them: the MCP6002's output is specified to within 25 mV of each rail at a 10 kΩ load, its headroom grows with output current, and its open-loop gain is only specified for outputs from 0.3 V to VDD − 0.3 V. A non-rail-to-rail part such as the LM358B is far worse on 3.3 V or 5 V: its output stays more than a volt below the positive rail.",
    },
    {
      q: "Can I use a spare op amp as a comparator?",
      a: "It will switch, but TI's op amp handbook strongly discourages it: an op amp is compensated for closed-loop linear use, saturation recovery is usually unspecified, and some outputs draw heavy current while driving a rail. The MCP6002 datasheet gives no recovery time, and its 0.6 V/µs slew rate is slow for a comparator; its own unused-amplifier guidance notes that the comparator-style connection may draw more current. Use a comparator, or clamp the op amp so it never saturates.",
    },
    {
      q: "What does rail-to-rail actually mean on an op amp datasheet?",
      a: "It is two separate claims. Rail-to-rail input means the input common-mode range includes both supply rails; the MCP6002 achieves VSS − 0.3 V to VDD + 0.3 V with two CMOS input stages in parallel. Rail-to-rail output means the output swings close to both rails, within a load-dependent margin the datasheet specifies, 25 mV for the MCP6002 at 5.5 V and 10 kΩ. A part can have one without the other; the LM358B's input range includes ground, but it has neither a rail-to-rail input nor a rail-to-rail output.",
    },
    {
      q: "Do I need a negative supply for an op amp circuit?",
      a: "No, but without one the output cannot go below ground, so any signal that should swing both ways has to be shifted up. The usual method is to bias the circuit at a reference between the rails, often mid-supply, so zero signal sits in the middle of the output range. TI's single-supply design note treats this biasing as the normal case, and the MCP6002 datasheet states the part is typically used on a single positive supply.",
    },
    {
      q: "Why is the differentiator the op amp circuit that gives trouble?",
      a: "Its gain rises at 20 dB per decade, so it amplifies high-frequency noise most, and its response meets the op amp's falling open-loop gain at a rate of closure near 40 dB per decade, which TI's handbook identifies as likely unstable. Adding a resistor in series with the input capacitor, a capacitor across the feedback resistor, or both, limits the high-frequency gain and fixes both problems.",
    },
  ],
};

export const body = `
<p><strong>Op amp circuits are built from one idea: an operational amplifier with negative feedback adjusts its output until its two inputs sit at the same voltage, while drawing essentially no current into either input.</strong> From those two rules you can derive the inverting and non-inverting amplifier, the voltage follower, summing and difference amplifiers, integrators, differentiators, transimpedance amplifiers and active filters, each set by a few external resistors and capacitors. What the ideal rules do not tell you is where a real part stops obeying them: finite gain-bandwidth, limited output swing and a restricted input common-mode range, which on a 3.3 V or 5 V embedded board are usually the first things that bite.</p>

<p>This page is the hub for the op amp pages on this site. It states the rules, catalogues the common op amp configurations with the key equation for each, then covers what an embedded designer runs into: single-supply operation, rail-to-rail specifications, biasing at mid-supply, and driving a microcontroller ADC. Every device parameter quoted comes from one reference part, Microchip's <a href="https://ww1.microchip.com/downloads/en/DeviceDoc/MCP6001-1R-1U-2-4-1-MHz-Low-Power-Op-Amp-DS20001733L.pdf">MCP6001/2/4 (DS20001733L)</a>, a dual in the MCP6002, the same part used across the op amp pages here. The one exception is a failure example that shows what happens when a non-rail-to-rail part is substituted.</p>

<h2>The two rules every op amp circuit is built on</h2>

<p>TI's <a href="https://www.ti.com/lit/an/sboa092b/sboa092b.pdf">Handbook of Operational Amplifier Applications (SBOA092B)</a> defines the ideal op amp as having infinite gain, infinite input impedance, zero output impedance, infinite bandwidth and zero offset, and reduces circuit analysis to two "summing point restraints":</p>

<ol>
  <li><strong>No current flows into either input terminal.</strong></li>
  <li><strong>When negative feedback is applied, the differential input voltage approaches zero.</strong></li>
</ol>

<p>TI's <a href="https://www.ti.com/lit/an/sloa011b/sloa011b.pdf">Understanding Operational Amplifier Specifications (SLOA011B)</a> calls the second rule a <em>virtual short</em>: the inputs are at the same voltage but are not connected. When the non-inverting input is grounded, the inverting input becomes a <em>virtual ground</em>. The handbook is explicit that the second rule needs feedback. Open loop, any non-zero input drives the output into saturation and "the amplifier acts as a switch".</p>

<h3>Where the rules break</h3>

<p>The virtual short holds only because the open-loop gain is large. The handbook's worked example shows the summing-junction voltage is the output divided by the open-loop gain, and warns that "at high frequencies, the open loop gain falls off and the summing point voltage and current increases accordingly". On the MCP6002 the rules fail in four ways:</p>

<ul>
  <li><strong>Gain-bandwidth runs out.</strong> The open-loop gain is 88 dB minimum at DC but falls with frequency; the gain-bandwidth product is 1.0 MHz typical. The loop gain available to hold the virtual short shrinks as signal frequency rises.</li>
  <li><strong>The output hits a limit.</strong> The output swing is specified to VSS + 25 mV and VDD − 25 mV at VDD = 5.5 V with a 10 kΩ load to mid-supply, and the headroom grows with output current (datasheet Figure 2-14). The open-loop gain is only specified for outputs from 0.3 V to VDD − 0.3 V.</li>
  <li><strong>The inputs leave their common-mode range.</strong> The MCP6002's range is VSS − 0.3 V to VDD + 0.3 V: rail-to-rail, but not unlimited.</li>
  <li><strong>The inputs are not perfect.</strong> Input offset voltage is up to ±4.5 mV at 25 °C. Input bias current is ±1.0 pA typical at 25 °C, but 19 pA at 85 °C and 1100 pA at 125 °C. These DC errors are multiplied by the circuit's gain, not corrected by feedback: the handbook notes that noise, drift and offset "will not be affected by loop gain".</li>
</ul>

<h2>Op amp configurations at a glance</h2>

<p>Each configuration below is described as a schematic in words, with its ideal equation. The symbols follow the handbook: EI is the input, EO the output, RI the input resistor and RO the feedback resistor. Where a dedicated page on this site owns the topic, the last column links to it.</p>

<table>
  <thead>
    <tr><th>Configuration</th><th>Ideal equation</th><th>Input impedance</th><th>Detail page</th></tr>
  </thead>
  <tbody>
    <tr><td>Inverting amplifier</td><td>EO = −(RO / RI) × EI</td><td>RI</td><td><a href="/posts/inverting-vs-non-inverting-op-amp/">inverting vs non-inverting</a></td></tr>
    <tr><td>Non-inverting amplifier</td><td>EO = (1 + RO / RI) × EI</td><td>Very high</td><td><a href="/posts/inverting-vs-non-inverting-op-amp/">inverting vs non-inverting</a></td></tr>
    <tr><td>Voltage follower (buffer)</td><td>EO = EI</td><td>Very high</td><td><a href="/posts/op-amp-buffer/">op amp buffer</a></td></tr>
    <tr><td>Summing amplifier</td><td>EO = −RO × (E1/R1 + E2/R2 + E3/R3)</td><td>Each input sees its own resistor</td><td><a href="/posts/summing-op-amp/">summing op amp</a></td></tr>
    <tr><td>Difference amplifier</td><td>EO = (RO / RI) × (E2 − E1)</td><td>Unequal: RI and RI + RO</td><td>This page</td></tr>
    <tr><td>Integrator</td><td>EO = −(1 / RI·CO) ∫ EI dt</td><td>RI</td><td><a href="/posts/op-amp-integrator/">op amp integrator</a></td></tr>
    <tr><td>Differentiator</td><td>EO = −RO·CI × dEI/dt</td><td>Falls with frequency</td><td>This page</td></tr>
    <tr><td>Transimpedance</td><td>EO = −I × RF</td><td>Virtual ground</td><td>This page</td></tr>
    <tr><td>Sallen-Key low-pass</td><td>fc = 1 / (2π√(R1R2C1C2))</td><td>Depends on network</td><td>This page</td></tr>
    <tr><td>Comparator (open loop)</td><td>Output saturates high or low</td><td>Very high</td><td>Use a real comparator</td></tr>
  </tbody>
</table>

<p>How gain is set in general, including the error from finite open-loop gain, is covered on the <a href="/posts/op-amp-gain-formula/">op amp gain formula</a> page. The sections below give the schematic and the one thing to know about each.</p>

<h3>Inverting amplifier</h3>

<p>The signal goes through RI to the inverting input; RO runs from the output back to the inverting input; the non-inverting input is grounded (or tied to a reference on a single supply). Because the inverting input is a virtual ground, the current EI/RI must all flow through RO, giving a gain of −RO/RI. The source sees RI as the input impedance, and both inputs sit at the reference voltage, so the input common-mode voltage never moves with the signal. The full derivation and comparison are on <a href="/posts/inverting-vs-non-inverting-op-amp/">inverting vs non-inverting op amp</a>.</p>

<h3>Non-inverting amplifier</h3>

<p>The signal drives the non-inverting input directly; RO and RI form a divider from the output to ground with its tap on the inverting input. With no input current the divider is unloaded, and the virtual short forces its tap to EI, so the gain is 1 + RO/RI, never below one. The MCP6002 datasheet's front-page typical application is this circuit. Input impedance is very high. The catch is that both inputs follow the signal, so, as the handbook puts it, "the common mode limit must be observed".</p>

<h3>Voltage follower (buffer)</h3>

<p>The output is wired straight to the inverting input and the signal drives the non-inverting input: a non-inverting amplifier with RO = 0 and RI infinite, so EO = EI. Its job is isolation: a high-impedance source drives a low-impedance load without being loaded. The handbook shows that output impedance is divided by the loop gain, and in a follower the loop gain equals the full open-loop gain. Choosing and stabilising a buffer is covered on <a href="/posts/op-amp-buffer/">op amp buffer</a>.</p>

<h3>Summing amplifier</h3>

<p>Several inputs, each through its own resistor, feed the same inverting input, with one feedback resistor. Each input's current En/Rn lands at the virtual ground, and the currents add in RO. Each source sees only its own resistor, and the handbook notes that "no interaction occurs between them". Scaling, averaging and level-shifting with a summer are on <a href="/posts/summing-op-amp/">summing op amp</a>.</p>

<h3>Difference amplifier</h3>

<p>E1 drives the inverting input through RI with RO as feedback; E2 drives a matched RI/RO divider into the non-inverting input. Superposition gives EO = (RO/RI)(E2 − E1). Two properties matter in practice, both stated in the handbook. The input pins sit at E2·RO/(RI + RO), so the common-mode limit applies. And the two sources see different impedances: E2 sees RO + RI, while E1 sees RI into a node that moves. The cancellation in that superposition relies on the two RO/RI ratios being equal; if they differ, part of the voltage common to E1 and E2 survives into the output (this follows from the same superposition). The MCP6002 datasheet shows a related instrumentation amplifier built from follower-buffered inputs.</p>

<h3>Integrator</h3>

<p>An inverting amplifier with a capacitor CO as the feedback element: the input current EI/RI charges CO, so the output is the negative time integral of the input scaled by 1/RICO. The handbook's simple integrator uses RI = 100 kΩ and CO = 1 µF, giving EO = −10 ∫ EI dt. Its Bode plot falls at 20 dB per decade and crosses unity gain where the capacitor's reactance equals RI; ideally, gain is infinite at DC. The handbook warns that "current offset is stored in the feedback capacitor causing output voltage error", and its remedies are a low-drift chopper-stabilised amplifier, bias-current networks, and a switch across the capacitor to reset it to zero. See <a href="/posts/op-amp-integrator/">op amp integrator</a>.</p>

<h3>Differentiator</h3>

<p>Swap the elements: a capacitor CI in the input and a resistor RO as feedback, giving EO = −RO·CI dEI/dt. The handbook calls it "the one that will operate least successfully with real components". Gain rises at 20 dB per decade, so it amplifies noise, and the rate of closure with the open-loop curve is about 40 dB per decade, "making the simple differentiator inherently unstable". The handbook's fix is a "stop": a resistor in series with CI (corner at 1/(2πRICI)), a capacitor across RO, or both, which turns the rising gain flat or falling above the corner.</p>

<h3>Comparator: why not to use an op amp as one</h3>

<p>An op amp with no feedback and a reference on one input will switch its output between the rails, but TI's handbook states that TI "strongly discourages this practice". Its reasons: once pushed to saturation the op amp's behaviour is unpredictable, recovery time from saturation is generally not specified, the output "may latch up", and rail-to-rail output stages can draw heavy current while driving into a rail. The MCP6002 datasheet specifies no saturation recovery time. Its guidance for an unused amplifier in a package offers a comparator-style connection, but notes it "may draw more current" than configuring the amplifier as a buffer. If an op amp must do this job, the handbook shows external diode clamps that stop the output saturating. Otherwise, use a comparator.</p>

<h3>Transimpedance amplifier</h3>

<p>A current source, usually a photodiode, connects to the inverting input, with a feedback resistor RF to the output and the non-inverting input at ground or a reference. The virtual ground holds the photodiode at a fixed voltage, and all its current flows through RF, so EO = −I × RF (derived from the two rules). The MCP6002's 1 pA typical bias current is what makes large RF values practical; the datasheet lists photodiode amplifiers among its applications. TI's <a href="https://www.ti.com/lit/an/sboa122/sboa122.pdf">SBOA122</a> shows the catch: the source capacitance CS (photodiode plus the op amp's input capacitances and board parasitics) makes the loop unstable unless a feedback capacitor CF is added. For a Butterworth response it gives GBP = 2π × f-3dB² × RF × CS. Solving for bandwidth with the MCP6002's 1.0 MHz, RF = 1 MΩ and an assumed CS of 10 pF (the source capacitance SBOA122 uses in its own comparison) gives f-3dB = √(1.0 MHz / (2π × 1 MΩ × 10 pF)) ≈ 126 kHz (derived).</p>

<h3>Active filters: Sallen-Key</h3>

<p>TI's <a href="https://www.ti.com/lit/an/sloa024b/sloa024b.pdf">SLOA024B</a> explains why the op amp is needed: a passive two-stage RC low-pass always has Q below 1/2 (Q = 1/3 with equal parts), and most filters need more. The unity-gain Sallen-Key low-pass puts R1 and R2 in series to the non-inverting input, with C1 from the non-inverting input to ground and C2 from the R1–R2 junction back to the output, so positive feedback through C2 raises Q near the corner. The corner is fc = 1/(2π√(R1R2C1C2)). With all components equal, fc = 1/(2πRC) and Q = 1/(3 − K), where K is the pass-band gain set by the non-inverting feedback resistors. SLOA024B's sensitivity warning is worth reading before choosing K: at K = 2.9 the nominal Q of 10 becomes 16 in the worst case with 1% resistors; at K = 3 the circuit oscillates.</p>

<p>The MCP6002 datasheet adds the op amp side: "usually, the op amp bandwidth is 100x the filter cutoff frequency (or higher) for good performance", and 10× is possible at the cost of tolerance sensitivity. With a 1 MHz GBWP that puts a comfortable unity-gain cutoff at 10 kHz or below (derived). The datasheet's own example is a 100 kHz second-order Butterworth, at the 10× limit.</p>

<h2>Real limits that decide whether an op amp circuit works</h2>

<h3>Gain-bandwidth and noise gain</h3>

<p>SLOA011B defines the feedback factor b as the fraction of the output fed back to the inverting input, b = R1/(R1 + R2), and shows that with large open-loop gain the non-inverting gain is 1/b and the inverting gain is −(1 − b)/b. 1/b is the <em>noise gain</em>, the gain the op amp's own input errors see (SBOA122 draws it as 1 + ZF/ZG). The MCP6002 datasheet states the practical rule: "For noninverting gains, GN and the signal gain are equal. For inverting gains, GN is 1+|Signal Gain| (e.g., -1 V/V gives GN = +2 V/V)." For a dominant-pole op amp, closed-loop bandwidth is approximately GBW divided by the noise gain, not by the signal gain. That is why a unity-gain inverter has half the bandwidth of a voltage follower, which the handbook states directly. The derivation is on <a href="/posts/inverting-vs-non-inverting-op-amp/">inverting vs non-inverting op amp</a>.</p>

<h3>Slew rate</h3>

<p>Slew rate caps how fast the output can move, whatever the gain. SLOA011B notes that the maximum output-swing bandwidth is limited by slew rate. For a sine of peak amplitude VP the steepest slope is 2πfVP, so with the MCP6002's 0.6 V/µs a 1.5 V-peak sine distorts above 0.6 V/µs ÷ (2π × 1.5 V) ≈ 64 kHz (derived). That is well below what the 1 MHz GBWP alone would suggest.</p>

<h3>Output swing and input common-mode range</h3>

<p>These two limits sit at opposite ends of the op amp, and a circuit has to satisfy both. SLOA011B explains that the input range depends on the input transistor structure, and that rail-to-rail input parts use complementary input pairs so at least one pair stays active near either rail. The MCP6002 datasheet describes its version: "two differential CMOS input stages in parallel", one for low and one for high common-mode voltage. Its numbers:</p>

<table>
  <thead>
    <tr><th>MCP6002 parameter (25 °C)</th><th>Datasheet value</th><th>On a 3.3 V supply (derived)</th></tr>
  </thead>
  <tbody>
    <tr><td>Input common-mode range</td><td>VSS − 0.3 V to VDD + 0.3 V</td><td>−0.3 V to 3.6 V</td></tr>
    <tr><td>Input-stage transition</td><td>VCM = VDD − 1.1 V</td><td>2.2 V</td></tr>
    <tr><td>Output swing</td><td>VSS + 25 mV to VDD − 25 mV (VDD = 5.5 V, RL = 10 kΩ to VDD/2)</td><td>Not specified at 3.3 V; headroom grows with load current</td></tr>
    <tr><td>Output range for specified AOL</td><td>0.3 V to VDD − 0.3 V</td><td>0.3 V to 3.0 V</td></tr>
    <tr><td>Output short-circuit current</td><td>±6 mA at 1.8 V, ±23 mA at 5.5 V (typ)</td><td>Between the two</td></tr>
  </tbody>
</table>

<p>Two rows are easy to miss. The input-stage transition at VDD − 1.1 V is where the datasheet advises avoiding operation "for the best distortion and gain linearity, with noninverting gains". And "rail-to-rail output" does not mean the output is accurate at the rail: the gain the virtual short depends on is only guaranteed 0.3 V inside each rail.</p>

<h3>Phase reversal and input overdrive</h3>

<p>Some op amps invert their output when an input goes past the common-mode limit. The MCP6002 datasheet states the part "is designed to prevent phase reversal when the input pins exceed the supply voltages" and shows it in Figure 2-21. Overdrive is still limited: the absolute-maximum input range is VSS − 1.0 V to VDD + 1.0 V at ±2 mA. The datasheet recommends series resistors and clamp diodes to VDD on the inputs, and warns that "a significant amount of current can flow out of the inputs" when the common-mode voltage is below ground. Not every op amp behaves this way: the LM358B datasheet says that if both inputs leave the valid range, "the output phase is undefined".</p>

<h2>Single-supply op amp circuits on a 3.3 V or 5 V rail</h2>

<p>TI's <a href="https://www.ti.com/lit/an/sloa030a/sloa030a.pdf">Single-Supply Op Amp Design Techniques (SLOA030A)</a> states the basic constraint: with a single positive supply the output is limited to the range between ground and the supply, which "precludes negative output voltages". Negative <em>input</em> voltages are still possible as long as the op amp's own input pins never go too far negative, and it warns that inputs are "highly susceptible to reverse voltage breakdown", including during start-up.</p>

<p>The standard answer is to bias the circuit at a reference between the rails. The handbook describes AC amplifiers on a single supply that use "a source of half-supply" as a floating virtual ground, and the MCP6002 datasheet's unused-amplifier circuit is exactly that reference generator: a resistor divider buffered by the op amp, VREF = VDD × R2/(R1 + R2). For DC-coupled circuits, SLOA030A turns the problem into a straight-line fit: from two (input, output) points, solve VOUT = m·VIN + b, and the signs of m and b select one of four circuit forms. Its own example maps a 0.1 V to 0.2 V sensor onto a 1 V to 4 V ADC range and gets VOUT = 30·VIN − 2.</p>

<p>SLOA030A also shows why rail-to-rail parts matter here. Testing an inverting stage on 5 V, the older LM358, TL07X and TLC272 "had output voltage spans of 2.3 V to 3.75 V", while a rail-to-rail part plotted an ideal curve. Its conclusion is that limited swing "is one of the worst deficiencies a single-supply op amp can have". The MCP6002 runs from 1.8 V to 6.0 V with rail-to-rail input and output, so it can share the MCU's 3.3 V rail, provided the design respects the 0.3 V linear-output margin above.</p>

<h2>Driving an MCU ADC with an op amp</h2>

<p>A SAR ADC's sample-and-hold capacitor is charged through the source during a short acquisition window, so the driver has to settle within that window. The <a href="/posts/sar-adc-successive-approximation/">SAR ADC page</a> works through the maximum source impedance for an STM32 ADC. From the op amp side, four things are worth checking:</p>

<ul>
  <li><strong>Swing versus ADC range.</strong> If the ADC range runs rail to rail, the bottom and top 0.3 V are outside the MCP6002's specified-gain region, so codes near 0 and full scale are less accurate. Scale the signal to stay inside it, or accept the loss.</li>
  <li><strong>Settling.</strong> The MCP6002 datasheet has no settling-time specification. Estimate from GBWP and slew rate, and confirm on the bench.</li>
  <li><strong>Capacitive load.</strong> The MCP6002 keeps 45° phase margin typical with a 500 pF load. For large capacitive loads, "e.g., >100 pF when G = +1", the datasheet recommends a small series output resistor RISO and gives values against load capacitance divided by noise gain (Figure 4-4).</li>
  <li><strong>Overdrive of the ADC pin.</strong> Run the op amp from the same rail as the ADC. The MCP6002's output then cannot exceed the ADC's supply, which a 5 V op amp driving a 3.3 V ADC could.</li>
</ul>

<h2>Decoupling and layout</h2>

<p>The MCP6002 datasheet asks for a local bypass capacitor of 0.01 µF to 0.1 µF "within 2 mm" of the supply pin, plus a bulk capacitor of 1 µF or more within 100 mm, which can be shared with nearby analog parts. For low-bias-current circuits it also flags PCB surface leakage: a typical 10^12 Ω between nearby traces with 5 V across it passes 5 pA, more than the part's 1 pA typical bias current, and the fix is a guard ring around sensitive inputs. Why the bypass capacitor has to be close, and what its ESL does, is on <a href="/posts/decoupling-capacitors/">decoupling capacitors</a>.</p>

<h2>Worked examples</h2>

<h3>Example 1: buffering a high-impedance divider on 3.3 V</h3>

<p>A battery monitor uses two equal resistors of 1 MΩ each as a divider to keep quiescent current low, and an MCP6002 follower on the MCU's 3.3 V rail drives the ADC. The divider's Thevenin resistance is 500 kΩ. The follower's common-mode input impedance is 10^13 Ω, so loading is negligible. Bias-current error at 25 °C is 1 pA × 500 kΩ = 0.5 µV; at 125 °C it is 1100 pA × 500 kΩ = 0.55 mV, still under 1 LSB of a 12-bit ADC with a 3.3 V reference (3.3 V / 4096 ≈ 0.81 mV). Board leakage at the datasheet's typical 10^12 Ω is 3.3 V / 10^12 Ω = 3.3 pA, or about 1.7 µV across 500 kΩ. All derived. The dominant error is offset: ±4.5 mV at unity gain is up to about ±5.6 LSB, so calibrate if that matters. Leakage only becomes significant at much higher node impedances, which is where the datasheet's guard ring earns its place. If the divider midpoint sits near 2.2 V, the input-stage transition, expect slightly worse linearity there.</p>

<h3>Example 2 (failure): substituting an LM358B on the 3.3 V rail</h3>

<p>A later revision swaps the MCP6002 for an LM358B to save cost, keeping the follower on 3.3 V and the 0 to 3.3 V signal. The <a href="https://www.ti.com/lit/ds/symlink/lm358.pdf">LM358B datasheet (SLOS068AB)</a> allows supplies from 3 V, but its input common-mode range at 25 °C is V− to V+ − 1.5 V, so the valid input range becomes 0 V to 1.8 V (derived). Above 1.8 V both follower inputs are out of range, and that datasheet says the output phase is then undefined. Its output stays 1.35 V typical, 1.42 V maximum below V+ at 50 µA, but that is characterised only at 5 V to 36 V. If that headroom carries over to 3.3 V (an estimate; the datasheet gives no 3.3 V figure), the output tops out around 1.9 V. Either way, just over half the ADC range survives. The lesson for a bill-of-materials change: the rail-to-rail specification is load-bearing, and a "pin-compatible dual op amp" is not a drop-in replacement.</p>

<h3>Example 3 (failure): a spare op amp as a threshold detector</h3>

<p>A design uses the second half of an MCP6002, open loop on 3.3 V, to flag when a sensor voltage crosses a threshold. On each crossing the output has to move most of the way across the 3.3 V rail, about 3.3 V ÷ 0.6 V/µs ≈ 5.5 µs of slewing (derived). Saturation recovery, which the datasheet does not specify, comes on top of that. Near the threshold, with no hysteresis, input noise can toggle the output several times per crossing, so an interrupt on that pin sees multiple edges several microseconds late. A part designed as a comparator, with hysteresis added, is built for this job, which is the handbook's point.</p>

<h2>Practical checklist for op amp circuits on embedded boards</h2>

<ul>
  <li>Write the input and output voltage range of every op amp node and check both against the datasheet's common-mode range, output swing and specified-gain output range, at your supply voltage and load current.</li>
  <li>Compute bandwidth as GBW / noise gain, and check full-power bandwidth against slew rate separately.</li>
  <li>Multiply input offset voltage, and bias current times resistance at your maximum temperature, by the noise gain before deciding the part is precise enough.</li>
  <li>On a single supply, bias signals that swing both ways at a reference, and derive that reference from the same source as the ADC reference where you can, so the two track.</li>
  <li>Never leave a configuration open loop unless the part is designed for it; use a comparator.</li>
  <li>Put a 0.01 µF to 0.1 µF ceramic within 2 mm of the supply pin, guard high-impedance inputs, and treat a swap to a non-rail-to-rail part as a redesign.</li>
</ul>
`;
