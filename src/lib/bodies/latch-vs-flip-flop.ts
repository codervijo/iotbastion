// v3.C — fundamentals: latches vs flip-flops.
// Primary keyword: "latches vs flip flop". Secondaries: "latch vs flip flop",
// "d latch vs d flip flop", "metastability".
// Sources fetched 2027-01-01: TI SN74HC74 data sheet (SCLS094F); TI SN74HC373 data sheet
// (SCLS140G); TI SCZA004A "Metastability Performance of Clocked FIFOs"; Raspberry Pi
// RP2040 datasheet (SYSCFG PROC_IN_SYNC_BYPASS, PIO 3.5.6.3 Input Synchronisers);
// AMD UG974 XPM_CDC_SINGLE (2026.2); AMD UG901 "Latches" (2026.2); ChipWhisperer docs
// "Improving Glitch Precision" and ChipWhisperer-Husky.
// SR-latch table derived from the NOR-gate equations; timing sums and MTBF figures
// derived from the datasheet/app-note values (MTBF code compiled and run locally).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "latch-vs-flip-flop",
  title: "Latches vs Flip-Flops: Timing, Metastability, Synchronizers",
  excerpt:
    "Latch vs flip-flop: level vs edge triggering, truth tables, setup/hold/clock-to-Q from 74HC datasheets, metastability MTBF and the 2-flop synchronizer.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is a D flip-flop just two D latches?",
      a: "Logically, yes. A master-slave D flip-flop is two D latches in series with opposite enables. The master is transparent while the clock is low and the slave while it is high, so data can only pass from D to Q at the rising edge. Real flip-flops are transistor-level designs tuned for speed, but they behave as that pair.",
    },
    {
      q: "Why do synthesis tools warn about inferred latches?",
      a: "Because they are usually a mistake. AMD's Vivado synthesis guide says inferred latches 'are often the result of HDL coding mistakes, such as incomplete if or case statements', and Vivado issues a warning so you can confirm the latch was intended. Assigning every output in every branch, or giving a default assignment, removes the latch.",
    },
    {
      q: "Does a 2-flop synchronizer debounce a button?",
      a: "No. A synchronizer makes an asynchronous signal safe to sample: each sample resolves to a clean 0 or 1. A bouncing switch still produces a burst of clean 0s and 1s. Debouncing is a separate filter, in hardware or in firmware, applied after synchronization.",
    },
    {
      q: "Can metastability happen inside a microcontroller's GPIO?",
      a: "It can happen wherever an asynchronous input is sampled by a clock, which is why MCUs put synchronizers on GPIO inputs. The RP2040 datasheet says so explicitly and lets you bypass them per pin, warning that the synchronizers should stay engaged 'to avoid injecting metastabilities into processors'.",
    },
    {
      q: "What is the hold time of a 74HC74, and why is it 0 ns?",
      a: "TI specifies the SN74HC74's hold time, data after CLK rising, as 0 ns at 2 V, 4.5 V and 6 V. Zero hold means data may change right at the clock edge and still be captured correctly, which makes shift registers built from the same part easy to time. Setup time is not zero: 20 ns at 4.5 V and 25 °C.",
    },
    {
      q: "Is clock glitching the same as metastability?",
      a: "Not quite. A clock glitch inserts an abnormally short clock cycle, so flip-flops capture their inputs before the logic feeding them has settled. That violates setup time and can capture wrong but stable values, or go metastable. Attackers aim the glitch at the one cycle where a security check is computed.",
    },
  ],
};

