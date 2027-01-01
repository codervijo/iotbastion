// v3.C — fundamentals: decoupling capacitors.
// Primary keyword: "decoupling capacitor". Secondaries: "bypass capacitor",
// "decoupling capacitor placement", "100nF decoupling capacitor".
// Sources fetched 2027-01-01: ST AN2586 Rev 8 (STM32F10xxx hardware development,
// §2.2 power supply schemes, §6.4 decoupling); ST AN2834 Rev 10 (ADC accuracy,
// §4.2.1 supply/reference decoupling, ferrite + capacitor LC oscillation);
// TI SPRABV2 (BGA decoupling: PDN frequency bands, one value vs mixed values,
// bulk per 10 pins, derating); TI SLAA903 (equivalent capacitor model,
// self-resonance, typical ESL by package); ROHM 63AN091E (impedance
// characteristics of bypass capacitors, |Z| and fr equations, anti-resonance,
// electrolytic at low temperature); Murata "Voltage characteristics of
// electrostatic capacitance" (DC bias); Nordic nWP-030 "Power Supply Decoupling
// Capacitor" DC bias page (Murata part table); Espressif ESP32 hardware design
// guidelines schematic checklist (10 µF for TX current, rail collapse);
// ESP-IDF fatal errors (brownout detector); Bittner et al., "The Forgotten
// Threat of Voltage Glitching: A Case Study on Nvidia Tegra X2 SoCs"
// (arXiv:2108.06131).
// Not fetched (analog.com unreachable from this network on 2027-01-01):
// ADI MT-101. No claim below depends on it.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "decoupling-capacitors",
  title: "Decoupling Capacitor: Placement, Values, Failure Modes",
  excerpt:
    "What a decoupling (bypass) capacitor does, why 100 nF sits at every VDD pin, where to place it, DC-bias derating, and why glitch attackers remove them.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is a bypass capacitor the same as a decoupling capacitor?",
      a: "In practice, yes. Vendor documents use the two names for the same part: TI's SPRABV2 lists 'pin (bypass or decoupling) capacitors' as one element of the power distribution network. ROHM's note calls the same part a bypass capacitor and describes both jobs it does: shunting supply noise to ground and supplying sudden load current.",
    },
    {
      q: "Why is 100 nF the standard decoupling capacitor value?",
      a: "It is what vendor hardware guides specify: ST's AN2586 asks for one 100 nF ceramic capacitor per VDD pin on STM32F1 parts, and TI's SPRABV2 recommends a single 0.1 µF to 0.2 µF value in the smallest package you can manufacture. A 100 nF MLCC in 0402 or 0603 has a self-resonant frequency of roughly 18 to 23 MHz (derived from TI's typical ESL figures) and loses very little capacitance to DC bias at 3 V, which is why it is a good default. The datasheet of your part overrides the rule of thumb.",
    },
    {
      q: "Do I need one decoupling capacitor per VDD pin?",
      a: "For most microcontrollers the vendor says so: AN2586 specifies one 100 nF per VDD pin plus a 4.7 µF to 10 µF bulk capacitor, and AN2834 says to use separate decoupling capacitors for multiple VDD/VSS pins. Fine-pitch BGAs are the exception: TI's SPRABV2 recommends one 0.1 µF capacitor for every two power pins because one per pin cannot be placed.",
    },
    {
      q: "Should the capacitor go before or after the via?",
      a: "The goal is the smallest loop between the capacitor, the power pin and the ground pin. ST says to place the capacitors as close as possible to, or below, the pins on the underside of the PCB. For BGAs, TI says the balls should go straight to the power and ground planes, and warns not to wire the ball to the capacitor before going to the plane.",
    },
    {
      q: "Can I replace a 0402 10 µF MLCC with a 0805 10 µF from another vendor?",
      a: "Only after checking two curves. ROHM notes that capacitors with the same capacitance can have different impedance characteristics if the case size or model differs, and Murata's data shows that high-dielectric-constant MLCCs lose a large share of their capacitance under DC bias. Compare impedance versus frequency and capacitance versus DC bias at your rail voltage, not just the marked value and voltage rating.",
    },
    {
      q: "Why would someone remove decoupling capacitors from a board?",
      a: "To make voltage glitching work. Decoupling capacitors fight fast supply changes, so they also soften an attacker's deliberately injected glitch. In the published Tegra X2 attack, the researchers desoldered all decoupling capacitors on the targeted rail before connecting a glitching MOSFET to one of the freed pads.",
    },
  ],
};

