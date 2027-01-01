// v3.C — fundamentals: NPN vs PNP transistor.
// Primary keyword: "pnp vs npn transistor". Secondaries: "pnp transistor".
// Sources fetched 2027-01-01: onsemi 2N3903/2N3904 data sheet (2N3903/D Rev. 9);
// onsemi/Fairchild 2N3906/MMBT3906/PZT3906 data sheet (Rev. 1.2.2); onsemi BC327
// data sheet (BC327-FCS/D Rev. 2); ST AN4899 Rev 4 "Guidelines for GPIO hardware
// settings and low-power consumption"; ChipWhisperer-Husky documentation (crowbar port).
// Resistor values and currents below are derived from those datasheet figures.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "npn-vs-pnp-transistor",
  title: "PNP vs NPN Transistor: Biasing, Switching, Level Shifting",
  excerpt:
    "NPN vs PNP: symbols, biasing, low-side vs high-side switching, resistor values from 2N3904/2N3906 datasheets, and the 3.3 V PNP that never turns off.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "How do I tell NPN from PNP on a schematic?",
      a: "Look at the arrow on the emitter. On an NPN it points out of the transistor, toward the emitter lead; on a PNP it points in, toward the base. The arrow shows the direction conventional current flows through the base-emitter junction when the transistor is on.",
    },
    {
      q: "Can I drive a PNP transistor directly from a 3.3 V GPIO?",
      a: "Only if the PNP's emitter sits at the GPIO's own supply, 3.3 V. If the emitter is on a higher rail, a GPIO driven high still leaves the base well below the emitter, so the PNP stays on. Use an NPN (or N-channel MOSFET) level shifter, or, for a 5 V rail, a 5 V-tolerant pin in open-drain mode with a pull-up to the rail.",
    },
    {
      q: "Why use hFE of 10 for a switch when the datasheet says 100 or more?",
      a: "The hFE figure is measured with 1 V across the transistor, which is not saturation. The VCE(sat) limits on the 2N3904 and 2N3906 datasheets are specified with IC/IB = 10 (10 mA with 1 mA base, 50 mA with 5 mA base), so designing to that ratio is what makes the datasheet's saturation voltage apply to your circuit.",
    },
    {
      q: "Is a PNP high-side switch worse than a P-channel MOSFET?",
      a: "It wastes some base current and drops a few hundred millivolts (the 2N3906 is specified at 0.40 V maximum at 50 mA), and saturated BJTs turn off slowly: the 2N3906 storage time is up to 225 ns under its test conditions. A P-channel MOSFET has no steady gate current but needs enough gate-source voltage to turn fully on. At tens of milliamps either works; at amps, a MOSFET usually wins.",
    },
    {
      q: "Do I still need a pull-up or pull-down resistor on the base?",
      a: "Yes. During reset most GPIOs are inputs, so the driving pin floats. A resistor from base to emitter (pull-down for an NPN, pull-up to the rail for a PNP) defines the off state until firmware configures the pin, and gives the base a discharge path at turn-off.",
    },
    {
      q: "Are 2N3904 and 2N3906 really a complementary pair?",
      a: "Their ratings mirror each other: both are 40 V, 200 mA continuous parts, with hFE, VCE(sat) and VBE(sat) specified at the same currents with opposite signs. The BC327 datasheet states its complement explicitly: BC337/BC338.",
    },
  ],
};

