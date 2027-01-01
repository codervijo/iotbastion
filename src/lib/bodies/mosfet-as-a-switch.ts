// v3.C — fundamentals: MOSFET as a switch.
// Primary keyword: "mosfet as a switch". Secondaries: "mosfet switch",
// "mosfet as switch circuit".
// Sources fetched 2027-01-01: onsemi FDN337N data sheet Rev 5 (logic-level N-channel,
// SOT-23); onsemi FDN340P data sheet (logic-level P-channel, SOT-23); Infineon
// IRF540NPbF data sheet Rev 2.1 (standard-threshold N-channel, TO-220); ST STM32G071x8/xB
// data sheet DS12232 Rev 5 (GPIO output voltage / current, weak pull-up, POR/BOR);
// ST RM0444 Rev 6 §7.3.1 (GPIO state during and after reset, SWD pin pulls);
// TI SLUA618A "Fundamentals of MOSFET and IGBT Gate Driver Circuits" (gate-drive power,
// gate resistor damping, P-channel direct and level-shifted drive); TE Connectivity
// "Coil suppression can reduce relay life".

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "mosfet-as-a-switch",
  title: "MOSFET as a Switch: Driving Loads From a 3.3 V GPIO",
  excerpt:
    "Low-side N-channel MOSFET switch from an MCU pin: logic-level part choice, gate resistor and pull-down, I²R heating, PWM gate charge and flyback diodes.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Can I drive a MOSFET directly from an Arduino or STM32 pin?",
      a: "Yes, if the MOSFET's RDS(on) is specified at a gate voltage your pin actually reaches. A 3.3 V MCU needs a part with RDS(on) guaranteed at VGS = 2.5 V (or lower); a 5 V MCU can use parts specified at 4.5 V. A part whose RDS(on) is only given at VGS = 10 V, such as the IRF540N, is not guaranteed to turn on from either.",
    },
    {
      q: "Why is my MOSFET getting hot when it should be fully on?",
      a: "Either it is not fully on, or the current is higher than the package can dissipate. Check that the gate really reaches the voltage at which RDS(on) is specified, then compute I² × RDS(on) and multiply by the data sheet's junction-to-ambient thermal resistance. Remember that RDS(on) rises with temperature, so the hot figure is what matters.",
    },
    {
      q: "What value gate resistor and pull-down should I use?",
      a: "For slow on/off or low-kHz PWM from a GPIO, a series resistor of a few hundred ohms keeps the charging current inside the pin's rating and damps ringing, and a pull-down of around 100 kΩ from gate to source holds the MOSFET off while the pin is high-impedance. With 470 Ω and 100 kΩ the divider costs under 0.5% of the gate voltage.",
    },
    {
      q: "Do I need a flyback diode with a MOSFET?",
      a: "Yes, for any inductive load: relays, solenoids, motors, valves. When the MOSFET turns off, the coil's stored energy drives the drain far above the supply. TE Connectivity describes the unclamped transient as of the order of hundreds or even thousands of volts. A diode across the load clamps it to about one diode drop above the supply.",
    },
    {
      q: "Why does my load switch on for a moment when the board powers up?",
      a: "Because the gate is floating or pulled up before firmware configures the pin. On STM32G0 parts most pins are in analog (high-impedance) mode during and after reset, and the SWD pins have internal pulls. Fit an external gate pull-down and do not drive loads from pins that are pulled up at reset.",
    },
    {
      q: "Should I use a P-channel MOSFET for high-side switching?",
      a: "It is the simplest high-side option, but the gate must be driven relative to the load supply, not to ground. If the supply is above the MCU's logic voltage, a GPIO cannot turn the P-channel off, so you need a small N-channel or NPN level shifter, and a divider if the supply exceeds the gate-source rating.",
    },
  ],
};

