// v3.C — fundamentals: MOSFET vs BJT.
// Primary keyword: "mosfet vs bjt". Secondary: "mosfet vs transistor".
// Sources fetched 2027-01-01: onsemi P2N2222A data sheet Rev 7 (NPN, TO-92); onsemi
// BSS138 data sheet Rev 7 (small-signal N-channel, SOT-23, HBM class 0A); onsemi FDN337N
// data sheet Rev 5 (logic-level N-channel, SOT-23); ST STM32G071x8/xB data sheet DS12232
// Rev 5 (GPIO V_OH and current limits); Toshiba FAQ "What are the considerations when
// using MOSFETs in parallel?"; TI SLPA020 "Tips for Successfully Paralleling Power
// MOSFETs"; US patent 5,374,844 background (bipolar thermal runaway, emitter ballast);
// onsemi NTR4003N data sheet Rev 6 (ESD protected gate); Thermo Fisher ESD qualification page (ANSI/ESDA/JEDEC JS-001 HBM class table).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "mosfet-vs-bjt",
  title: "MOSFET vs BJT: Which Transistor to Use as a Switch",
  excerpt:
    "MOSFET vs BJT with real data sheet numbers: gate charge vs base current, RDS(on) vs VCE(sat) losses, speed, thermal runaway, ESD, and a 3.3 V relay driver.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is a MOSFET a transistor?",
      a: "Yes. MOSFET stands for metal-oxide-semiconductor field-effect transistor. When people search 'MOSFET vs transistor' they almost always mean MOSFET vs bipolar junction transistor (BJT), the older NPN/PNP type such as the 2N2222. Both are transistors; they are controlled differently.",
    },
    {
      q: "Is a MOSFET always better than a BJT as a switch?",
      a: "No. A logic-level MOSFET wins on conduction loss and drive current once it is specified at your gate voltage. A small MOSFET that is not, such as a BSS138 driven from 3.3 V, can lose to a 2N2222: at 100 mA its guaranteed worst case at 4.5 V is a 0.6 V drop, twice the BJT's 0.3 V VCE(sat) limit at 150 mA, and it has no guarantee at all at 3.3 V.",
    },
    {
      q: "Why does my BJT switch get warm even though the load works?",
      a: "It is probably not saturated. If the base current times the transistor's minimum gain is less than the load current, the transistor runs in its active region with several volts across it and dissipates IC × VCE. Size the base current for a forced gain of about 10, the condition at which data sheets guarantee VCE(sat).",
    },
    {
      q: "Can I parallel BJTs like MOSFETs to share current?",
      a: "Not directly. A hotter BJT draws more current, which heats it further — thermal runaway. Paralleled BJTs need emitter ballast resistors. MOSFETs share better in steady state because RDS(on) rises with temperature, though each still needs its own gate resistor and good thermal coupling.",
    },
    {
      q: "Are MOSFETs more sensitive to static than BJTs?",
      a: "The gate is an insulated oxide, and small MOSFETs can be very sensitive: the BSS138 data sheet lists HBM class 0A, which under JS-001 means it survives 50 V but not 125 V. Some parts add gate protection (look for 'ESD protected gate' on the data sheet, as on onsemi's NTR4003N). Handle unprotected parts with ESD precautions and do not leave gates floating on a board.",
    },
  ],
};