export const body = `
<p><strong>A latch is level-sensitive: while its enable is active it is transparent and its output follows its input, and when the enable goes inactive it holds the last value. A flip-flop is edge-triggered: it samples its input only at a clock edge and holds that value for the rest of the cycle, however much the input changes.</strong> Both store one bit, and a D flip-flop is usually two D latches back to back with opposite enables. Synchronous logic is built from flip-flops because a single sampling instant per cycle makes timing analyzable. Both kinds can go metastable when an asynchronous input changes inside their setup-and-hold window.</p>

<p>This page works through the SR latch, the gated D latch and the D flip-flop with a truth table for each, then reads the real timing parameters off TI's 74HC74 flip-flop and 74HC373 latch datasheets. It covers transparency hazards, metastability and its MTBF arithmetic, the 2-flop synchronizer, where microcontrollers and FPGAs already use one for you, and why clock glitching attacks are really setup-time violations on demand.</p>

<h2>Level-sensitive vs edge-triggered</h2>

<table>
  <thead>
    <tr><th></th><th>Latch</th><th>Flip-flop</th></tr>
  </thead>
  <tbody>
    <tr><td>Control input</td><td>Enable / gate (level)</td><td>Clock (edge)</td></tr>
    <tr><td>Output changes</td><td>Any time the enable is active and D changes</td><td>Only just after the active clock edge</td></tr>
    <tr><td>Captured value</td><td>D at the moment the enable goes inactive</td><td>D at the moment of the clock edge</td></tr>
    <tr><td>Timing window</td><td>Setup/hold around the closing enable edge</td><td>Setup/hold around the clock edge</td></tr>
    <tr><td>Typical part</td><td>SN74HC373 octal transparent D latch</td><td>SN74HC74 dual D flip-flop</td></tr>
    <tr><td>Typical use</td><td>Address latches, holding a value from a shared bus</td><td>Registers, counters, state machines, synchronizers</td></tr>
  </tbody>
</table>

<p>TI's <a href="https://www.ti.com/lit/ds/symlink/sn74hc373.pdf">SN74HC373 datasheet</a> states the latch behaviour in one sentence: "While the latch-enable (LE) input is high, the Q outputs follow the data (D) inputs. When LE is taken low, the Q outputs are latched at the levels that were set up at the D inputs." The <a href="https://www.ti.com/lit/ds/symlink/sn74hc74.pdf">SN74HC74</a>, by contrast, is described as "D-type positive-edge-triggered flip-flops": D matters only at the rising edge of CLK.</p>

<h2>The SR latch</h2>

<p>The simplest storage element is two NOR gates, each gate's output fed back into one input of the other. Call the free inputs S (set) and R (reset). The truth table below follows directly from the NOR function, Q = NOT(R OR Q̄) and Q̄ = NOT(S OR Q):</p>

<table>
  <thead>
    <tr><th>S</th><th>R</th><th>Q (next)</th><th>Q̄ (next)</th><th>Meaning</th></tr>
  </thead>
  <tbody>
    <tr><td>0</td><td>0</td><td>Q</td><td>Q̄</td><td>Hold</td></tr>
    <tr><td>1</td><td>0</td><td>1</td><td>0</td><td>Set</td></tr>
    <tr><td>0</td><td>1</td><td>0</td><td>1</td><td>Reset</td></tr>
    <tr><td>1</td><td>1</td><td>0</td><td>0</td><td>Invalid: both outputs low, and the state after S and R fall together is not determined</td></tr>
  </tbody>
</table>

<p>A NAND version works the same way with active-low inputs. The S = R = 1 row is the first hint of metastability. If both inputs are released at the same instant, the two gates race, and the loop can hover between states before falling one way. The SR latch is still useful: it is the storage core inside every other element on this page.</p>

<h2>The gated D latch</h2>

<p>Gating the S and R inputs with an enable, and deriving both from one data input (S = D, R = NOT D), removes the invalid state and gives the D latch. The SN74HC373 adds a 3-state output enable, OE. This is its function table from the datasheet:</p>

<table>
  <thead>
    <tr><th>OE</th><th>LE</th><th>D</th><th>Q</th></tr>
  </thead>
  <tbody>
    <tr><td>L</td><td>H</td><td>L</td><td>L (transparent)</td></tr>
    <tr><td>L</td><td>H</td><td>H</td><td>H (transparent)</td></tr>
    <tr><td>L</td><td>L</td><td>X</td><td>Q0 (hold)</td></tr>
    <tr><td>H</td><td>X</td><td>X</td><td>Z (outputs high impedance)</td></tr>
  </tbody>
</table>

<p>Two datasheet details matter to anyone driving this part from firmware. Q0 "at startup... is unknown", and "if the latch enable (LE) input is held low during startup, the output state of all channels is unknown until the latch enable (LE) input is driven high with valid input signals at all data (D) inputs". An MCU using a '373 as an output expander has to put valid data on D and pulse LE early in boot. Otherwise whatever the latch powered up with stays on its outputs. Separately, OE "does not have any impact on the stored state in the latches", so tri-stating the outputs does not clear them.</p>

<h2>The D flip-flop (master-slave)</h2>

<p>Put two D latches in series: a master that is transparent while the clock is low, and a slave that is transparent while the clock is high. While the clock is low, the master follows D and the slave holds. At the rising edge the master closes on the value D had at that instant, and the slave opens and passes it to Q. While the clock is high, the master holds, so changes on D cannot reach Q. The combination samples D once per rising edge. That is the edge-triggered behaviour.</p>

<p>The SN74HC74 adds asynchronous preset and clear. Its function table from the datasheet:</p>

<table>
  <thead>
    <tr><th>PRE</th><th>CLR</th><th>CLK</th><th>D</th><th>Q</th><th>Q̄</th></tr>
  </thead>
  <tbody>
    <tr><td>L</td><td>H</td><td>X</td><td>X</td><td>H</td><td>L</td></tr>
    <tr><td>H</td><td>L</td><td>X</td><td>X</td><td>L</td><td>H</td></tr>
    <tr><td>L</td><td>L</td><td>X</td><td>X</td><td>H*</td><td>H*</td></tr>
    <tr><td>H</td><td>H</td><td>↑</td><td>H</td><td>H</td><td>L</td></tr>
    <tr><td>H</td><td>H</td><td>↑</td><td>L</td><td>L</td><td>H</td></tr>
    <tr><td>H</td><td>H</td><td>L</td><td>X</td><td>Q0</td><td>Q̄0</td></tr>
  </tbody>
</table>

<p>*TI's footnote: "This configuration is nonstable; that is, it does not persist when PRE or CLR returns to its inactive (high) level." This is the SR latch's invalid row again, inside a flip-flop. PRE and CLR are asynchronous inputs with their own timing. The datasheet gives a setup time for "PRE or CLR inactive" before CLK↑ of 5 ns at 4.5 V and 25 °C. Releasing a reset asynchronously, too close to a clock edge, is the same hazard as changing D too close to one.</p>

<h2>Setup, hold and clock-to-Q: reading the datasheets</h2>

<p>Every storage element has a window around its capture edge during which the input must not change:</p>

<ul>
  <li><strong>Setup time (tsu):</strong> how long before the capture edge the input must be stable.</li>
  <li><strong>Hold time (th):</strong> how long after the capture edge it must stay stable.</li>
  <li><strong>Clock-to-Q (tpd from CLK or LE):</strong> how long after the edge the output is valid.</li>
  <li><strong>Pulse duration (tw):</strong> the narrowest clock or enable pulse the part is guaranteed to respond to correctly.</li>
</ul>

<p>At VCC = 4.5 V, from the two TI datasheets (the first figure is at 25 °C, the second over −40 °C to 85 °C for the SN74 grade):</p>

<table>
  <thead>
    <tr><th>Parameter</th><th>SN74HC74 flip-flop</th><th>SN74HC373 latch</th></tr>
  </thead>
  <tbody>
    <tr><td>Setup time, min</td><td>20 / 25 ns (data before CLK↑)</td><td>10 / 15 ns (data before LE↓)</td></tr>
    <tr><td>Hold time, min</td><td>0 / 0 ns (data after CLK↑)</td><td>10 / 13 ns (data after LE↓)</td></tr>
    <tr><td>Pulse duration, min</td><td>16 / 20 ns (CLK high or low)</td><td>16 / 24 ns (LE high)</td></tr>
    <tr><td>Edge to Q, max</td><td>35 / 44 ns (CLK → Q, typ 20 ns)</td><td>35 / 53 ns (LE → Q)</td></tr>
    <tr><td>Data to Q, max</td><td>n/a: D never passes straight through</td><td>30 / 45 ns (D → Q while transparent)</td></tr>
    <tr><td>Max clock frequency</td><td>31 / 25 MHz</td><td>n/a</td></tr>
  </tbody>
</table>

<p>The last two rows show the difference in one line. The latch has a D-to-Q propagation delay, because while LE is high it is a wire with a buffer in it. The flip-flop has no such path.</p>

<h3>Worked example: the fastest HC74-to-HC74 path</h3>

<p>Connect one SN74HC74's Q straight to another's D, both clocked from the same edge, at 4.5 V over the full temperature range. The data leaves the first flip-flop at most 44 ns after the edge and must arrive 25 ns before the next edge. Derived:</p>

<pre><code>T_min = tpd(CLK→Q, max) + tsu(min) = 44 ns + 25 ns = 69 ns
f_max = 1 / 69 ns ≈ 14.5 MHz   (for this path, with no logic and no clock skew)</code></pre>

<p>That is well below the datasheet's 25 MHz maximum clock frequency, which describes a single flip-flop toggling, not a register-to-register path. Any logic between the two flip-flops adds its delay to the 69 ns. The hold check is the other direction. The second flip-flop needs data stable 0 ns after the edge, and any positive clock-to-Q delay in the first satisfies that, so a direct connection is safe as long as clock skew between the two is small. That zero hold time is what makes shift registers of identical flip-flops easy.</p>

<h3>Worked example: a transparency hazard</h3>

<p>Build a two-stage shift register out of two SN74HC373 latches with LE tied together, Q of the first into D of the second. While LE is high, both latches are transparent. The input passes through the first latch (up to 45 ns D→Q over temperature), straight through the second (another 45 ns), and out. A datum shifts through both stages in a single enable pulse. With a long enough LE pulse, the "shift register" is just a delay line.</p>

<p>The flip-flop version has no such hazard, because each stage's master is closed while its slave is open. This is the core reason synchronous design uses flip-flops. With latches, whether data races through depends on pulse widths and path delays. AMD's <a href="https://docs.amd.com/r/en-US/ug901-vivado-synthesis/Latches">Vivado synthesis guide (UG901)</a> treats unintended latches as a bug class: "Inferred Latches are often the result of HDL coding mistakes, such as incomplete if or case statements". Vivado issues a warning that "lets you verify that the inferred Latch functionality was intended."</p>

<h2>Metastability</h2>

<p>Setup and hold are not arbitrary rules. They bound the window in which the storage loop inside the latch or flip-flop may not be disturbed. TI's application report <a href="https://www.ti.com/lit/an/scza004a/scza004a.pdf">SCZA004A, "Metastability Performance of Clocked FIFOs"</a>, describes what happens when the input changes inside it: "the output may go to an intermediate level between its two valid states and remain there for an indefinite amount of time before resolving itself or it may simply be delayed before making a normal transition." In a synchronous system the data has a fixed relationship to the clock, so a design that meets timing never enters that window. An asynchronous input, such as a button, a UART line or a signal from another clock domain, eventually will.</p>

<p>SCZA004A gives the failure-rate model. The probability that a metastable state lasts longer than a resolve time t<sub>r</sub> decays as e<sup>−t<sub>r</sub>/τ</sup>, so for a single flip-flop sampling an asynchronous signal:</p>

<pre><code>MTBF1 = e^(tr/τ) / (t0 · fc · fd)                      (SCZA004A eq. 2)
MTBF2 = e^(tr1/τ) / (t0 · fc · fd) · e^(tr2/τ)         (eq. 4, two stages)

tr  = resolve time allowed beyond the normal propagation delay
τ   = metastability time constant of the flip-flop
t0  = aperture constant (width of the window that triggers an event)
fc  = clock frequency;  fd = asynchronous data edge frequency</code></pre>

<p>τ and t0 are process constants and have to be measured. TI measured them for an SN74ABT7819 FIFO's internal flip-flops: τ = 0.33 ns and t0 = 16.9 ps at 4.5 V and 25 °C, which the report cautions is "not intended to represent a fully characterized parameter". With those constants the arithmetic is short enough to check in C. This program was compiled with <code>gcc -Wall -Wextra -std=c11</code> and run:</p>

<pre><code>#include &lt;math.h&gt;
#include &lt;stdio.h&gt;

/* MTBF of a one-stage synchronizer, TI SCZA004A equation 2:
 * MTBF1 = e^(tr/tau) / (t0 * fc * fd)                                */
static double mtbf1(double tr, double tau, double t0, double fc, double fd)
{
    return exp(tr / tau) / (t0 * fc * fd);
}

/* Two-stage synchronizer, SCZA004A equation 4:
 * MTBF2 = e^(tr1/tau) / (t0 * fc * fd) * e^(tr2/tau)                 */
static double mtbf2(double tr1, double tr2, double tau, double t0,
                    double fc, double fd)
{
    return mtbf1(tr1, tau, t0, fc, fd) * exp(tr2 / tau);
}

int main(void)
{
    /* SN74ABT7819 constants at VCC = 4.5 V, 25 C (SCZA004A Table 2) */
    const double tau = 0.33e-9;
    const double t0  = 16.9e-12;

    printf("1 stage, 33 MHz / 8 MHz, tr = 16 ns: %.3g s\\n",
           mtbf1(16e-9, tau, t0, 33e6, 8e6));
    printf("1 stage, 50 MHz / 12 MHz, tr = 6 ns: %.3g s\\n",
           mtbf1(6e-9, tau, t0, 50e6, 12e6));
    printf("2 stage, 50 MHz / 12 MHz, tr1 = 18.7 ns, tr2 = 6 ns: %.3g s\\n",
           mtbf2(18.7e-9, 6e-9, tau, t0, 50e6, 12e6));
    return 0;
}</code></pre>

<p>It prints 2.55e+17 s, 7.77e+03 s and 3.16e+28 s, matching the report's worked figures. TI calls the first "a little bit more than 8 billion years" and the last 1.00 × 10<sup>21</sup> years. The middle line is the lesson. Raising the clock from 33 MHz to 50 MHz cuts the resolve time from 16 ns to 6 ns, and the single-stage MTBF collapses to about 7,770 seconds, TI's "about 2 hours". That is "unacceptable", in the report's word. Adding a second flip-flop gives the first stage almost a full clock period to resolve, and the MTBF rises by more than 24 orders of magnitude. The exponent is why synchronizers work: each extra nanosecond of resolve time multiplies MTBF by e<sup>1/0.33</sup>, about 20 for this process.</p>

<h2>The 2-flop synchronizer</h2>

<p>The circuit is two D flip-flops in series, both on the destination clock. The asynchronous signal goes only into the first. Nothing else reads the first flip-flop's output. The rest of the design reads only the second. The first may occasionally go metastable. It then has one full clock period, minus the second stage's setup time, to resolve before the second samples it. SCZA004A describes TI's FIFOs doing exactly this for their status flags, with two stages for the input-ready flag and three for output-ready. The cost is latency. The synchronized signal appears two destination-clock cycles late, and it can be one cycle earlier or later depending on where the asynchronous edge fell.</p>

<p>Rules that follow from the model:</p>

<ul>
  <li><strong>Synchronize once, then fan out.</strong> If an asynchronous signal feeds two flip-flops directly, one can capture the new value and the other the old on the same edge.</li>
  <li><strong>No logic between the two stages.</strong> Any delay there comes out of t<sub>r1</sub>, and the exponent punishes it.</li>
  <li><strong>One bit at a time.</strong> A multi-bit bus synchronized bit by bit can land with some bits from one cycle and some from the next. Use Gray code, a handshake or an asynchronous FIFO.</li>
  <li><strong>Faster clocks need more stages.</strong> The 33 MHz vs 50 MHz comparison above is the whole argument.</li>
</ul>

<h2>Where this shows up for firmware engineers</h2>

<h3>MCU GPIO inputs are already synchronized</h3>

<p>When firmware reads a GPIO input register, it is reading the output of a synchronizer, not the pin. The <a href="https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf">RP2040 datasheet</a> documents this openly. Its SYSCFG register PROC_IN_SYNC_BYPASS has one bit per GPIO: "if 1, bypass the input synchronizer between that GPIO and the GPIO input register in the SIO. The input synchronizers should generally be unbypassed, to avoid injecting metastabilities into processors." The PIO blocks have their own. The datasheet says "each GPIO input is equipped with a standard 2-flipflop synchroniser. This adds two cycles of latency to input sampling", and calls it "absolutely necessary for asynchronous interfaces such as UART RX." The INPUT_SYNC_BYPASS register defaults to 0 (synchronized). The datasheet's own SPI example bypasses it on MISO because SPI is synchronous, and it warns: "Do not disable the synchronizers unless data applied to the pins meets setup and hold times relative to CLK_SYS."</p>

<p>Two consequences. First, reading a pin in a tight loop sees an edge a couple of system clocks after it happened. That is harmless for buttons but visible when bit-banging a fast protocol. Second, bypassing a synchronizer to save two cycles is a trade of latency against correctness, and only safe when the external signal is timed to the chip's clock.</p>

<h3>Buttons and edge interrupts</h3>

<p>A synchronizer guarantees each sample is a clean 0 or 1. It does not guarantee the samples make sense. A bouncing switch contact produces a burst of clean transitions, and an edge-triggered interrupt fires on each one. Debouncing, whether an RC filter or a timer-based sample in firmware, is a separate layer. Keeping that work out of the interrupt handler is covered in <a href="/posts/interrupt-service-routine/">interrupt service routines</a>.</p>

<h3>Clock-domain crossings in FPGAs</h3>

<p>In an FPGA every crossing between unrelated clocks needs the same treatment, and the vendors ship it as a primitive. AMD's <a href="https://docs.amd.com/r/en-US/ug974-vivado-ultrascale-libraries/XPM_CDC_SINGLE">XPM_CDC_SINGLE</a> macro "synchronizes a one-bit signal from the source clock domain to the destination clock domain". Its DEST_SYNC_FF parameter sets "the number of register stages that synchronize the signal in the destination clock domain", from 2 to 10 with a default of 4. For how FPGA fabric differs from fixed silicon, see <a href="/posts/asic-vs-fpga/">ASIC vs FPGA</a>.</p>

<h2>Failure case: an asynchronous input and an enable glitch</h2>

<p>A design takes an external "start" signal, asynchronous to the system clock, and feeds it into a small state machine. The designer makes two shortcuts. The signal goes directly to the D inputs of two state flip-flops (one decides "go", the other "arm the timer"). And a latch holds a configuration byte, its LE driven by a decode of two other state bits.</p>

<ol>
  <li><strong>The split decision.</strong> On most edges, "start" is stable and both flip-flops agree. Occasionally it changes within the setup/hold window (20 ns + 0 ns for an HC74 at 4.5 V and 25 °C). One flip-flop captures 1, the other 0, or one goes metastable and resolves late. The machine enters a state combination that its state diagram never reaches. It looks like a random lockup that is impossible to reproduce on the bench, because it depends on where the asynchronous edge lands. Per the MTBF model, it gets worse as the clock speeds up.</li>
  <li><strong>The enable glitch.</strong> The two state bits feeding the LE decode do not change at exactly the same instant. During a transition the decode briefly produces a short high pulse. A latch, unlike a flip-flop, responds to any level. If the pulse is narrower than the latch's minimum pulse duration (16 ns for an HC373 LE at 4.5 V and 25 °C), what the latch holds afterwards is not specified by the datasheet. If it is wider, the latch simply loads whatever was on its D inputs at the time. Either way the configuration byte changes when nobody asked it to.</li>
</ol>

<p>The fix is the pattern from this page. Synchronize "start" through two flip-flops once, and let both state bits read the synchronized copy. Replace the latch with a flip-flop register, clocked by the system clock, with its load enable as a synchronous data-path multiplexer instead of a gate on the clock or latch enable. Then a static timing tool can check every path.</p>

<h2>Security angle: clock glitching is a setup-time violation on purpose</h2>

<p>The worked example above computed the minimum clock period from clock-to-Q plus setup. A clock glitch attack deliberately violates that budget. It inserts one abnormally short cycle, so the next edge arrives before the logic between flip-flops has settled. The flip-flops capture partly computed values, and the processor may skip or corrupt an instruction. ChipWhisperer's documentation on <a href="https://chipwhisperer.readthedocs.io/en/latest/cw_tips_tricks/advanced_usage/improving_glitch_precision.html">improving glitch precision</a> describes running the glitch generator faster than the target so that "one period of the glitch module's output will be a fraction of the target's clock period", letting the glitch edges be "tuned by fractions of a target period". The <a href="https://chipwhisperer.readthedocs.io/en/latest/Capture/ChipWhisperer-Husky.html">ChipWhisperer-Husky</a> lists Clock-XOR and Clock-OR among its glitch outputs: ways of combining a pulse with the target's clock.</p>

<p>Aimed at the cycle where firmware compares a password or checks a signature, that corrupted capture becomes a bypass. The attack surface, the published cases and the firmware countermeasures are in <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching and side-channel attacks</a>. The hardware-design takeaway is specific: a part that runs from an external clock pin exposes its setup-time budget to whoever controls that pin.</p>

<h2>Choosing between them</h2>

<ul>
  <li><strong>Registers, counters, state machines, anything in synchronous logic:</strong> flip-flops. One sampling instant, analyzable timing, no race-through.</li>
  <li><strong>Holding a value from a multiplexed bus</strong>, such as a demultiplexed address on a parallel bus: a transparent latch like the '373 is the traditional part, and its transparency is the point.</li>
  <li><strong>Any signal crossing into a clock domain:</strong> a 2-flop (or longer) synchronizer, one bit at a time. Check whether your MCU already provides it, as the RP2040 does, before adding another in firmware logic.</li>
  <li><strong>An inferred latch in HDL you did not ask for:</strong> a bug until proven otherwise.</li>
</ul>
`;