export const body = `
<p><strong>A decoupling capacitor (also called a bypass capacitor) is a capacitor placed between a chip's power pin and its ground pin, as close to the pins as possible, so that the chip's fast current spikes are supplied locally instead of through the long, inductive path back to the regulator.</strong> It holds the supply voltage at the pin steady during switching transients and shunts high-frequency noise to ground. The usual microcontroller recipe is one 100 nF ceramic capacitor per VDD pin plus one larger bulk capacitor of about 10 µF per rail, as in ST's <a href="https://www.st.com/resource/en/application_note/an2586-getting-started-with-stm32f10xxx-hardware-development-stmicroelectronics.pdf">AN2586</a>. Placement, package size and the capacitor's real capacitance at the working voltage matter as much as the value printed on the schematic.</p>

<p>This page explains why those values work, how a capacitor stops being a capacitor above its self-resonant frequency, where to put it, the disagreement between vendors about mixing values, the failure modes that turn into resets and noisy ADC readings, and why removing decoupling capacitors is a standard step when an attacker sets up a voltage-glitching rig.</p>

<h2>What a decoupling capacitor actually does</h2>

<p>ROHM's application note on <a href="https://fscdn.rohm.com/en/products/databook/applinote/common/bypass_capacitor_impedance_characteristics_an-e.pdf">bypass capacitor impedance characteristics</a> describes two roles. The first is to send noise on the supply line to ground: because a capacitor's AC impedance falls as frequency rises, high-frequency noise passes to ground more easily. The second is to stop the supply voltage sagging when the load current changes suddenly. The power trace has impedance, so a step in load current causes a voltage drop at the pin; the capacitor discharges to fill the dip and charges again afterwards, acting, in ROHM's words, like "an auxiliary power supply that functions for a short time".</p>

<p>TI's <a href="https://www.ti.com/lit/pdf/slaa903">SLAA903</a> puts the same idea in one line: bypass capacitors fulfil "the sudden switching current requirement for the device" and decouple voltage noise on the power pins.</p>

<p>A digital chip needs this because its current is not constant. TI's <a href="https://www.ti.com/lit/pdf/SPRABV2">SPRABV2</a> notes that load noise arrives "at all different frequencies", depending on clock frequencies and even the software routine running, so the supply has to stay low-impedance over a wide range of frequencies to avoid droop at the pins.</p>

<h2>The real capacitor: ESR, ESL and self-resonance</h2>

<p>A physical capacitor is not a pure capacitance. Both TI and ROHM model it as a series circuit of capacitance C, equivalent series resistance (ESR) and equivalent series inductance (ESL). ROHM gives the impedance as:</p>

<pre><code>|Z| = sqrt( ESR^2 + (2*pi*f*ESL - 1/(2*pi*f*C))^2 )

f_r = 1 / (2*pi*sqrt(ESL * C))</code></pre>

<p>At low frequency the 1/(2πfC) term dominates and the part behaves as a capacitor. At high frequency the 2πf·ESL term dominates and it behaves as an inductor, with impedance rising with frequency. At the self-resonant frequency f<sub>r</sub> the two cancel and only ESR is left. TI's SLAA903 states the consequence plainly: beyond the self-resonant frequency the capacitor "loses its capacitive properties and does not offer any decoupling".</p>

<p>ESL is set mostly by the package, not the capacitance. SLAA903 lists typical ESL by surface-mount size:</p>

<table>
  <thead>
    <tr><th>Package</th><th>Typical ESL (TI SLAA903)</th><th>f<sub>r</sub> with 100 nF (derived)</th></tr>
  </thead>
  <tbody>
    <tr><td>0201</td><td>400 pH</td><td>≈ 25.2 MHz</td></tr>
    <tr><td>0402</td><td>500 pH</td><td>≈ 22.5 MHz</td></tr>
    <tr><td>0603</td><td>750 pH</td><td>≈ 18.4 MHz</td></tr>
    <tr><td>0805</td><td>800 pH</td><td>≈ 17.8 MHz</td></tr>
    <tr><td>1206</td><td>1250 pH</td><td>≈ 14.2 MHz</td></tr>
  </tbody>
</table>

<p>The third column is arithmetic from the ROHM equation and TI's ESL figures, for the capacitor alone. On a real board the pad, trace and via inductance add in series, so the loop's resonance sits lower. ROHM makes the same point: an actual PCB "has a parasitic inductance component due to wiring", so the impedance may not fall as far as the capacitor's own curve suggests.</p>

<h3>Worked example: why 100 nF rather than 10 nF or 10 µF</h3>

<p>Using the same equation, a 10 nF 0402 with 500 pH ESL resonates at about 71 MHz, and a 10 µF part with 800 pH at about 1.8 MHz (both derived). Above its resonance, each of them is simply an inductor of roughly the package's ESL. TI's SPRABV2 makes the point that matters: with modern ceramic dielectrics, "inductance is related only to the physical size of the capacitor body rather than the value", so a 0.1 µF and a 0.01 µF in the same 0402 body show the same high-frequency slope. The smaller value buys no extra high-frequency performance; it only gives up low-frequency capacitance. That is the reasoning behind TI's recommendation of a single 0.1 µF to 0.2 µF value in the smallest package you can manufacture, and its remark that values below 0.1 µF "are not very useful in most systems".</p>

<h2>Where to place a decoupling capacitor</h2>

<p>Every vendor guide says the same thing in different words: the capacitor must be close to the pin it serves, and the loop from the power pin through the capacitor to the ground pin must be as small as possible.</p>

<ul>
  <li><strong>As close as possible, or underneath.</strong> AN2586 §6.4 says the capacitors "need to be placed as close as possible to, or below, the appropriate pins on the underside of the PCB", and that all power and ground connections, "including pads, tracks and vias", must have as low an impedance as possible, typically with thick tracks and dedicated power planes on multilayer boards.</li>
  <li><strong>One per pin pair on MCUs.</strong> ST's <a href="https://www.st.com/resource/en/application_note/an2834-how-to-get-the-best-adc-accuracy-in-stm32-microcontrollers-stmicroelectronics.pdf">AN2834</a> points out that on most STM32 parts the VDD and VSS pins sit next to each other, so a capacitor can be connected "very close to the microcontroller with very short leads", and for multiple VDD/VSS pairs to "use separate decoupling capacitors".</li>
  <li><strong>Straight to the planes on BGAs.</strong> SPRABV2 recommends power and ground from the BGA go "as directly as possible" to the planes, with short traces from the capacitors to the planes, and warns: "Do not wire the BGA balls to the capacitor before going to the ground and power plane!" It also recommends one 0.1 µF for every two power pins on fine-pitch BGAs, because one per pin is impossible at pitches below 1.0 mm.</li>
  <li><strong>Several in parallel lower inductance.</strong> SPRABV2 notes that "more capacitors reduces inductance because of their parallel connection". Two identical capacitors in parallel halve the ESL as well as doubling the capacitance, which one larger part in the same package does not do (derived from the series model above).</li>
</ul>

<h3>Worked example: decoupling an STM32F1 from its application note</h3>

<p>AN2586 §2.2 gives a complete recipe for the STM32F10xxx:</p>

<ul>
  <li><strong>VDD pins:</strong> one 100 nF ceramic per VDD pin, plus one tantalum or ceramic capacitor of minimum 4.7 µF, typically 10 µF. The reference figure labels this "N × 100 nF + 1 × 10 µF".</li>
  <li><strong>VDDA (analog supply):</strong> 100 nF ceramic plus 1 µF tantalum or ceramic.</li>
  <li><strong>VREF+, if driven from a separate reference:</strong> 100 nF plus 1 µF on the pin.</li>
  <li><strong>VBAT without a battery:</strong> tied to VDD with a 100 nF ceramic.</li>
  <li><strong>Optional analog filtering:</strong> VDDA fed from VDD through a ferrite bead, and VREF+ from VDDA through a resistor of about 47 Ω.</li>
</ul>

<p>For a package with four VDD pins that is four 100 nF parts, one 10 µF bulk part, and a 100 nF + 1 µF pair on VDDA: six capacitors before any peripheral is considered. The list is specific to this family; AN2834, for example, gives 10 nF + 1 µF on VDDA for the packages it describes. The device datasheet and its own hardware getting-started note are the authority for the part you are using.</p>

<h2>Bulk versus local capacitors</h2>

<p>A board's power distribution network is a chain of stages, each effective over a different frequency band. SPRABV2 gives approximate ranges:</p>

<table>
  <thead>
    <tr><th>Element</th><th>Approximate range (TI SPRABV2)</th></tr>
  </thead>
  <tbody>
    <tr><td>Power supply response</td><td>0 to ~30 kHz (varies considerably)</td></tr>
    <tr><td>Bulk power supply capacitors</td><td>70 Hz to ~40 kHz</td></tr>
    <tr><td>Secondary bulk capacitors, near the chip</td><td>15 kHz to 1 MHz</td></tr>
    <tr><td>Bypass / decoupling capacitors</td><td>1 MHz to 250 MHz</td></tr>
    <tr><td>Planar and on-die capacitance</td><td>250 MHz and above</td></tr>
  </tbody>
</table>

<p>The local 100 nF capacitors deliver the fast edges; the bulk capacitors recharge them. SPRABV2 recommends at least one bulk capacitor of about 15 µF or larger for every ten or so power pins, and notes that bulk parts "are not low enough inductance to replace" the pin capacitors, so both are needed. The bulk capacitor can sit a little farther away, but "as close to the part as practical".</p>

<p>Two cautions from the same note. Too much bulk capacitance on one rail slows its start-up ramp and can change the power-sequencing order, so check that the main reset stays asserted until all rails are stable. And for tantalum and electrolytic capacitors, pick a voltage rating "substantially higher (2x)" than the applied voltage and check the manufacturer's derating curve.</p>

<p>Electrolytic bulk capacitors have their own limits. In ROHM's example, a 330 µF aluminium electrolytic is ESR-limited above about 10 kHz, and its impedance at −40 °C is an order of magnitude higher than at +25 °C, because the electrolyte becomes more viscous and resistive in the cold. A product rated for outdoor use needs its bulk capacitor checked at the low end of its temperature range.</p>

<h2>Mixing values: the two schools</h2>

<p>The familiar 100 nF + 10 nF + 1 nF ladder comes from a real argument, but vendors now disagree about it.</p>

<p><strong>For mixing:</strong> ROHM shows that a single 22 µF MLCC's impedance rises above about 1 MHz, and that adding capacitors from 100 pF to 1 µF in parallel keeps the combined impedance low over a wider band. It then adds the caveat: MLCCs with widely different self-resonant frequencies can form a parallel resonance, an "anti-resonance point", where combined impedance rises. Its advice is to "check with the actual equipment".</p>

<p><strong>Against mixing:</strong> TI's SPRABV2 says studies have shown that different values "do not usually add in a complementary fashion" and "can resonate considerably at unpredictable frequencies", raising impedance between the resonances. Since inductance now depends on body size rather than value, TI recommends one value, 0.1 µF to 0.2 µF, in the smallest manufacturable package, unless the device datasheet says otherwise.</p>

<p>The reconciliation is in the physics both notes share. A smaller value in the same package does not resonate higher by virtue of a lower ESL, only by virtue of lower C, and it opens an anti-resonance gap with its neighbours. A smaller package does lower ESL. The effective way to extend decoupling upwards is smaller bodies, more of them in parallel, and shorter loops. Mixed values are worth it only where a measured or simulated impedance curve shows they help.</p>

<h2>DC bias: the capacitance you don't get</h2>

<p>High-dielectric-constant MLCCs (X5R, X7R, Y5V and similar) use barium-titanate-based ferroelectric dielectrics whose effective capacitance falls as DC voltage is applied. Murata's <a href="https://article.murata.com/article/voltage-characteristics-of-electrostatic-capacitance">article on voltage characteristics of capacitance</a> describes this as "peculiar to high dielectric constant-type" MLCCs; C0G temperature-compensating types, film, tantalum and polymer capacitors show little of it. Murata's example is a 100 µF 6.3 V part at 1.8 V DC: about 10% lower for X5R, about 40% lower for Y5V. Its advice is not to accept the catalogue capacitance "without question".</p>

<p>Nordic's white paper on <a href="https://docs.nordicsemi.com/r/bundle/nwp_030/page/wp/nwp_030/dc_bias.html">power supply decoupling capacitors</a> tabulates Murata parts at 3 V bias:</p>

<table>
  <thead>
    <tr><th>Murata part</th><th>Value</th><th>Dielectric / size</th><th>Rated</th><th>Change at 3 V</th><th>Effective at 3 V (derived)</th></tr>
  </thead>
  <tbody>
    <tr><td>GRM155R61A104KA01</td><td>100 nF</td><td>X5R / 0402</td><td>10 V</td><td>−3%</td><td>≈ 97 nF</td></tr>
    <tr><td>GRM155R61A105KE15</td><td>1.0 µF</td><td>X5R / 0402</td><td>10 V</td><td>−20%</td><td>≈ 0.8 µF</td></tr>
    <tr><td>GRM155R61A475MEAA</td><td>4.7 µF</td><td>X5R / 0402</td><td>10 V</td><td>−30%</td><td>≈ 3.3 µF</td></tr>
    <tr><td>GRM155R70J105KA12</td><td>1.0 µF</td><td>X7R / 0402</td><td>6.3 V</td><td>−40%</td><td>≈ 0.6 µF</td></tr>
  </tbody>
</table>

<p>Nordic's summary is that "small packages with high marked nominal capacitance" degrade fastest under DC bias. The 100 nF 0402 is barely affected, which is one more reason it works as the default pin capacitor. The big values in small packages are the problem: a schematic that shows 4.7 µF on a 3.3 V rail may in practice be about 3.3 µF, and a bulk budget built on nominal values can be well short. Note that the X7R 1.0 µF part, rated 6.3 V, lost more than the 10 V X5R 1.0 µF part: the dielectric code alone does not predict DC-bias loss, and the voltage rating and the specific part matter.</p>

<h2>Failure modes worth recognising</h2>

<h3>Capacitor present, but in the wrong place</h3>

<p>A capacitor connected to the pin through a long, thin trace, or one that reaches ground through a distant via, adds the trace's inductance in series with the part's own ESL. From the equation above, any added series inductance lowers the loop's resonance and raises its impedance at the frequencies the capacitor was chosen for. This is why AN2586 asks for thick tracks and placement directly at or below the pins, and why SPRABV2 warns against routing a BGA ball to the capacitor before reaching the plane. The schematic is identical either way; only the layout review catches it.</p>

<h3>Capacitance lost to DC bias</h3>

<p>A rail designed with nominal values, such as a 4.7 µF X5R 0402 as the only bulk capacitance on 3.3 V, has roughly 30% less capacitance than the schematic says, per the Nordic/Murata data above. The symptom is a rail that looks adequate in a calculation and droops more than expected under load. The fix is to size from the capacitance-versus-DC-bias curve at the working voltage, or to move to a larger case size for the same value.</p>

<h3>Brown-out resets when the radio transmits</h3>

<p>Wireless MCUs draw short, large current bursts when the transmitter turns on. Espressif's <a href="https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32/schematic-checklist.html">ESP32 schematic checklist</a> says that when ESP32 transmits "there may be a sudden increase in the current draw, causing power rail collapse", and highly recommends a 10 µF capacitor on the analog power rail, an extra 10 µF at the main power entrance, and a 3.3 V supply able to deliver no less than 500 mA. If the rail sags far enough, the chip's brown-out detector, which the <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-guides/fatal-errors.html">ESP-IDF documentation</a> says is enabled by default, prints "Brownout detector was triggered" and resets the chip. The mechanism produces a characteristic symptom: a device that boots normally and resets when it starts transmitting. Insufficient bulk capacitance (or capacitance lost to DC bias) near the radio supply and a supply that cannot source the burst are the usual suspects.</p>

<h3>Ferrite bead and capacitor ringing</h3>

<p>A ferrite bead between VDD and VDDA is a common analog filter, and AN2586 suggests it. AN2834 warns that the bead's inductance and the decoupling capacitor form an LC circuit that "can start to oscillate" when consumption changes quickly, and that the oscillation on VREF+ can disturb ADC measurements. Its advice is to use small inductances with lossy ferrite cores. The <a href="/posts/sar-adc-successive-approximation/">SAR ADC guide</a> covers why reference noise turns directly into conversion error.</p>

<h3>A substituted part with the same value</h3>

<p>ROHM closes its note with a supply-chain warning: after mass production, a buyer may choose an alternative part by capacitance and voltage rating alone, but parts "from the same manufacturer may have different characteristics if their model names are different only by a single character". The suggested control is a note on the schematic and BOM marking decoupling parts whose impedance characteristics must be checked before substitution.</p>

<h2>The security angle: decoupling capacitors and voltage glitching</h2>

<p>Decoupling capacitors exist to resist fast changes in supply voltage. A <a href="/posts/voltage-glitching-side-channel-attacks/">voltage-glitching attack</a> is a deliberately injected fast change in supply voltage, so the board's own decoupling works against the attacker, and removing it is a routine part of preparing a target.</p>

<p>The published attack on the Nvidia Tegra X2 by Bittner, Krachenfels, Galauner and Seifert, <a href="https://arxiv.org/abs/2108.06131">"The Forgotten Threat of Voltage Glitching"</a>, spells the steps out. A crowbar circuit, a MOSFET between the device's supply and ground, injects the glitch. The authors note that decoupling capacitors close to the chip are a good soldering point for the MOSFET, but "might reduce the effectiveness of the voltage drop", so "desoldering them can be beneficial to achieve shorter glitches". On the TX2 module, after identifying the rail that powers the boot processor by probing the decoupling capacitors under the SoC, they "desoldered all decoupling capacitors" on that rail, removed two electrolytic capacitors, and wired the MOSFET to one of the freed pads.</p>

<p>The same paper lists board-level mitigations that follow directly from this: heat- and solvent-resistant epoxy and non-removable metal shielding to block access to the rails and the removal of capacitors, and capacitance embedded in the PCB, which "could reduce the effectiveness or accuracy" of fault injection "to a certain extent". It also notes the limit: an attacker targeting a single device can build a custom PCB for the SoC that omits decoupling altogether. Board design raises the cost of an attack; it does not replace on-chip glitch and brown-out detection and software that fails closed, which the <a href="/posts/voltage-glitching-side-channel-attacks/">glitching guide</a> covers. Where a product's threat model includes physical access, the decoupling network on the core rail belongs in it; the <a href="/posts/stride-threat-model-embedded/">STRIDE walkthrough for embedded devices</a> shows how to record that.</p>

<h2>Practical checklist</h2>

<ul>
  <li>Start from the device's own hardware application note, not a generic rule: it gives the per-pin value, the bulk value and the analog-rail recipe.</li>
  <li>Use one 100 nF MLCC per VDD/VSS pair (per two pins on fine-pitch BGAs), in the smallest package your assembly house builds reliably.</li>
  <li>Review the layout, not just the schematic: capacitor at or directly under the pins, shortest possible loop to ground, vias straight into the planes.</li>
  <li>Size bulk and mid-value MLCCs from the DC-bias curve at the working voltage. Treat the marked value on a small, high-capacitance part as an upper bound.</li>
  <li>Give radio supply pins the extra bulk capacitance the vendor specifies, and size the regulator for the transmit burst, not the average current.</li>
  <li>Enable the brown-out detector, and test resets under worst-case load on a <a href="/posts/hardware-in-the-loop-testing/">hardware-in-the-loop rig</a> with a programmable supply, including at the low end of the temperature range.</li>
  <li>Mark decoupling parts on the BOM as "do not substitute without impedance and DC-bias check".</li>
  <li>If physical attacks are in scope, record the core-rail decoupling as an attack surface and decide whether epoxy, shielding or embedded capacitance is warranted.</li>
</ul>
`;
