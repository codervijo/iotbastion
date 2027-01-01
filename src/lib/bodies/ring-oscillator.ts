// v3.C — ring oscillator. Primary keyword: "ring oscillator".
// Secondaries: "ring oscillator frequency", "ring oscillator odd number of inverters",
// "ring oscillator puf", "ring oscillator fpga".
// Sources fetched 2027-01-01: TI SN74HC04 data sheet (SCLS078H, rev. April 2021) §6.5, §6.7,
// Fig. 7-1/7-3; Saarinen, "On Entropy and Bit Patterns of Ring Oscillator Jitter" (arXiv
// 2102.02196v4); Suh & Devadas, "Physical Unclonable Functions for Device Authentication and
// Secret Key Generation" (DAC 2007); RP2040 datasheet §2.17 (ROSC); ST RM0090 Rev 23 §24.3;
// AMD UG912 DONT_TOUCH (2026.2); AMD UG949 "Loops and Latch Loops" (2026.2); AMD UG906
// TIMING-23 (2023.1); Quartus Prime help "keep Verilog HDL Synthesis Attribute" (17.0).
// Frequencies are derived from the SN74HC04 tpd values with f = 1/(2·N·tpd); none are measured.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "ring-oscillator",
  title: "Ring Oscillator: Frequency, Odd Stages, Jitter and Uses",
  excerpt:
    "Why a ring oscillator needs an odd number of inverters, f = 1/(2·N·tpd) from the 74HC04 datasheet, jitter, TRNGs, RO-PUFs and building one in an FPGA.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Why does a ring oscillator need an odd number of inverters?",
      a: "Because the loop must contradict itself. With an odd number of inversions, the signal arriving back at the first input is the opposite of what is there, so the node keeps toggling. With an even number, every node can sit at a consistent value forever; two inverters in a loop are a bistable latch, not an oscillator. What must be odd is the total number of inversions round the loop, not necessarily the number of cells a vendor calls stages.",
    },
    {
      q: "How accurate is f = 1/(2·N·tpd)?",
      a: "It is a first-order estimate. The datasheet tpd is measured into a specific test load (50 pF for the SN74HC04) and is defined as the larger of tPLH and tPHL, while each stage in a ring drives a different load and alternates rising and falling edges. The period is really N·(tPLH + tPHL) at the actual load, and it also moves with supply voltage and temperature. Use the formula to pick the stage count, then measure.",
    },
    {
      q: "Can I use a ring oscillator as a clock?",
      a: "Only where frequency accuracy doesn't matter. The RP2040 boots from its ring oscillator, but its datasheet says the frequency varies with process, voltage and temperature, so it cannot clock the RTC, USB or ADC, and recommends the crystal oscillator and PLLs for accurate clocks. Use a crystal when timing matters.",
    },
    {
      q: "Is a ring oscillator's output random?",
      a: "Its phase jitter is, but its output is mostly a predictable square wave. A TRNG samples a free-running ring with an independent clock so that accumulated jitter makes each sample unpredictable, then measures and conditions the result. Reading it from a clock derived from the same ring gives no randomness: the RP2040 datasheet says its RANDOMBIT is not random if the cores run from the ring oscillator.",
    },
    {
      q: "Why does my FPGA tool complain about a combinational loop?",
      a: "Because a ring oscillator is one by design, and synchronous FPGA flows treat loops as errors. AMD's UG949 says a good design has no combinational loops and that the timing engine breaks loops, so the broken paths are not timed. For a deliberate ring, isolate it in its own module, mark its nets with DONT_TOUCH (AMD) or keep (Intel) so they are not optimised, and never use its output as a timed clock.",
    },
  ],
};