export const body = `
<p><strong>A MOSFET is voltage-controlled: a gate voltage above its threshold turns it on, and once the gate is charged it draws almost no current. A BJT is current-controlled: it needs a continuous base current, roughly the load current divided by a forced gain of about 10 to saturate.</strong> As a switch from a microcontroller, a logic-level MOSFET usually wins on drive current and conduction loss; a BJT wins when no MOSFET is specified at your drive voltage, for cheap through-hole parts at modest currents, and where a gate's ESD sensitivity is a concern.</p>

<p>"MOSFET vs transistor" is the same question asked loosely: a MOSFET <em>is</em> a transistor (metal-oxide-semiconductor field-effect transistor). The comparison people mean is MOSFET vs bipolar junction transistor. This page compares one part of each type — onsemi's <a href="https://www.onsemi.com/download/data-sheet/pdf/p2n2222a-d.pdf">P2N2222A</a> NPN and two onsemi N-channel MOSFETs, the small-signal <a href="https://www.onsemi.com/download/data-sheet/pdf/bss138-d.pdf">BSS138</a> and the logic-level <a href="https://www.onsemi.com/download/data-sheet/pdf/fdn337n-d.pdf">FDN337N</a> — using only guaranteed data sheet figures, then designs the same relay driver with each.</p>

<h2>Voltage control vs current control</h2>

<p>A BJT's collector current is set by its base current multiplied by its current gain, h<sub>FE</sub>. The P2N2222A's minimum h<sub>FE</sub> varies with conditions: 75 at 10 mA, 100 at 150 mA (both at V<sub>CE</sub> = 10 V), 50 at 150 mA with V<sub>CE</sub> = 1 V, and 35 at 10 mA at −55 °C. Using it as a switch means driving it into saturation — supplying more base current than the load needs at minimum gain — so the collector-emitter voltage collapses to V<sub>CE(sat)</sub>. The data sheet guarantees V<sub>CE(sat)</sub> ≤ 0.3 V at I<sub>C</sub> = 150 mA, I<sub>B</sub> = 15 mA, and ≤ 1.0 V at 500 mA, 50 mA: both at a forced gain I<sub>C</sub>/I<sub>B</sub> of 10, far below h<sub>FE</sub>. That base current flows for as long as the switch is on.</p>

<p>A MOSFET's channel is controlled by the gate-source voltage across an insulated gate. Once the gate is charged, the only DC gate current is leakage: at most 100 nA on both the BSS138 (at ±20 V) and the FDN337N (at 8 V). Current flows only while the gate charges and discharges, in proportion to its total gate charge Q<sub>g</sub>: 2.4 nC maximum at 10 V for the BSS138, 9 nC maximum at 4.5 V for the FDN337N.</p>

<h3>Input drive, compared</h3>

<table>
  <thead>
    <tr><th></th><th>P2N2222A (BJT)</th><th>FDN337N (MOSFET)</th></tr>
  </thead>
  <tbody>
    <tr><td>What the driver supplies while on</td><td>Base current, I<sub>C</sub>/10 for guaranteed saturation</td><td>Leakage only, ≤ 100 nA</td></tr>
    <tr><td>Drive to switch 100 mA</td><td>≈ 10 mA continuous</td><td>9 nC per turn-on edge (max)</td></tr>
    <tr><td>Drive to switch 500 mA</td><td>50 mA continuous</td><td>Same 9 nC</td></tr>
    <tr><td>Input voltage at turn-on</td><td>V<sub>BE(sat)</sub> 0.6 V to 1.2 V at 150 mA</td><td>Gate must reach the VGS at which RDS(on) is specified (2.5 V or 4.5 V)</td></tr>
  </tbody>
</table>

<p>The 500 mA row is the decisive one for microcontroller designs. The <a href="https://www.st.com/resource/en/datasheet/stm32g071rb.pdf">STM32G071</a> data sheet rates its GPIOs at ±8 mA with full output levels, ±15 mA with relaxed V<sub>OH</sub>/V<sub>OL</sub>, 15 mA absolute maximum per pin and 80 mA total across all pins. A saturated BJT at 500 mA needs more than three times what one pin may source; the MOSFET needs a brief charging pulse.</p>

<h2>Conduction loss: VCE(sat) vs RDS(on)</h2>

<p>A saturated BJT drops a roughly fixed voltage, so its conduction loss is about I<sub>C</sub> × V<sub>CE(sat)</sub> — linear in current. A MOSFET is a resistance, so its loss is I<sub>D</sub>² × RDS(on) — quadratic. The two cross where I = V<sub>CE(sat)</sub> / RDS(on).</p>

<p>Using guaranteed maxima (V<sub>CE(sat)</sub> = 0.3 V from the 150 mA test point; BSS138 RDS(on) ≤ 6.0 Ω at VGS = 4.5 V; FDN337N ≤ 0.082 Ω at VGS = 2.5 V), all derived:</p>

<table>
  <thead>
    <tr><th>Load current</th><th>P2N2222A, I × V<sub>CE(sat)</sub></th><th>BSS138 at 4.5 V, I²R</th><th>FDN337N at 2.5 V, I²R</th></tr>
  </thead>
  <tbody>
    <tr><td>100 mA</td><td>≤ 30 mW (0.3 V)</td><td>≤ 60 mW (0.6 V)</td><td>≤ 0.82 mW (8.2 mV)</td></tr>
    <tr><td>500 mA</td><td>≤ 500 mW (1.0 V), needs I<sub>B</sub> = 50 mA</td><td>beyond its 0.22 A rating</td><td>≤ 20.5 mW (41 mV)</td></tr>
    <tr><td>Crossover vs BJT at 0.3 V</td><td>—</td><td>0.3 / 6 = 50 mA</td><td>0.3 / 0.082 ≈ 3.7 A</td></tr>
  </tbody>
</table>

<p>Two conclusions. Against the BSS138, the BJT has lower guaranteed conduction loss above about 50 mA — and the BSS138 has no RDS(on) specification below VGS = 4.5 V, so from a 3.3 V pin it has no guarantee at all. Against the FDN337N, the crossover (≈ 3.7 A) is above both parts' ratings, so the MOSFET wins everywhere it can be used. The crossover is approximate because V<sub>CE(sat)</sub> itself changes with current; the point is which part is specified where, not the exact number. The BJT's total loss also includes base power, I<sub>B</sub> × V<sub>BE</sub> — at 100 mA and 10 mA base current, up to about 12 mW more (derived, 10 mA × 1.2 V).</p>

<h2>Speed</h2>

<p>Switching speed in a GPIO-driven circuit is usually set by the drive, not the part, but the data sheets show the characteristic difference:</p>

<ul>
  <li><strong>P2N2222A</strong> (V<sub>CC</sub> = 30 V, I<sub>C</sub> = 150 mA, I<sub>B1</sub> = I<sub>B2</sub> = 15 mA): delay ≤ 10 ns, rise ≤ 25 ns, <strong>storage ≤ 225 ns</strong>, fall ≤ 60 ns.</li>
  <li><strong>FDN337N</strong> (V<sub>DD</sub> = 5 V, I<sub>D</sub> = 1 A, VGS = 4.5 V, R<sub>GEN</sub> = 6 Ω): turn-on delay ≤ 10 ns, rise ≤ 18 ns, turn-off delay ≤ 28 ns, fall ≤ 10 ns.</li>
</ul>

<p>The BJT's storage time is the cost of saturation: the excess base charge that guarantees a low V<sub>CE(sat)</sub> has to be removed before the collector current starts to fall, and the test condition uses a reverse base current to do it. A GPIO that simply goes to 0 V through a base resistor applies no reverse drive like the test circuit, so do not expect the table's figure. The MOSFET's switching table has no storage-time entry; its turn-off is limited by how fast the driver discharges the gate — which from a GPIO through a few hundred ohms is on the order of a microsecond (worked through on <a href="/posts/mosfet-as-a-switch/">MOSFET as a switch</a>). For on/off loads neither matters; for PWM above a few kHz both want a proper driver.</p>

<h2>Thermal behaviour: paralleling and runaway</h2>

<p>MOSFET RDS(on) rises with temperature: the FDN337N's maximum goes from 0.065 Ω at 25 °C to 0.11 Ω at 125 °C (VGS = 4.5 V). Toshiba's <a href="https://toshiba.semicon-storage.com/ap-en/semiconductor/knowledge/faq/mosfet/what-are-the-considerations-when-using-mosfets-in-parallel.html">FAQ on paralleling MOSFETs</a> puts the consequence directly: "The on-resistance RDS(on) of a MOSFET has a positive temperature coefficient," and "MOSFETs are less likely to experience thermal runaway than BJTs." TI's <a href="https://www.ti.com/lit/pdf/slpa020">SLPA020</a> describes the mechanism: the FET with the lowest RDS(on) carries more current, heats up, its RDS(on) rises and current shifts to the others. Both add caveats: the threshold voltage has a negative temperature coefficient, the lowest-threshold FET turns on first and takes more of the switching loss, and each FET needs its own gate resistor and good thermal coupling.</p>

<p>BJTs go the other way. The background of <a href="https://patents.google.com/patent/US5374844A/en">US patent 5,374,844</a> summarises it: without compensation, "the current through a bipolar transistor increases due to the increasing beta" as temperature rises, so in a parallel group the hottest device draws more current until "the transistor is destroyed by the heat overload." The standard countermeasure is a small emitter ballast resistor per transistor, which lowers V<sub>BE</sub> as that transistor's current rises. For a single small-signal switch this rarely matters; it matters as soon as you parallel parts to carry more current.</p>

<h2>ESD sensitivity of the gate</h2>

<p>The MOSFET's insulated gate is what makes its drive current so small, and it is also a thin oxide that static can puncture. The BSS138 data sheet lists its human-body-model ESD rating as Class 0A. In the ANSI/ESDA/JEDEC JS-001 classification (as reproduced on <a href="https://www.thermofisher.com/us/en/home/semiconductors/esd-semiconductor-qualification.html">Thermo Fisher's ESD qualification page</a>), Class 0A is 50 V to under 125 V. Some small MOSFETs add gate protection and say so: onsemi's <a href="https://www.onsemi.com/download/data-sheet/pdf/ntr4003n-d.pdf">NTR4003N</a> lists an "ESD Protected Gate" among its features. The P2N2222A data sheet gives no ESD class, so these data sheets do not support a numeric comparison — but the practical rule holds: unprotected MOSFETs need ESD handling, and a MOSFET gate on a connector or long cable needs protection on the board.</p>

<h2>Worked example: a 100 mA relay coil from a 3.3 V GPIO</h2>

<p>The load: a relay whose coil draws 100 mA from a 5 V rail (example values; equivalent to a 50 Ω coil). The driver: an STM32G071 GPIO at 3.3 V, low-side switch. Both versions need a flyback diode across the coil — see <a href="/posts/mosfet-as-a-switch/">MOSFET as a switch</a> for why.</p>

<h3>With the P2N2222A</h3>

<p>Target a forced gain of 10, the condition at which V<sub>CE(sat)</sub> is guaranteed: I<sub>B</sub> ≈ 10 mA. The base resistor has to work across the spread of V<sub>OH</sub> (the STM32G071 guarantees ≥ 2.9 V at 8 mA) and V<sub>BE(sat)</sub> (0.6 V to 1.2 V), without exceeding the pin's 15 mA absolute maximum. With R<sub>B</sub> = 220 Ω (derived):</p>

<ul>
  <li>Lowest base current: (2.9 − 1.2) / 220 ≈ 7.7 mA — a forced gain of about 13. This is under 8 mA, so the 2.9 V V<sub>OH</sub> figure applies.</li>
  <li>Highest base current: (3.3 − 0.6) / 220 ≈ 12.3 mA — a forced gain of about 8, under the 15 mA pin limit.</li>
</ul>

<p>A forced gain of 13 is well inside the minimum h<sub>FE</sub> of 50, so the transistor saturates, but it is slightly above the gain of 10 at which V<sub>CE(sat)</sub> ≤ 0.3 V is guaranteed; check the data sheet's collector-saturation curve (Figure 4) for your margin. Conduction loss is about 30 mW plus up to about 15 mW of base power (12.3 mA × 1.2 V), well within the TO-92 package's 625 mW. The pin sources up to 12.3 mA while the relay is on, so the 80 mA total I/O budget allows about six such relays and nothing else (derived, 80 / 12.3).</p>

<h3>With a MOSFET</h3>

<p>The BSS138 is the wrong choice here: it has no RDS(on) specification below 4.5 V, and even at 4.5 V its 6 Ω maximum would drop 0.6 V at 100 mA. The FDN337N, specified at 2.5 V, drops at most 8.2 mV and dissipates under 1 mW (derived). Drive it through a 470 Ω series resistor (peak charging current 3.3 / 470 ≈ 7 mA) with a 100 kΩ gate pull-down. The pin sources nothing once the gate is charged, so GPIO count is no longer limited by the current budget.</p>

<p>Result: the MOSFET version dissipates more than 30 times less in the switch and frees the pin's current budget; the BJT version works, costs a base resistor sized with care, and consumes a tenth of the load current from the MCU for as long as the relay is on.</p>

<h3>Failure case: too little base drive</h3>

<p>The same P2N2222A circuit with a 4.7 kΩ base resistor — a value copied from a logic pull-up. Base current is (3.3 − 1.2) / 4700 ≈ 0.45 mA to (3.3 − 0.6) / 4700 ≈ 0.57 mA (derived). To carry 100 mA the transistor would need a gain of about 220 or more. Using the data sheet's minimum h<sub>FE</sub> of 50 as a rough bound, only about 22 mA is guaranteed (derived, 50 × 0.45 mA).</p>

<p>At 22 mA the transistor is in its active region, not saturated: the coil drops 22 mA × 50 Ω ≈ 1.1 V, leaving about 3.9 V across the transistor, which dissipates about 87 mW and runs about 17 °C above ambient at its 200 °C/W (all derived). Whether the relay pulls in depends on its must-operate voltage — and on the individual transistor's gain, which is why this design can pass on the bench with a high-gain unit and fail in production or in the cold, where minimum h<sub>FE</sub> at 10 mA drops from 75 to 35 at −55 °C.</p>

<p>The diagnostic is one multimeter reading: V<sub>CE</sub> on a switching BJT that is on should be a few hundred millivolts. Volts mean it is not saturated.</p>

<h2>When each wins</h2>

<table>
  <thead>
    <tr><th>Situation</th><th>Better choice</th><th>Why</th></tr>
  </thead>
  <tbody>
    <tr><td>Loads above a few hundred mA from a GPIO</td><td>MOSFET (logic-level)</td><td>No continuous drive current; I²R with milliohm RDS(on)</td></tr>
    <tr><td>Many outputs on one MCU</td><td>MOSFET</td><td>BJT base currents add up against the total I/O current limit</td></tr>
    <tr><td>Battery-powered, output on for long periods</td><td>MOSFET</td><td>Base current is a permanent drain; gate leakage is nanoamps</td></tr>
    <tr><td>Paralleling devices for current</td><td>MOSFET</td><td>Positive RDS(on) tempco helps sharing; BJTs need ballast resistors</td></tr>
    <tr><td>Only a non-logic-level or small-signal MOSFET available at your VGS</td><td>BJT</td><td>A BJT saturates from a 3.3 V or 5 V pin with the right base resistor</td></tr>
    <tr><td>Small loads (LEDs, buzzers, ~100 mA relays) with through-hole parts</td><td>Either</td><td>Both work; BJT needs a correctly sized base resistor</td></tr>
    <tr><td>Input exposed to static with no protection budget</td><td>BJT, or a MOSFET with an ESD-protected gate</td><td>Small MOSFET gates can be rated below 125 V HBM</td></tr>
  </tbody>
</table>

<p>Whichever you choose, the output's state while the MCU is in reset is set by hardware: a floating gate or base can turn the load on. A gate-to-source or base-to-emitter pull-down fixes it, and a <a href="/posts/hardware-in-the-loop-testing/">hardware-in-the-loop</a> test that holds the MCU in reset proves it. For choosing between NPN and PNP and for high-side switching with bipolar parts, see <a href="/posts/npn-vs-pnp-transistor/">NPN vs PNP transistors</a>; for the fast gate-current spikes a switching MOSFET puts on the supply, <a href="/posts/decoupling-capacitors/">decoupling capacitors</a>.</p>
`;