export const body = `
<p><strong>To use a MOSFET as a switch from a microcontroller, put an N-channel MOSFET between the load and ground (a low-side switch), drive its gate from the GPIO through a small series resistor, and add a pull-down from gate to source.</strong> The pin turns the MOSFET fully on only if the part's on-resistance, RDS(on), is specified at a gate voltage the pin actually reaches — 2.5 V for a 3.3 V MCU — and the threshold voltage VGS(th) is not that number. Inductive loads also need a flyback diode across the load.</p>

<p>The rest of this page works through one circuit with real data sheet numbers: choosing the part, sizing the gate components, checking heat, running it with PWM, protecting it from an inductive load, switching on the high side instead, and making sure the output is in a safe state while the MCU is in reset.</p>

<h2>The low-side switch circuit</h2>

<pre><code>            +12 V
              |
           [ LOAD ]
              |
              +---- drain
  GPIO --[Rg]-+-- gate      N-channel MOSFET
              |       source
           [Rpd]      |
              |       |
             GND -----+---- MCU GND</code></pre>

<p>The load sits between the supply and the drain; the source goes to ground, which is also the MCU's ground. The gate-source voltage VGS is therefore simply the GPIO voltage, which is why the low-side arrangement is the easy one: a 3.3 V pin produces VGS ≈ 3.3 V no matter what the load supply is, as long as the drain-source voltage rating covers that supply.</p>

<p>The example values used throughout: an STM32G071 running at 3.3 V drives a 12 V load that draws 1.5 A. The MOSFET is onsemi's <a href="https://www.onsemi.com/download/data-sheet/pdf/fdn337n-d.pdf">FDN337N</a>, a 30 V logic-level part in SOT-23.</p>

<h2>Choosing a logic-level MOSFET: threshold is not on-voltage</h2>

<p>The most common mistake is reading VGS(th) and concluding the part will switch. The FDN337N data sheet defines VGS(th) as 0.4 V minimum, 0.7 V typical and 1 V maximum, measured at V<sub>DS</sub> = V<sub>GS</sub> and I<sub>D</sub> = 250 µA. That is the gate voltage at which the part starts to conduct a quarter of a milliamp — not the voltage at which it carries amps with a low voltage drop.</p>

<p>The number that matters is RDS(on) and the gate voltage it is specified at. The FDN337N guarantees:</p>

<ul>
  <li>RDS(on) ≤ 0.065 Ω at VGS = 4.5 V, I<sub>D</sub> = 2.2 A</li>
  <li>RDS(on) ≤ 0.082 Ω at VGS = 2.5 V, I<sub>D</sub> = 2 A</li>
  <li>RDS(on) ≤ 0.11 Ω at VGS = 4.5 V, T<sub>J</sub> = 125 °C</li>
</ul>

<p>Because there is a guaranteed figure at 2.5 V, a 3.3 V GPIO is enough. Check that the pin really gets there: the <a href="https://www.st.com/resource/en/datasheet/stm32g071rb.pdf">STM32G071 data sheet</a> (Table 52) guarantees V<sub>OH</sub> ≥ V<sub>DDIO1</sub> − 0.4 V at 8 mA, so at least 2.9 V at a 3.3 V supply, and a MOSFET gate draws essentially no DC current (the FDN337N's gate leakage is at most 100 nA at 8 V). The gate-source absolute maximum on this part is ±8 V, which a 3.3 V or 5 V pin cannot exceed.</p>

<h3>Failure case: a standard-threshold MOSFET half-on from 3.3 V</h3>

<p>Compare Infineon's <a href="https://www.infineon.com/dgdl/irf540npbf.pdf?fileId=5546d462533600a4015355e39f0d19a1">IRF540NPbF</a>, a common TO-220 part. Its VGS(th) is 2.0 V minimum to 4.0 V maximum at 250 µA, and its only RDS(on) figure, 44 mΩ maximum, is at VGS = 10 V, I<sub>D</sub> = 16 A. At VGS = 3.3 V the data sheet guarantees nothing: a unit at the top of the threshold spread does not conduct at all, and a unit near 2.0 V conducts with an on-resistance the data sheet does not bound.</p>

<p>A partly-on MOSFET is a resistor dissipating V<sub>DS</sub> × I<sub>D</sub>. Its junction-to-ambient thermal resistance without a heat sink is 62 °C/W, so if the part were left with just 1 V across it at 1.5 A (an illustrative figure, not a data sheet value), it would dissipate 1.5 W and rise about 93 °C above ambient (derived: 1.5 × 62). On the bench this looks like "it switches, but the load is dim and the MOSFET is hot", and it varies from unit to unit. The fix is a part with RDS(on) specified at your drive voltage, not a bigger heat sink.</p>

<h2>Gate resistor and pull-down: what each one is for</h2>

<p><strong>The series gate resistor, Rg,</strong> does two jobs. First, the gate is a capacitor (the FDN337N's input capacitance C<sub>iss</sub> is 300 pF typical), so at each edge the pin sees a current spike limited only by its own output impedance. The STM32G071 rates its GPIOs at ±8 mA with normal V<sub>OH</sub>/V<sub>OL</sub>, ±15 mA with relaxed levels, and 15 mA absolute maximum per pin. With Rg = 470 Ω the peak charging current is at most 3.3 V / 470 Ω ≈ 7 mA (derived), inside the 8 mA figure. Second, the trace inductance and the gate capacitance form a resonant circuit; TI's <a href="https://www.ti.com/lit/an/slua618a/slua618a.pdf">SLUA618A</a> identifies that resonance as "the fundamental reason for the oscillatory spikes observed in most gate drive circuits" and notes it is damped by the series resistance, including the external gate resistor. Smaller values switch faster with more overshoot; larger values slow the edges.</p>

<p><strong>The pull-down, Rpd,</strong> holds the gate at 0 V whenever nothing is driving it. ST's <a href="https://www.st.com/resource/en/reference_manual/rm0444-stm32g0x1-advanced-armbased-32bit-mcus-stmicroelectronics.pdf">RM0444</a> (§7.3.1) states that "during and just after reset, the alternate functions are not active and most of the I/O ports are configured in analog mode" — high impedance, no pull. A gate left floating can be charged by leakage or by the drain's capacitive coupling (reverse-transfer capacitance C<sub>rss</sub> is 35 pF typical on the FDN337N), and a threshold as low as 0.4 V does not take much charge to reach.</p>

<p>With Rpd = 100 kΩ on the gate side of Rg, the divider delivers 3.3 × 100 / 100.47 ≈ 3.28 V to the gate (derived), costs 33 µA while the output is high, and discharges C<sub>iss</sub> with a time constant of about 100 kΩ × 300 pF = 30 µs (derived) when the pin goes high-impedance.</p>

<h2>Conduction loss and temperature rise</h2>

<p>When fully on, the MOSFET dissipates P = I² × RDS(on). The FDN337N's thermal resistance junction-to-ambient is 250 °C/W, with the footnote that this is the typical figure on FR-4 with a 0.02 in² pad of 2 oz copper. The worked numbers for the 1.5 A load, all derived from those data sheet values:</p>

<table>
  <thead>
    <tr><th>Case</th><th>RDS(on) used</th><th>I²R at 1.5 A</th><th>Rise at 250 °C/W</th></tr>
  </thead>
  <tbody>
    <tr><td>25 °C, VGS = 2.5 V, max</td><td>0.082 Ω</td><td>0.18 W</td><td>≈ 46 °C</td></tr>
    <tr><td>Hot, 2.5 V figure scaled by the 4.5 V hot/cold ratio (0.11 / 0.065 ≈ 1.69)</td><td>≈ 0.139 Ω</td><td>≈ 0.31 W</td><td>≈ 78 °C</td></tr>
    <tr><td>Rated 2.2 A continuous, 0.082 Ω</td><td>0.082 Ω</td><td>≈ 0.40 W</td><td>≈ 99 °C</td></tr>
  </tbody>
</table>

<p>The second row is a deliberate worst case: the data sheet gives a 125 °C RDS(on) only at 4.5 V, so the 2.5 V figure is scaled by the same ratio, which is an assumption. The conclusion holds either way: at 1.5 A and 25 °C ambient the junction lands somewhere between about 71 °C and 103 °C, under the 150 °C maximum, but in a 60 °C enclosure the hot case reaches about 138 °C. The data sheet's 2.2 A "continuous" rating and its 0.5 W maximum dissipation both assume the copper in its footnote; a smaller pad (the 270 °C/W case) or a warm enclosure eats the margin. More copper on the drain pins, or a part with lower RDS(on), is the fix.</p>

<p>RDS(on) rising with temperature is also why MOSFETs can be paralleled for current sharing — the hotter one conducts less. That comparison with bipolar transistors is covered on <a href="/posts/mosfet-vs-bjt/">MOSFET vs BJT</a>.</p>

<h2>Switching with PWM: gate charge vs GPIO drive current</h2>

<p>For PWM, what limits speed is how fast the pin can move charge into the gate. The FDN337N's total gate charge Q<sub>g</sub> is 7 nC typical, 9 nC maximum at VGS = 4.5 V (less is needed to reach 3.3 V, so 9 nC is a safe upper bound). A rough transition time is Q<sub>g</sub> divided by gate current:</p>

<ul>
  <li>9 nC / 7 mA ≈ 1.3 µs per edge (derived, with the 470 Ω resistor; the real current falls as the gate charges, so treat this as an order of magnitude).</li>
  <li>At 1 kHz PWM (1 ms period), two edges take about 0.26% of each period — negligible.</li>
  <li>At 100 kHz (10 µs period), the same two edges take about 26% of each period — the MOSFET spends a quarter of its time between on and off.</li>
</ul>

<p>That middle region is where switching loss happens. SLUA618A describes it as the interval when the gate is between V<sub>TH</sub> and the Miller plateau, with "high current and high voltage being present in the device simultaneously." Direct GPIO drive is fine for LED dimming and fans in the low kHz; tens of kHz and above call for a gate driver IC that can source and sink amps.</p>

<p>The average current the gate draws is Q<sub>g</sub> × f, and the gate-drive power is V<sub>DRV</sub> × Q<sub>g</sub> × f (SLUA618A, Equation 9). At 20 kHz: 9 nC × 20 kHz = 0.18 mA average and 3.3 V × 9 nC × 20 kHz ≈ 0.6 mW (derived). The average is small; the peaks are what disturb the MCU's supply, which is why a switching gate wants a local <a href="/posts/decoupling-capacitors/">decoupling capacitor</a> at the driver and a short gate loop.</p>

<h2>Inductive loads and the flyback diode</h2>

<p>A relay coil, solenoid or motor stores energy in its inductance, and the current through it cannot stop instantly. When the MOSFET turns off, the coil drives the drain voltage upwards until something conducts. TE Connectivity's note on <a href="https://www.te.com/en/products/relays-and-contactors/electromechanical-relays/intersection/coil-suppression-relay-life.html">coil suppression and relay life</a> describes "an induced voltage transient of the order of hundreds or even thousands of volts," added to the supply and appearing across the switch. The FDN337N is rated for 30 V drain-source, and its data sheet gives no avalanche energy rating.</p>

<p>A diode across the load — cathode to the supply, anode to the drain — gives the coil current a path to circulate. The drain is clamped to about one diode drop above 12 V, and the current decays through the diode and the coil resistance. The diode must carry the full coil current at the moment of turn-off.</p>

<p>The trade-off, also from TE: the plain diode produces the slowest decay of magnetic flux, so a relay releases more slowly, and the armature can fail to break a lightly welded contact. A Zener in series with the diode holds the clamp at the Zener voltage plus a diode drop and lets the energy dissipate faster. On this circuit the constraint is 12 V + V<sub>Z</sub> + V<sub>F</sub> &lt; 30 V, the MOSFET's rating, with margin.</p>

<h3>Failure case: no flyback diode</h3>

<p>Switching a 12 V solenoid valve with the FDN337N and no diode: at each turn-off the drain is driven past 30 V, and the MOSFET breaks down and absorbs the coil's energy in a part that has no avalanche rating. How many cycles it survives is not something the data sheet lets you predict. If it eventually fails short, the valve stays energised with the GPIO low — firmware has lost control of the output, which for a valve, heater or lock is usually the unsafe state. Fit the diode physically at the load so the circulating-current loop is small.</p>

<h2>High-side switching with a P-channel MOSFET</h2>

<p>Some loads must be switched in their supply line: anything whose ground is shared with other circuits, or a load on a connector where a low-side switch would leave the load's terminals at supply voltage when it is off. The usual high-side switch is a P-channel MOSFET with its source on the supply. It turns on when the gate is pulled <em>below</em> the source.</p>

<p>onsemi's <a href="https://www.onsemi.com/download/data-sheet/pdf/fdn340p-d.pdf">FDN340P</a> is the P-channel counterpart: −20 V, RDS(on) ≤ 70 mΩ at VGS = −4.5 V and ≤ 110 mΩ at −2.5 V, VGS(th) −0.4 V to −1.5 V, and a gate-source absolute maximum of ±8 V.</p>

<h3>The level-shift problem</h3>

<p>TI's SLUA618A notes that direct P-channel drive works only if the maximum input voltage is below the gate-to-source breakdown voltage. Two failures follow from that:</p>

<ul>
  <li><strong>A 5 V rail driven straight from a 3.3 V GPIO.</strong> With the pin high, VGS = 3.3 − 5 = −1.7 V (derived), which is beyond the −0.4 V to −1.5 V threshold range. The P-channel never fully turns off: the pin cannot reach the source voltage.</li>
  <li><strong>A 12 V rail.</strong> Pulling the gate to 0 V would put −12 V on a ±8 V gate.</li>
</ul>

<p>The fix is a level shifter: a small N-channel MOSFET (or NPN) driven by the GPIO pulls the P-channel's gate down through a divider. SLUA618A's open-collector version has R<sub>OFF</sub> from gate to source and R<sub>GATE</sub> to the level-shift transistor, and notes that the gate drive amplitude "depends on the resistor divider ratio and the input voltage level." For 12 V and two 10 kΩ resistors, VGS = −6 V when on (derived), inside ±8 V and beyond the −4.5 V condition for the 70 mΩ figure; the divider draws 0.6 mA while on; turn-off is through the 10 kΩ gate-source resistor with a time constant of about 10 kΩ × 779 pF (the FDN340P's typical C<sub>iss</sub>) ≈ 7.8 µs (derived). TI's own assessment: too slow for high-speed switching, fine for load switches and inrush limiters. At 1.5 A the FDN340P dissipates at most 1.5² × 0.07 ≈ 0.16 W, about 39 °C above ambient at its 250 °C/W (derived).</p>

<p>The level shifter also fixes the reset state for free: with a pull-down on the small N-channel's gate, it is off while the MCU is in reset, R<sub>OFF</sub> holds the P-channel's gate at its source, and the load is off.</p>

<h2>Fail-safe outputs during reset, brown-out and boot</h2>

<p>The output's state while firmware is <em>not</em> running is a hardware decision. The STM32G071 holds itself in reset below its power-on/power-down threshold and can add a programmable brownout reset, so every supply dip puts the pins back into their reset state; so does a watchdog reset, a debugger reset, and the time between power-up and the line of code that configures the pin. If that window includes a long <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot</a> signature check, the window is longer. The gate pull-down is what defines the output during all of it.</p>

<h3>Failure case: a load on a pin that is pulled up at reset</h3>

<p>RM0444 lists the exceptions to "analog mode": after reset PA13 (SWDIO) has a pull-up and PA14 (SWCLK) a pull-down. The STM32G071's weak pull-up is 25 kΩ minimum, 40 kΩ typical, 55 kΩ maximum. Driving the FDN337N's gate from PA13 with a 100 kΩ external pull-down gives, during reset (derived):</p>

<ul>
  <li>3.3 × 100 / (100 + 25) ≈ 2.64 V with the strongest pull-up</li>
  <li>3.3 × 100 / (100 + 55) ≈ 2.13 V with the weakest</li>
</ul>

<p>Both are well above the FDN337N's 1 V maximum threshold; at 2.64 V the part is near its specified 2.5 V on-state. The load energises every time the MCU resets. Dropping the pull-down to 10 kΩ gives 0.51 V to 0.94 V — inside the 0.4 V to 1 V threshold spread, so some units sit partly on. And the threshold falls with temperature (−2.3 mV/°C typical), by roughly 0.23 V at 125 °C compared with 25 °C (derived). The only robust fix is not to use a pin with a reset-state pull-up for a load, or to add hardware that forces the output off.</p>

<p>These states are testable. A <a href="/posts/hardware-in-the-loop-testing/">hardware-in-the-loop</a> rig can hold the MCU in reset, brown out its supply and interrupt boot while measuring the load current — which proves the fail-safe state instead of assuming it.</p>

<h2>Design checklist</h2>

<ul>
  <li>Choose the MOSFET by RDS(on) at your worst-case gate voltage (V<sub>OH</sub> minimum, not nominal), not by VGS(th).</li>
  <li>Check V<sub>DS</sub> rating against supply plus any clamp voltage, and VGS rating against the drive.</li>
  <li>Compute I² × RDS(on) with the hot RDS(on), multiply by RθJA for your copper, and add your worst ambient.</li>
  <li>Series gate resistor: keep peak current inside the GPIO's rating. Gate pull-down: ~100 kΩ, gate to source.</li>
  <li>For PWM, compare Q<sub>g</sub> / I<sub>gate</sub> with the PWM period; above a few percent, use a gate driver.</li>
  <li>Flyback diode at every inductive load, rated for the load current; a Zener in series if release time matters.</li>
  <li>High side: P-channel with a level shifter once the load supply is above the logic rail or the gate rating.</li>
  <li>Never drive a load from a pin that is pulled up, toggled or used as a boot strap during reset; verify the reset and brown-out state on hardware.</li>
</ul>

<p>For small loads where the choice between a MOSFET and a bipolar transistor is genuinely open — relays, LEDs, buzzers — see <a href="/posts/mosfet-vs-bjt/">MOSFET vs BJT</a>, and for the bipolar polarity question, <a href="/posts/npn-vs-pnp-transistor/">NPN vs PNP transistors</a>.</p>
`;