export const body = `
<p><strong>NPN and PNP transistors are the same bipolar junction transistor (BJT) built with opposite polarity.</strong> An NPN turns on when its base is pulled about 0.65–0.85 V <em>above</em> its emitter, and current flows from collector to emitter; a PNP turns on when its base is pulled that far <em>below</em> its emitter, and current flows from emitter to collector. In switching circuits that makes the NPN the natural low-side switch (emitter to ground, load above it) and the PNP the natural high-side switch (emitter to the supply rail, load below it). The catch for firmware engineers is that a PNP on a rail higher than the GPIO voltage cannot be turned off by that GPIO alone.</p>

<p>This page covers the symbols and current flow, how each is biased, the datasheet parameters that matter for a switch, resistor values derived from the 2N3904/2N3906 datasheets for low-side and high-side switches, and the failure that catches almost everyone once: a PNP high-side switch on a 5 V or 12 V rail driven straight from a 3.3 V microcontroller pin.</p>

<h2>Structure, symbol and current flow</h2>

<p>A BJT is three doped regions: collector, base and emitter. In an NPN the thin base is P-type between two N-type regions; in a PNP it is N-type between two P-type regions. Each transistor therefore has two PN junctions, base–emitter and base–collector, and the polarity of those junctions is the only structural difference between the two types.</p>

<p>The schematic symbol marks the difference with the arrow on the emitter, which shows the direction of conventional current through the base–emitter junction when it is forward biased:</p>

<ul>
  <li><strong>NPN:</strong> arrow points out of the emitter. Current flows <em>into</em> the collector and base, and out of the emitter.</li>
  <li><strong>PNP:</strong> arrow points into the emitter. Current flows <em>into</em> the emitter, and out of the base and collector.</li>
</ul>

<p>Datasheets encode the same thing in their signs. The <a href="https://www.onsemi.com/download/data-sheet/pdf/2n3903-d.pdf">onsemi 2N3904 datasheet</a> specifies its NPN at IC = 10 mA, VCE = 1.0 V; the <a href="https://www.onsemi.com/download/data-sheet/pdf/2n3906-d.pdf">2N3906 datasheet</a> specifies its PNP at IC = −10 mA, VCE = −1.0 V. The negative signs are not a different physics; they say the currents and voltages run the other way.</p>

<h2>Biasing: which way the base has to move</h2>

<p>A BJT conducts collector current when its base–emitter junction is forward biased and base current flows. The collector current is roughly the base current multiplied by the current gain, hFE, until the transistor saturates and the collector–emitter voltage collapses to VCE(sat).</p>

<table>
  <thead>
    <tr><th></th><th>NPN (e.g. 2N3904)</th><th>PNP (e.g. 2N3906)</th></tr>
  </thead>
  <tbody>
    <tr><td>On when</td><td>Base above emitter by VBE</td><td>Base below emitter by VEB</td></tr>
    <tr><td>Base current</td><td>Flows into the base</td><td>Flows out of the base</td></tr>
    <tr><td>Collector current</td><td>Collector → emitter</td><td>Emitter → collector</td></tr>
    <tr><td>Usual switch position</td><td>Low side: emitter to ground</td><td>High side: emitter to the rail</td></tr>
    <tr><td>Off when</td><td>Base pulled to emitter (ground)</td><td>Base pulled to emitter (the rail)</td></tr>
  </tbody>
</table>

<p>The last row is the one that matters for firmware. An NPN low-side switch is referenced to ground, the same reference the microcontroller uses, so 0 V on the pin turns it off and the GPIO's high level turns it on. A PNP high-side switch is referenced to <em>its rail</em>. To turn it off, the base has to be pulled all the way up to the emitter voltage. If that rail is 12 V, "high" means 12 V, not 3.3 V.</p>

<h2>Datasheet parameters for a switch</h2>

<p>For switching, three parameters do most of the work. Here they are from the two datasheets, at 25 °C, with the test conditions that make them meaningful:</p>

<table>
  <thead>
    <tr><th>Parameter</th><th>Condition</th><th>2N3904 (NPN)</th><th>2N3906 (PNP)</th></tr>
  </thead>
  <tbody>
    <tr><td>VCEO (max rating)</td><td></td><td>40 V</td><td>−40 V</td></tr>
    <tr><td>IC continuous (max rating)</td><td></td><td>200 mA</td><td>−200 mA</td></tr>
    <tr><td>VEBO (max rating)</td><td></td><td>6.0 V</td><td>−5.0 V</td></tr>
    <tr><td>hFE min</td><td>IC = 10 mA, VCE = 1 V</td><td>100 (max 300)</td><td>100 (max 300)</td></tr>
    <tr><td>hFE min</td><td>IC = 50 mA, VCE = 1 V</td><td>60</td><td>60</td></tr>
    <tr><td>hFE min</td><td>IC = 100 mA, VCE = 1 V</td><td>30</td><td>30</td></tr>
    <tr><td>VCE(sat) max</td><td>IC = 10 mA, IB = 1 mA</td><td>0.2 V</td><td>−0.25 V</td></tr>
    <tr><td>VCE(sat) max</td><td>IC = 50 mA, IB = 5 mA</td><td>0.3 V</td><td>−0.40 V</td></tr>
    <tr><td>VBE(sat)</td><td>IC = 10 mA, IB = 1 mA</td><td>0.65–0.85 V</td><td>−0.65 to −0.85 V</td></tr>
    <tr><td>VBE(sat) max</td><td>IC = 50 mA, IB = 5 mA</td><td>0.95 V</td><td>−0.95 V</td></tr>
    <tr><td>Storage time ts max</td><td>IC = 10 mA, IB1 = IB2 = 1 mA</td><td>200 ns</td><td>225 ns</td></tr>
  </tbody>
</table>

<p>Three things in that table shape every switch design:</p>

<ul>
  <li><strong>hFE is not the number to design with.</strong> It is measured at VCE = 1 V, which is an amplifier operating point, not saturation. It also falls with current: from at least 100 at 10 mA to at least 30 at 100 mA.</li>
  <li><strong>VCE(sat) is specified at a forced gain of 10.</strong> Both datasheets give saturation voltage at IC/IB = 10. Design the base drive to that ratio and the datasheet's VCE(sat) and VBE(sat) limits apply to your circuit.</li>
  <li><strong>VBE(on) vs VBE(sat).</strong> Some datasheets list VBE(on), the base–emitter voltage with the transistor in its active region at a stated VCE. The <a href="https://www.onsemi.com/download/data-sheet/pdf/bc327-d.pdf">BC327 datasheet</a>, for example, gives VBE(on) of −1.2 V maximum at VCE = −1 V, IC = −300 mA. For a saturated switch, VBE(sat) is the relevant figure; use its maximum when computing the base resistor so the worst-case part still gets enough base current.</li>
</ul>

<p>Complementary pairs exist so that an NPN and a PNP with matched ratings can be used together, in push-pull stages or in the level-shifted high-side switch below. The 2N3904 and 2N3906 ratings mirror each other closely: same voltage, current and hFE test points, with small differences in VEBO and VCE(sat). The BC327 datasheet names its complement outright: "Complement to BC337/BC338". The BC327 is the larger part, rated −800 mA continuous and −45 V VCEO.</p>

<h2>Worked example 1: NPN low-side switch from a 3.3 V GPIO</h2>

<p>A 12 V load draws 50 mA (a figure chosen to match the datasheet's 50 mA test point). The load goes from +12 V to the collector of a 2N3904; the emitter goes to ground; a GPIO drives the base through R<sub>B</sub>.</p>

<ol>
  <li><strong>Check ratings.</strong> 12 V is inside VCEO = 40 V; 50 mA is inside 200 mA.</li>
  <li><strong>Base current at forced gain 10:</strong> IB = 50 mA / 10 = 5 mA.</li>
  <li><strong>Base resistor:</strong> R<sub>B</sub> = (3.3 V − VBE(sat) max 0.95 V) / 5 mA = 470 Ω. That is an E12 value.</li>
  <li><strong>Check the GPIO.</strong> With a part at the low end of VBE(sat), 0.65 V, the pin sources (3.3 − 0.65) / 470 ≈ 5.6 mA. Confirm that against your microcontroller's per-pin limit.</li>
  <li><strong>Dissipation:</strong> 50 mA × VCE(sat) max 0.3 V = 15 mW, far below the 625 mW device rating at 25 °C ambient.</li>
</ol>

<p>Add a 10 kΩ resistor from base to ground so the transistor stays off while the pin is an input during reset; it steals under 0.1 mA (0.95 V / 10 kΩ). If the load is a relay coil or motor, put a flyback diode across the load. The figures are derived from the datasheet; the code below does the same arithmetic and was compiled with <code>gcc -Wall -Wextra -std=c11</code>, printing 470, 2170 and 4900 Ω for the three cases on this page.</p>

<pre><code>#include &lt;stdio.h&gt;

/* Base resistor for a BJT driven hard into saturation.
 * ic_a:      collector current the load needs (A)
 * forced_b:  IC/IB ratio used by the datasheet's VCE(sat) test (10 here)
 * v_drive:   voltage at the driving end of the resistor (V)
 * v_be_sat:  worst-case (maximum) VBE(sat) from the datasheet (V)
 * v_other:   any extra drop in series, e.g. a driver's VCE(sat) (V)     */
static double base_resistor(double ic_a, double forced_b,
                            double v_drive, double v_be_sat, double v_other)
{
    double ib = ic_a / forced_b;
    return (v_drive - v_be_sat - v_other) / ib;
}

int main(void)
{
    /* Low-side 2N3904, 50 mA load, 3.3 V GPIO, VBE(sat) max 0.95 V */
    printf("low-side NPN R_B  : %.0f ohm\\n",
           base_resistor(0.050, 10.0, 3.3, 0.95, 0.0));

    /* High-side 2N3906 on 12 V, 50 mA load; NPN pull-down VCE(sat) 0.2 V */
    printf("high-side PNP R2  : %.0f ohm\\n",
           base_resistor(0.050, 10.0, 12.0, 0.95, 0.2));

    /* NPN level shifter: ~5 mA collector current, 3.3 V GPIO, VBE(sat) max 0.85 V */
    printf("level-shift NPN R1: %.0f ohm\\n",
           base_resistor(0.005, 10.0, 3.3, 0.85, 0.0));
    return 0;
}</code></pre>

<h2>Worked example 2: PNP high-side switch on 12 V with an NPN level shifter</h2>

<p>Now the same 50 mA load has to be switched on the high side, with its other end grounded. That is common when the load shares ground with other circuitry, or when a whole peripheral rail is being power-gated. A 2N3906 goes with its emitter on +12 V and its collector to the load. Its base cannot go to the GPIO, so a 2N3904 does the pulling:</p>

<ul>
  <li><strong>Q2 (2N3906):</strong> emitter to +12 V, collector to the load.</li>
  <li><strong>R3, 10 kΩ:</strong> from Q2's base to its emitter (+12 V). Holds Q2 off by default.</li>
  <li><strong>R2:</strong> from Q2's base to Q1's collector. Sets Q2's base current.</li>
  <li><strong>Q1 (2N3904):</strong> emitter to ground. It pulls R2 to ground when on.</li>
  <li><strong>R1:</strong> from the GPIO to Q1's base. <strong>R4, 100 kΩ:</strong> Q1 base to ground, so Q1 is off while the pin floats.</li>
</ul>

<p>GPIO high turns Q1 on, which pulls Q2's base down and turns Q2 on. Two inversions, so the logic is non-inverting: high means load on. The values, derived from the datasheet figures:</p>

<ol>
  <li><strong>Q2 base current:</strong> 50 mA / 10 = 5 mA, so the 2N3906's 50 mA / 5 mA VCE(sat) limit of 0.40 V applies.</li>
  <li><strong>R2:</strong> (12 V − VBE(sat) max 0.95 V − Q1's VCE(sat) max 0.2 V) / 5 mA = 2.17 kΩ. Choose 2.2 kΩ: (12 − 0.95 − 0.2) / 2.2 kΩ ≈ 4.93 mA.</li>
  <li><strong>Q1 collector current:</strong> 4.93 mA through R2 plus about 0.1 mA through R3 (0.95 V / 10 kΩ) ≈ 5.0 mA. That is inside the 2N3904's 10 mA / 1 mA saturation test point.</li>
  <li><strong>R1:</strong> at forced gain 10, Q1 needs 0.5 mA: (3.3 V − VBE(sat) max 0.85 V) / 0.5 mA = 4.9 kΩ. Choose 4.7 kΩ: (3.3 − 0.85) / 4.7 kΩ ≈ 0.52 mA.</li>
  <li><strong>Voltage ratings when off:</strong> Q1's collector sits at 12 V, inside its 40 V VCEO. Q2's emitter–base voltage is 0 V (R3), so the −5 V VEBO limit is never approached.</li>
  <li><strong>Loss:</strong> the load sees at least 12 − 0.40 = 11.6 V. Q2 dissipates at most 50 mA × 0.40 V = 20 mW.</li>
</ol>

<p>The GPIO only sees Q1's base, so its voltage never needs to relate to the 12 V rail. The same two-transistor stage works for any rail below the NPN's 40 V VCEO, with R2 recomputed.</p>

<h2>Failure case: the PNP that never turns off</h2>

<p>The tempting shortcut is to drop Q1 and wire the GPIO to the PNP's base through a resistor, on the reasoning that "low turns it on, high turns it off". With the emitter on 5 V and a 3.3 V microcontroller, here is what happens when the pin is driven high:</p>

<ol>
  <li>The pin is at 3.3 V. The emitter is at 5 V. That leaves 5 − 3.3 = 1.7 V across the emitter–base junction plus the base resistor.</li>
  <li>The junction needs only 0.65–0.85 V (the 2N3906's VBE(sat) range at 10 mA). The remaining 0.85–1.05 V drives base current through the resistor. With 1 kΩ that is roughly 0.85–1.05 mA, derived.</li>
  <li>At hFE ≥ 100, about 1 mA of base current supports roughly 100 mA of collector current. The PNP is not off. It may be fully on.</li>
  <li>That base current flows <em>into</em> the pin and, through the pin's high-side output transistor, back into the 3.3 V supply.</li>
</ol>

<p>On a 12 V rail it is worse: 12 − 3.3 = 8.7 V drives several milliamps into the pin, and the load simply never switches off.</p>

<p>Switching the pin to an input to "let it float" does not help on an ordinary pin. The base pulls the pin up toward the rail, and ST's <a href="https://www.st.com/resource/en/application_note/an4899-stm32-microcontroller-gpio-hardware-settings-and-lowpower-consumption-stmicroelectronics.pdf">AN4899</a> shows what that means. A standard 3.3 V-capable (TC) STM32 pin has a protection diode to VDD, and a three-volt tolerant (TT) pin "cannot exceed VDD + 0.3 V". Pulling either one toward 5 V forces current into the device. AN4899 warns that for many STM32 pins the maximum positive injection current is 0 mA, meaning "current injection can damage the GPIO and induce STM32 malfunction".</p>

<p>Two fixes work:</p>

<ul>
  <li><strong>Any rail above the GPIO supply: the NPN level shifter</strong> from worked example 2. This is the general answer.</li>
  <li><strong>A 5 V rail, if the pin is five-volt tolerant (FT):</strong> AN4899 says FT pins accept up to VDD + 3.6 V, "regardless of the supply voltage" never more than 5.5 V. Configure the pin as open-drain, with the PNP's base–emitter pull-up to 5 V. Driving low turns the PNP on; releasing the pin lets the pull-up turn it off. Two conditions from the same note apply. An FT pin loses its tolerance when an analog function is enabled on it. And "when VDD = 0 V, the input voltage on the GPIO cannot exceed 3.6 V", so a 5 V pull-up on a rail that stays powered while the MCU is off violates the rating.</li>
</ul>

<p>The symptom of getting this wrong is a load that is dim-but-on, or stuck fully on, with current flowing back into the 3.3 V rail through the pin. It looks like a firmware bug because toggling the pin changes the current a little. Read the voltage at the PNP's base with the pin high: if it is more than a few hundred millivolts below the emitter, the circuit is the problem, not the code.</p>

<h2>NPN vs PNP, and where MOSFETs fit</h2>

<p>The choice between NPN and PNP in a switch is mostly a choice of where the load sits:</p>

<ul>
  <li><strong>Load to the rail, switch to ground:</strong> NPN, driven directly from the GPIO. Simplest, and the ground-referenced drive works for any rail inside the transistor's VCEO.</li>
  <li><strong>Load to ground, switch to the rail:</strong> PNP, driven directly only when its emitter is at the GPIO supply. Otherwise use an NPN level shifter, or an open-drain FT pin for 5 V.</li>
  <li><strong>High current, or battery-powered:</strong> consider a MOSFET. BJT base current is a steady drain (5 mA for a 50 mA load at forced gain 10), and saturated BJTs turn off slowly: up to 200–225 ns of storage time on these parts even at 10 mA. The trade-offs are in <a href="/posts/mosfet-vs-bjt/">MOSFET vs BJT</a>, and the N-channel and P-channel equivalents of these circuits are in <a href="/posts/mosfet-as-a-switch/">MOSFET as a switch</a>.</li>
</ul>

<p>The same switching idea turns up on the attack side of hardware security. ChipWhisperer-Husky's <a href="https://chipwhisperer.readthedocs.io/en/latest/Capture/ChipWhisperer-Husky.html">crowbar port</a>, used for voltage glitching, "is connected to two MOSFET elements". It is the transistor-as-switch idea again, specified for a 20 A glitch pulse current. How that is used to skip a security check is covered in <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching and side-channel attacks</a>.</p>

<h2>Practical checklist</h2>

<ul>
  <li>Design saturated switches at IC/IB = 10 unless the datasheet specifies VCE(sat) at another ratio. Ignore the headline hFE.</li>
  <li>Use maximum VBE(sat) to size the base resistor, minimum VBE(sat) to check the worst-case GPIO current.</li>
  <li>Always fit a base–emitter resistor. GPIOs are inputs during reset, so without one the switch state is undefined until firmware runs.</li>
  <li>For a PNP on any rail above the GPIO supply, the drive has to reach that rail to turn it off. If it cannot, add the NPN stage.</li>
  <li>Check the emitter–base reverse rating: VEBO is only 5–6 V on these parts, so a base driven far below a grounded emitter, or far above a PNP's emitter, can break down the junction.</li>
  <li>Inductive loads need a flyback diode. Switched loads also pull current transients from the rail, so decouple locally as described in <a href="/posts/decoupling-capacitors/">decoupling capacitors</a>.</li>
  <li>Level shifting a signal line, such as a logic UART onto RS-232, is a different job. RS-232 swings to negative voltages and uses an inverted sense, which a single-transistor stage does not reproduce; see <a href="/posts/uart-explained/">UART vs RS-232</a>.</li>
</ul>
`;