export const body = `
<p><strong>A ring oscillator is an odd number of inverters connected in a loop, with the last output driving the first input.</strong> Because the loop has an odd number of inversions it has no stable state, so a transition keeps circulating, and the output is a square wave with a period of about 2·N·t<sub>pd</sub> for N stages of propagation delay t<sub>pd</sub>. Five 74HC04 inverters at 4.5 V, using the datasheet's typical 9 ns delay, give about 11 MHz. Ring oscillators are cheap and need no external parts, but their frequency moves with process, supply voltage and temperature, and their timing jitter is random — which is why they are used as boot clocks, speed monitors, physical unclonable functions and the entropy source in many <a href="/posts/true-random-number-generator/">true random number generators</a>.</p>

<h2>How a ring oscillator works</h2>

<p>Take N inverters, each output feeding the next input, and connect the last output back to the first input. Suppose node 0 goes high. After one propagation delay node 1 goes low, after two node 2 goes high, and so on. After N delays the transition reaches the end of the ring and arrives back at node 0. With N odd, the signal arriving is the <em>inverse</em> of node 0's current value, so node 0 flips and the process repeats.</p>

<h3>Why the stage count must be odd</h3>

<p>With an even number of inversions, every node can hold a value that agrees with its neighbours: 0, 1, 0, 1… all the way round, with the last node handing the first exactly the value it already has. Nothing forces a change, so the ring settles and stays there. Two cross-coupled inverters are the simplest case, and they form the storage loop at the heart of a latch or SRAM cell — a bistable element, the opposite of an oscillator. The <a href="/posts/latch-vs-flip-flop/">latch vs flip-flop</a> page covers how that bistable loop is used on purpose.</p>

<p>The rule is about inversions, not cells. The RP2040's ring oscillator is described in its <a href="https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf">datasheet</a> (§2.17.3) as 8 stages, with its frequency ranges using 8, 6, 4 or 2 of them; the datasheet does not describe the stage circuit, so a vendor "stage" is not necessarily one single-ended inverter. If you build one from discrete inverters or LUTs, count the logical inversions round the loop and make it odd.</p>

<h3>Deriving the frequency: f = 1/(2·N·t<sub>pd</sub>)</h3>

<p>One full period needs node 0 to go high and then low again. Each of those transitions takes one trip round the ring, N stage delays. So:</p>

<pre><code>T = 2 · N · tpd        f = 1 / (2 · N · tpd)</code></pre>

<p>More exactly, over one period each stage produces one rising and one falling output edge, so T = N · (t<sub>PLH</sub> + t<sub>PHL</sub>). TI's <a href="https://www.ti.com/lit/ds/symlink/sn74hc04.pdf">SN74HC04 data sheet</a> (Figure 7-3) defines t<sub>pd</sub> as the larger of t<sub>PLH</sub> and t<sub>PHL</sub>, so 2·N·t<sub>pd</sub> is an upper bound on the period, and the frequency derived from it is a lower bound, under the same load conditions.</p>

<h2>Worked example: a 5-stage 74HC04 ring</h2>

<p>The SN74HC04 is a hex inverter: six independent inverters, 2 V to 6 V supply. Use five for the ring and the sixth to buffer the output, so a probe or the next circuit doesn't load one of the ring nodes. The switching-characteristics table (§6.7) gives t<sub>pd</sub> from A to Y:</p>

<table>
  <thead>
    <tr><th>V<sub>CC</sub></th><th>Typ, 25 °C</th><th>Max, 25 °C</th><th>Max, −40 to 85 °C</th></tr>
  </thead>
  <tbody>
    <tr><td>2 V</td><td>45 ns</td><td>95 ns</td><td>120 ns</td></tr>
    <tr><td>4.5 V</td><td>9 ns</td><td>19 ns</td><td>24 ns</td></tr>
    <tr><td>6 V</td><td>8 ns</td><td>16 ns</td><td>20 ns</td></tr>
  </tbody>
</table>

<p>With N = 5 the period is 10·t<sub>pd</sub>. Derived from the table:</p>

<table>
  <thead>
    <tr><th>Condition (N = 5)</th><th>t<sub>pd</sub></th><th>Period 10·t<sub>pd</sub></th><th>Frequency</th></tr>
  </thead>
  <tbody>
    <tr><td>4.5 V, typical, 25 °C</td><td>9 ns</td><td>90 ns</td><td>≈ 11.1 MHz</td></tr>
    <tr><td>4.5 V, max, 25 °C</td><td>19 ns</td><td>190 ns</td><td>≈ 5.3 MHz</td></tr>
    <tr><td>4.5 V, max, −40 to 85 °C</td><td>24 ns</td><td>240 ns</td><td>≈ 4.2 MHz</td></tr>
    <tr><td>6 V, typical, 25 °C</td><td>8 ns</td><td>80 ns</td><td>12.5 MHz</td></tr>
    <tr><td>2 V, typical, 25 °C</td><td>45 ns</td><td>450 ns</td><td>≈ 2.2 MHz</td></tr>
  </tbody>
</table>

<p>A 3-stage ring at 4.5 V typical would be 1/(6 × 9 ns) ≈ 18.5 MHz; a 7-stage ring 1/(14 × 9 ns) ≈ 7.9 MHz (both derived).</p>

<p>Two conclusions. First, the spread is wide: at 4.5 V the guaranteed-maximum delay over temperature is 2.7 times the typical, so the same circuit can legitimately run anywhere between the "max" and "typical" columns, and supply voltage changes it by a factor of five across the part's range. A ring oscillator is not a frequency reference. Second, the numbers are estimates: the data sheet specifies t<sub>pd</sub> into a 50 pF load that includes probe and jig capacitance (Figure 7-1), whereas inside the ring each output drives one HC input, specified at 3 pF typical and 10 pF maximum (§6.5), plus the trace. The real frequency at your load will differ from the table; measure it.</p>

<h2>Jitter, supply and temperature sensitivity</h2>

<p>Because the frequency depends on every stage's delay, anything that changes delay changes the frequency. The RP2040 datasheet says its ring oscillator's frequency "varies with Process, Voltage and Temperature (PVT)", which is why it cannot clock the RTC, USB or ADC, and notes the frequency may have drifted after leaving DORMANT mode because supply voltage and chip temperature changed. Suh and Devadas measured the same effect in FPGAs: ring oscillator frequencies change significantly with temperature and voltage, and two rings can even swap which is faster.</p>

<p>On top of that slow drift is fast, random <strong>jitter</strong>: each period differs slightly from the last. Saarinen's <a href="https://arxiv.org/pdf/2102.02196">analysis of ring-oscillator jitter</a> identifies Johnson–Nyquist thermal noise as an important contributor and recaps a model in which the variance of the accumulated timing uncertainty grows almost linearly with time and scales with absolute temperature, supply voltage and inversely with power dissipation. The paper notes that such models only capture unavoidable noise; supply noise, substrate coupling and asymmetry add more, so in practice jitter is measured, not calculated.</p>

<p>For a clock, jitter and PVT drift are defects. For a random number generator, the jitter is the product.</p>

<h2>What ring oscillators are used for</h2>

<h3>Entropy source for a TRNG</h3>

<p>Saarinen describes free-running ring oscillators as widely used physical noise sources in TRNGs: a typical design samples an unsynchronised ring with a D flip-flop clocked by an independent reference such as a crystal, and jitter accumulated between samples makes each bit unpredictable. The paper notes modern versions in chips from AMD and Arm. ST's RM0090 states the STM32F4 RNG's analog circuit is "made of several ring oscillators whose outputs are XORed". The sampling clock must really be independent: the RP2040 datasheet warns that its <code>RANDOMBIT</code> register is not random if the cores are clocked from the ring oscillator, because the read timing is correlated with the oscillator's phase — and that it does not meet security requirements in any case.</p>

<p>A raw ring sampler is only the noise source. The health tests, conditioning and DRBG that make it safe to use for keys are covered on the <a href="/posts/true-random-number-generator/">true random number generator</a> page.</p>

<h3>Physical unclonable functions (RO-PUF)</h3>

<p>Suh and Devadas's <a href="https://www.csl.cornell.edu/~suh/papers/dac07.pdf">DAC 2007 paper</a> introduced the ring-oscillator PUF. Many identically laid-out rings oscillate at slightly different frequencies because of manufacturing variation; selecting a fixed sequence of pairs and comparing their frequencies with two counters gives one bit per comparison that differs from chip to chip. N rings have N! possible frequency orderings, so at most log<sub>2</sub>(N!) independent bits — 133 bits from 35 oscillators, 716 from 128, per the paper. Using each oscillator only once avoids correlation: 256 oscillators give 128 independent bits.</p>

<p>Because temperature and voltage can swap the order of two rings with close frequencies, the paper uses a 1-out-of-8 masking scheme: for each group of eight pairs, keep the pair furthest apart. Its experiment placed 1024 rings, each five inverters and one AND gate in LUTs, on 15 Xilinx Virtex-4 LX25 FPGAs. Two FPGAs differed in 46.15% of 128 output bits on average (ideal: 50%); the same FPGA, moved from 20 °C to 120 °C and from a 1.2 V to 1.08 V core supply, changed 0.6 bits on average (0.48%).</p>

<h3>Boot clocks and speed monitoring</h3>

<p>The RP2040 boots from its ring oscillator, which needs no external components and starts immediately; it runs at a nominal 6.5 MHz during boot and is guaranteed to be in the 1.8 MHz to 12 MHz range. Its frequency is controlled two ways: FREQ_RANGE changes how many stages are in the loop, and FREQA/FREQB set each stage's drive strength, where more drive reduces stage delay and raises the frequency. That is a digitally controlled ring oscillator. The datasheet also notes that the PVT variation "can be exploited to provide automatic frequency scaling". The underlying idea: the ring is built from the same silicon as the rest of the logic and sees the same supply and temperature, so its frequency is a running indication of how fast that logic currently is. For a frequency you can trust, the same datasheet points to the crystal oscillator and PLLs; the <a href="/posts/crystal-oscillator/">crystal oscillator</a> page covers why a quartz resonator is so much more stable.</p>

<h2>Building a ring oscillator in an FPGA</h2>

<p>An FPGA flow is built for synchronous logic, and a ring oscillator is deliberately a combinational loop. AMD's UltraFast methodology guide (<a href="https://docs.amd.com/r/en-US/ug949-vivado-design-methodology/Loops-and-Latch-Loops">UG949</a>) says plainly that a good design has no combinational loops, and that because the timing engine breaks loops, the broken paths are neither reported in timing analysis nor evaluated during implementation. Vivado reports it as <a href="https://docs.amd.com/r/2023.1-English/ug906-vivado-design-analysis/TIMING-23-Combinational-Loop-Found">TIMING-23</a>: a timing loop has been detected on a combinational path and a timing arc has been disabled to break it. For a ring oscillator, those warnings are expected. The rules are to keep the loop small and isolated, and never to treat its output as a constrained clock for timed logic.</p>

<pre><code class="language-verilog">// 5 inversions: one NAND (the enable) plus four inverters.
module ro5 (
    input  wire en,
    output wire ro_out
);
    (* DONT_TOUCH = "TRUE" *) wire [4:0] s;

    assign s[0] = ~(en &amp; s[4]);   // en = 0 holds s[0] high: ring stopped
    assign s[1] = ~s[0];
    assign s[2] = ~s[1];
    assign s[3] = ~s[2];
    assign s[4] = ~s[3];
    assign ro_out = s[4];
endmodule</code></pre>

<p>The NAND gives an enable, as the AND gate does in Suh and Devadas's rings; with <code>en</code> high it is simply the first inverter. The attribute is what keeps the ring intact. <a href="https://docs.amd.com/r/en-US/ug912-vivado-properties/DONT_TOUCH">AMD's UG912</a> says DONT_TOUCH directs the tool not to optimise a user hierarchy, instantiated component or signal; it can be placed on any signal, hierarchical module or primitive instance, is forward-annotated to place and route, and should be set in RTL rather than only in XDC because signals may be optimised before the XDC is read. On a hierarchical net it preserves only the segment it is attached to. Quartus uses the <a href="https://resources.altera.com/quartushelp/17.0/hdl/vlog/vlog_file_dir_keep.htm"><code>keep</code> attribute</a>, written as <code>wire s1 /* synthesis keep */;</code>, which tells Analysis &amp; Synthesis not to minimise that combinational node; it cannot be used on nodes with no fan-out, which no ring node is.</p>

<p>To measure the frequency, count ring edges for a fixed window timed by a crystal-derived clock, the way the RO-PUF compares rings with counters. The ring clocks that counter, so its value changes asynchronously to the system clock; drive <code>en</code> low to stop the ring before reading the count, so the value is static when the system domain samples it.</p>

<h2>Failure cases</h2>

<h3>An even number of stages</h3>

<p>Build the loop with four inverters, or put an inverting NAND enable in front of a five-inverter chain (six inversions), and nothing oscillates: the loop settles to a stable pattern and the output sits high or low. On a bench it looks like a dead circuit; logically it is a storage loop, not an oscillator. The fix is to count inversions, including any gate used as an enable — an AND is non-inverting, a NAND inverts.</p>

<h3>The synthesis tool optimises the ring away</h3>

<p>Logic minimisation knows ~~x = x. Written as a chain of plain <code>assign</code> statements with no attributes, a five-inverter ring is a candidate for collapsing pairs of inverters, leaving a loop with fewer stages, a different frequency and possibly a single LUT feeding itself. The frequency you derived no longer applies, and in a PUF or TRNG the stages you sized for delay and jitter are gone. That is what DONT_TOUCH and <code>keep</code> exist to stop. After implementation, open the netlist or device view and check that each ring node is a separate cell.</p>

<h3>Sampling with a related clock</h3>

<p>A TRNG that samples its ring from a clock derived from the same ring, or at a harmonic of the bus clock, reads a pattern, not noise. The RP2040 datasheet says its <code>RANDOMBIT</code> randomness is compromised if the ring is stopped or run at a harmonic of the bus frequency. Use an independent sampling clock, and run the health tests that would catch the failure.</p>

<h2>Ring oscillators in ASICs and FPGAs</h2>

<p>In an ASIC, ring oscillators are built from standard cells, so they are portable across processes — Saarinen notes that this is what makes the noise-source design popular. In an FPGA the stage is a LUT plus routing, so the delay depends on placement; Suh and Devadas point out that a ring can be duplicated as a hard macro so that every instance is laid out identically. The trade-offs between the two implementation routes are covered in <a href="/posts/asic-vs-fpga/">ASIC vs FPGA</a>.</p>
`;
