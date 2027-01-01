// v3.C — op amp integrator. Primary keyword: "op amp integrator".
// Secondaries: "integrator circuit", "op amp integrator output", "lossy integrator",
// "integrator drift", "integrator frequency response".
// Sources fetched 2027-01-01: TI SBOA275B "Analog Engineer's Circuit: Integrator Circuit";
// Microchip MCP6001/1R/1U/2/4 datasheet DS20001733L; Vishay "Capacitor Dielectric
// Comparison" doc 40301 (rev. 29-Oct-2026).
// C example compiled locally: gcc -Wall -Wextra -std=c11 (no warnings).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "op-amp-integrator",
  title: "Op Amp Integrator: Equation, Drift and Practical Fixes",
  excerpt:
    "The op amp integrator derived, its −20 dB/decade response, why it drifts to a rail from offset, the lossy fix, capacitor choice, and PI loops in C.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Why does my op amp integrator output go to the rail and stay there?",
      a: "With only a capacitor in the feedback path there is no DC feedback, so the circuit integrates its own input offset voltage and bias current forever. An MCP6002 with its ±4.5 mV maximum offset and a 100 kΩ / 1.59 nF integrator ramps at up to about 28 V/s, reaching a rail from mid-supply in tens of milliseconds. Add a resistor across the capacitor, a reset switch, or an outer feedback loop that defines the DC operating point.",
    },
    {
      q: "What does the resistor across the integrator capacitor do?",
      a: "It gives the circuit a finite DC gain of −R2/R1 and turns it into a lossy integrator: a first-order low-pass with a corner at 1/(2πR2C). Above roughly a decade past that corner it integrates; below it, it behaves as an inverting amplifier of gain R2/R1. The DC output error becomes VOS × (1 + R2/R1) instead of a ramp, so R2 trades low-frequency integration range against offset at the output.",
    },
    {
      q: "What is the unity-gain frequency of an integrator?",
      a: "f = 1/(2πRC). Gain magnitude is 1/(2πfRC), falling at 20 dB per decade, so it equals 1 (0 dB) at that frequency. TI's SBOA275 design uses R = 100 kΩ and C = 1.59 nF for 1 kHz.",
    },
    {
      q: "Can I use an X7R capacitor in an integrator?",
      a: "For anything where the integration constant matters, no. The integrator gain is 1/(RC), so every change in C is a gain error. Vishay's dielectric comparison lists X7R at ±15 % over temperature, −20 % to −50 % at rated DC voltage, 1 % to 3 % aging per decade-hour and 2.5 % dielectric absorption, against ±30 ppm, negligible, negligible and 0.6 % for C0G. Polypropylene film lists 0.05 % dielectric absorption.",
    },
    {
      q: "Is it better to integrate in firmware than with an op amp?",
      a: "For control loops, usually yes: a software integrator has no offset drift, its gain is a number, it can be reset or clamped exactly, and anti-windup is a few lines of code. Analog integrators still earn their place for charge measurement, triangle-wave generation and signals faster than the ADC can sample.",
    },
  ],
};

export const body = `
<p><strong>An op amp integrator is an inverting amplifier with a capacitor in place of the feedback resistor; its output is the time integral of the input voltage, scaled by −1/RC: V<sub>out</sub> = −(1/RC)∫V<sub>in</sub>dt.</strong> In the frequency domain its gain is 1/(2πfRC), falling at 20 dB per decade and crossing 0 dB at f = 1/(2πRC). The ideal circuit has no DC feedback, so in practice it integrates its own input offset and bias current and drifts to a supply rail; real designs add a resistor across the capacitor, a reset switch, or an outer loop that fixes the DC operating point.</p>

<p>This page derives the equation, shows where the ideal circuit breaks with numbers from a real datasheet, covers the fixes and the capacitor choice, and then looks at the three places embedded designers meet integrators: triangle-wave generation, PI control loops (which are now mostly integrated in firmware) and charge measurement. It is one of the <a href="/posts/op-amp-circuits/">op amp circuit building blocks</a>; the resistor-feedback version it grows out of is covered under <a href="/posts/op-amp-gain-formula/">the op amp gain formula</a>.</p>

<p>Every op amp parameter quoted below comes from Microchip's <a href="https://ww1.microchip.com/downloads/en/DeviceDoc/MCP6001-1R-1U-2-4-1-MHz-Low-Power-Op-Amp-DS20001733L.pdf">MCP6001/2/4 datasheet (DS20001733L)</a>: a 1.8 V to 6.0 V rail-to-rail CMOS part with 1 MHz typical gain-bandwidth product, 0.6 V/µs slew rate, ±4.5 mV maximum input offset voltage and ±1 pA typical input bias current at 25 °C. It is a common pick on 3.3 V boards, and its offset is large enough to make the drift problem obvious.</p>

<h2>Deriving V<sub>out</sub> = −(1/RC)∫V<sub>in</sub>dt</h2>

<p>Start from the standard inverting configuration: input resistor R from V<sub>in</sub> to the inverting input, non-inverting input at ground (or at a reference on a single supply), and a capacitor C from the output back to the inverting input.</p>

<ol>
  <li><strong>Virtual ground.</strong> With negative feedback and high open-loop gain, the op amp holds its inverting input at the non-inverting input's voltage, 0 V here.</li>
  <li><strong>Input current.</strong> The full input voltage appears across R, so i = V<sub>in</sub>/R.</li>
  <li><strong>No current into the pin.</strong> A CMOS input draws picoamps, so all of i flows on into the capacitor.</li>
  <li><strong>Capacitor law.</strong> i = C·dV<sub>C</sub>/dt, where V<sub>C</sub> is the voltage across C. Its left plate is at 0 V and its right plate is the output, so V<sub>C</sub> = −V<sub>out</sub>.</li>
  <li><strong>Combine.</strong> V<sub>in</sub>/R = −C·dV<sub>out</sub>/dt, so dV<sub>out</sub>/dt = −V<sub>in</sub>/(RC), and integrating both sides gives V<sub>out</sub>(t) = −(1/RC)∫<sub>0</sub><sup>t</sup>V<sub>in</sub>dt + V<sub>out</sub>(0).</li>
</ol>

<p>The last term is the part textbooks drop and hardware does not: the output starts from wherever the capacitor's charge left it. An integrator has memory, and nothing in the ideal circuit ever clears it.</p>

<p>The same result as a slope is often more useful at the bench: <strong>a constant input V produces a ramp of −V/(RC) volts per second.</strong> With R = 100 kΩ and C = 10 nF (RC = 1 ms), a 1 V input ramps the output at 1,000 V/s, i.e. 1 V per millisecond, until something stops it.</p>

<h2>Frequency response: −20 dB per decade</h2>

<p>Replace the capacitor with its impedance 1/(jωC) in the inverting-gain result −Z<sub>f</sub>/Z<sub>in</sub>:</p>

<pre><code>H(jω) = −(1/(jωC)) / R = −1/(jωRC)

|H| = 1/(ωRC) = 1/(2πfRC)
phase = −180° (inversion) + (−90°) (integration) = +90° net: output leads input</code></pre>

<p>Each tenfold rise in frequency cuts the gain tenfold, which is −20 dB per decade. The gain is exactly 1 at the <strong>unity-gain frequency f<sub>0dB</sub> = 1/(2πRC)</strong>. TI's <a href="https://www.ti.com/lit/an/sboa275a/sboa275a.pdf">Analog Engineer's Circuit: Integrator Circuit (SBOA275B)</a> designs for f<sub>0dB</sub> = 1 kHz with R1 = 100 kΩ and C1 = 1/(2π × 100 kΩ × 1 kHz) = 1.59 nF, and its AC simulation shows 40 dB at 10 Hz and 0 dB at 1 kHz, matching the ideal slope. At 100 kHz the simulation shows −38.6 dB rather than the ideal −40 dB, because the real amplifier's bandwidth is starting to matter. Its transient results show the other face of the +90° phase: "A 1kHz sine wave input yields a 1kHz cosine output", and a square wave input yields a triangle.</p>

<h3>The two frequency limits</h3>

<ul>
  <li><strong>Upper limit: gain-bandwidth.</strong> SBOA275 recommends an amplifier with GBP at least 10 times the highest operating frequency and notes that integration "is usually reduced starting about one decade away from the amplifier bandwidth." For the MCP6002's 1 MHz GBWP that means integrating cleanly up to roughly 100 kHz (derived).</li>
  <li><strong>Lower limit: DC.</strong> As f falls, the ideal gain 1/(2πfRC) heads to infinity. In a real op amp it stops at the open-loop gain, which the MCP6002 datasheet specifies at 88 dB minimum (about 25,000 V/V, derived) and 112 dB typical. Applied to the op amp's own offset, that DC gain is the drift problem.</li>
</ul>

<h2>Why an ideal integrator drifts to a rail</h2>

<p>SBOA275 states it directly: "The ideal integrator circuit saturates to the supply rails depending on the polarity of the input offset voltage." Two error sources feed the capacitor even with V<sub>in</sub> = 0:</p>

<ul>
  <li><strong>Input offset voltage V<sub>OS</sub>.</strong> The op amp holds its inverting input at V<sub>OS</sub> rather than exactly at the non-inverting pin. That V<sub>OS</sub> sits across R, so a current V<sub>OS</sub>/R flows into C exactly as if it were signal.</li>
  <li><strong>Input bias current I<sub>B</sub>.</strong> Whatever current the inverting pin draws or sources also comes from C.</li>
</ul>

<p>The drift rate is therefore <strong>dV<sub>out</sub>/dt = (V<sub>OS</sub>/R + I<sub>B</sub>)/C</strong>, in a direction set by their signs. With the MCP6002 figures and SBOA275's component values (derived):</p>

<table>
  <thead>
    <tr><th>Error source</th><th>Datasheet value</th><th>Current into C (R = 100 kΩ)</th><th>Drift with C = 1.59 nF</th></tr>
  </thead>
  <tbody>
    <tr><td>V<sub>OS</sub>, worst case</td><td>±4.5 mV max</td><td>45 nA</td><td>≈ 28.3 V/s</td></tr>
    <tr><td>I<sub>B</sub> at 25 °C</td><td>±1 pA typ</td><td>1 pA</td><td>≈ 0.6 mV/s</td></tr>
    <tr><td>I<sub>B</sub> at 125 °C</td><td>1,100 pA typ</td><td>1.1 nA</td><td>≈ 0.69 V/s</td></tr>
  </tbody>
</table>

<p>Offset dominates at room temperature by four orders of magnitude; bias current only matters hot, or with a CMOS part and a very large R. This is why SBOA275's design notes say to "select a CMOS op amp to minimize the errors from the input bias current" and separately to null or minimise the offset. Neither error source can be made zero, so neither can the drift.</p>

<h2>The practical fixes</h2>

<h3>1. Lossy integrator: a resistor across the capacitor</h3>

<p>Put R2 in parallel with C. At DC the capacitor is open and the circuit is an inverting amplifier of gain −R2/R1; at high frequency C dominates and it integrates. The transfer function becomes a first-order low-pass:</p>

<pre><code>H(jω) = −(R2/R1) / (1 + jωR2C)

corner f_L = 1/(2π·R2·C)
DC output error = V_OS × (1 + R2/R1)</code></pre>

<p>SBOA275 chooses R2 so that f<sub>L</sub> is a decade below the lowest frequency of interest (its design: R2 ≥ 100 MΩ for f<sub>min</sub> = 100 Hz), and advises using "as large of a value as practical" for R2. It also warns that an offset-cancelling reference is needed on the non-inverting input "or the large DC noise gain will cause the circuit to saturate." The arithmetic shows why (derived): R2/R1 = 100 MΩ / 100 kΩ = 1,000, so a 4.5 mV offset becomes 4.5 V at the output, which is past both rails of a 3.3 V supply. The TI design uses a TLV9002 with 0.4 mV typical offset; dropping in a part with a 4.5 mV maximum breaks it.</p>

<p>R2 is a trade: a bigger R2 extends integration to lower frequencies and multiplies the offset by more. Pick the largest R2 for which V<sub>OS(max)</sub> × (1 + R2/R1) still fits the output headroom, then check that f<sub>L</sub> sits a decade below your signal.</p>

<h3>2. Reset switch</h3>

<p>An analog switch (or a MOSFET) across C, driven from a GPIO, discharges the capacitor on command and sets V<sub>out</sub>(0) to the reference. This keeps a true integrator for a bounded window: reset, release, integrate for time T, read the ADC, reset again. The drift is still there, but it only accumulates for T, so the error is (V<sub>OS</sub>/R + I<sub>B</sub>)·T/C instead of a rail. The switch's own off-state leakage adds to I<sub>B</sub>, so read it from the switch datasheet and add it to the budget.</p>

<h3>3. An outer loop</h3>

<p>SBOA275 notes that the integrator is "most commonly used as part of a larger feedback/servo loop which provides the DC feedback path, thus removing the requirement for a feedback resistor." In a servo or PI loop, the offset is just another disturbance the loop corrects: if the output drifts, the plant moves, the error changes sign, and the integrator is driven back. This is the analog precursor of the firmware PI loop later on this page.</p>

<h2>Choosing the integrating capacitor</h2>

<p>The integrator's scale factor is 1/(RC), so capacitor stability is gain stability. Of the two, the capacitor is usually where an integrator loses accuracy. Vishay's <a href="https://www.vishay.com/docs/40301/capacitordielectriccomparison.pdf">Capacitor Dielectric Comparison</a> puts the relevant figures side by side:</p>

<table>
  <thead>
    <tr><th>Characteristic (Vishay doc 40301)</th><th>MLCC C0G / NP0</th><th>MLCC X7R</th><th>PP film</th></tr>
  </thead>
  <tbody>
    <tr><td>Capacitance change with temperature</td><td>0 ± 30 ppm</td><td>± 15 %</td><td>± 1.5 %</td></tr>
    <tr><td>DC voltage coefficient at rated voltage</td><td>Negligible</td><td>−20 % to −50 %</td><td>Negligible</td></tr>
    <tr><td>Aging rate (%/decade-hour)</td><td>Negligible</td><td>1 % to 3 %</td><td>Negligible</td></tr>
    <tr><td>Dielectric absorption</td><td>0.6 %</td><td>2.5 %</td><td>0.05 %</td></tr>
    <tr><td>Piezoelectric effect</td><td>No</td><td>Yes</td><td>No</td></tr>
    <tr><td>Capacitance range</td><td>0.1 pF to 0.1 µF</td><td>100 pF to 47 µF</td><td>100 pF to 100 µF</td></tr>
  </tbody>
</table>

<p>What each row does to an integrator:</p>

<ul>
  <li><strong>Voltage coefficient</strong> is the worst one for X7R. The voltage across an integrating capacitor <em>is</em> the output swing, so C changes as the output moves. The integrator is then non-linear: the ramp bends, and the bend depends on where in its range the output sits.</li>
  <li><strong>Temperature and aging</strong> move the scale factor directly. A 15 % change in C is a 15 % change in integration gain.</li>
  <li><strong>Dielectric absorption</strong> matters for reset-and-integrate use. After a reset switch discharges C, a fraction of the previous charge returns from the dielectric and shows up as a small step at the start of the next window. PP film's 0.05 % is the lowest in the table.</li>
  <li><strong>Piezoelectric effect</strong>: X7R converts board vibration into voltage at the summing node.</li>
</ul>

<p>The practical rule follows: <strong>C0G up to its 0.1 µF ceiling; polypropylene film above that or when dielectric absorption matters (charge measurement with a reset switch).</strong> Keep X7R for the supply pins; the reasons it is fine there are on the <a href="/posts/decoupling-capacitors/">decoupling capacitors</a> page.</p>

<h2>Where embedded designers use integrators</h2>

<h3>Triangle-wave generation</h3>

<p>A square wave into an integrator produces a triangle wave, because each half-cycle is a constant input and therefore a linear ramp. On a single 3.3 V supply, bias the non-inverting input at 1.65 V so a GPIO toggling between 0 V and 3.3 V looks like ±1.65 V to the integrator. That bias point also keeps the MCP6002 clear of its input-stage transition, which the datasheet places at V<sub>CM</sub> = V<sub>DD</sub> − 1.1 V (2.2 V on a 3.3 V supply) and advises avoiding "for the best distortion and gain linearity."</p>

<p>The open-loop version has a trap: any DC component of the square wave is integrated without limit. Practical triangle generators therefore close the loop with a comparator (often a Schmitt trigger) that flips the square wave when the triangle hits its thresholds. The comparator sets the peaks and the integrator only sets the slope, so the DC drift has nowhere to accumulate.</p>

<h3>PI control loops — analog and in firmware</h3>

<p>The I in PI is an integrator. It removes steady-state error because it keeps accumulating for as long as any error remains. It can be built around an op amp exactly as above, but in most embedded designs the loop runs in firmware: the ADC samples the error, the MCU integrates it as a number, and a PWM or DAC drives the actuator. The discrete equivalent of V<sub>out</sub> = −(1/RC)∫e dt is a running sum, I[n] = I[n−1] + K<sub>i</sub>·e[n]·Δt, where K<sub>i</sub> plays the role of 1/RC and Δt is the loop period.</p>

<p>A firmware integrator has none of the analog drift problems: no offset is added to the error before it is summed, the gain is a constant, and a reset is an assignment. It does inherit one analog problem, <strong>windup</strong>: if the actuator saturates (PWM at 100 %), the error persists, and the integrator keeps growing toward values the output can never reach. When the error finally reverses, the controller has to unwind all that surplus before it responds, which shows up as a large overshoot. The firmware fix is <em>conditional integration</em>: stop accumulating while the output is clamped and the error would push it further into the clamp.</p>

<pre><code class="language-c">typedef struct {
    float kp;      /* proportional gain                   */
    float ki;      /* integral gain, per second           */
    float dt;      /* loop period, seconds                */
    float out_min; /* actuator limits, e.g. PWM duty 0..1 */
    float out_max;
    float integ;   /* integrator state: the "capacitor"   */
} pi_ctrl;

float pi_step(pi_ctrl *c, float setpoint, float measured)
{
    float err = setpoint - measured;

    /* Candidate integrator value: forward-Euler, I += Ki * e * dt. */
    float integ_next = c-&gt;integ + c-&gt;ki * err * c-&gt;dt;
    float out = c-&gt;kp * err + integ_next;

    /* Anti-windup by conditional integration: if the output is
       saturated and the error would push it further into saturation,
       keep the old integrator value instead of accumulating. */
    if (out &gt; c-&gt;out_max) {
        out = c-&gt;out_max;
        if (err &lt; 0.0f) {
            c-&gt;integ = integ_next;   /* error pulls back out: allow */
        }
    } else if (out &lt; c-&gt;out_min) {
        out = c-&gt;out_min;
        if (err &gt; 0.0f) {
            c-&gt;integ = integ_next;
        }
    } else {
        c-&gt;integ = integ_next;
    }
    return out;
}</code></pre>

<p>This compiles cleanly with <code>gcc -Wall -Wextra -std=c11</code>. In a small host-side test with K<sub>p</sub> = 0.5, K<sub>i</sub> = 2.0 s<sup>−1</sup>, Δt = 1 ms, output limits 0 to 1 and the plant held at 0 against a setpoint of 1 for 2,000 steps, the integrator stopped at 0.498: just enough that K<sub>p</sub>·e + I reached the clamp. Without the condition it would have reached 2.0 × 1.0 × 2 s = 4.0 (derived), eight times what the actuator can use. Call <code>pi_step</code> from a fixed-rate timer interrupt so Δt is actually constant. A loop like this is a natural target for <a href="/posts/hardware-in-the-loop-testing/">hardware-in-the-loop testing</a>, where the saturated-actuator case can be forced on purpose.</p>

<h3>Charge measurement</h3>

<p>Because all the input current ends up on C, the output change measures charge directly: <strong>Q = C·ΔV<sub>out</sub></strong>, and the average current over a window T is C·ΔV<sub>out</sub>/T. This is how very small sensor currents, such as a photodiode's, are measured by integration. In this use the input resistor is often omitted and the sensor's current flows straight into the summing node, so V<sub>OS</sub>/R drops out and I<sub>B</sub> plus switch leakage sets the floor. With the MCP6002's 1 pA typical bias at 25 °C and C = 1 nF, a 1 s window accumulates 1 mV of error (derived), against 1 V for 1 nC of signal. At 125 °C the typical bias of 1,100 pA makes the same error 1.1 V: the measurement only works at room temperature. Read the result with a <a href="/posts/sar-adc-successive-approximation/">SAR ADC</a> just before the reset pulse, and use PP film for C because of dielectric absorption.</p>

<h2>Worked examples</h2>

<h3>Example 1: a 1 kHz unity-gain integrator, checked against the op amp</h3>

<p>Use SBOA275's R = 100 kΩ, C = 1.59 nF, giving f<sub>0dB</sub> = 1/(2π × 100 kΩ × 1.59 nF) ≈ 1.0 kHz (derived). With an MCP6002:</p>

<ul>
  <li><strong>Bandwidth:</strong> 1 MHz GBWP ÷ 10 gives about 100 kHz of clean integration, the same headroom rule SBOA275 uses.</li>
  <li><strong>Slew rate:</strong> a 1 kHz sine at 1 V peak produces a 1 V peak cosine (unity gain at f<sub>0dB</sub>), with a maximum slope of 2π × 1 kHz × 1 V ≈ 6.3 mV/µs, far below 0.6 V/µs (derived).</li>
  <li><strong>DC:</strong> nothing defines it. Go to Example 3.</li>
</ul>

<h3>Example 2: triangle wave from a GPIO</h3>

<p>R = 100 kΩ, C = 10 nF C0G (RC = 1 ms), non-inverting input at 1.65 V, a 1 kHz 50 % square wave from a 3.3 V GPIO. Each half-cycle the integrator sees ±1.65 V, so the slope is 1.65 V / 1 ms = 1,650 V/s, and over a 0.5 ms half-period the output moves 0.825 V peak-to-peak (derived). The slope is 0.00165 V/µs, well inside the slew rate.</p>

<p>The failure in the same circuit: a timer producing 51 % duty instead of 50 % adds an average of 1 % × 3.3 V = 33 mV above the reference, which the integrator ramps at 33 mV / 1 ms = 33 V/s (derived). The triangle walks to a rail within tens of milliseconds. Either add a comparator to close the loop, or add a lossy R2 and accept that its DC gain sets where the triangle centres.</p>

<h3>Example 3 (failure): the integrator that is at the rail at power-up</h3>

<p>Same 100 kΩ / 1.59 nF integrator on a single 3.3 V supply, reference 1.65 V, input idle at the reference, MCP6002 at its ±4.5 mV offset limit. At power-up, C starts at roughly 0 V, and the offset current of 4.5 mV / 100 kΩ = 45 nA ramps the output at 45 nA / 1.59 nF ≈ 28 V/s. It covers the 1.65 V to a rail in about 58 ms (derived), so by the time the firmware finishes booting and takes its first ADC reading, the integrator is pinned at 0 V or 3.3 V. Which rail depends on the sign of V<sub>OS</sub>, so two boards from the same reel can fail in opposite directions. Both rails look like "stuck" readings.</p>

<p>Adding SBOA275's R2 = 100 MΩ does not rescue it: DC gain 1,000 times 4.5 mV is 4.5 V, still past the rails. What does work, derived for this part:</p>

<ul>
  <li><strong>R2 = 2 MΩ</strong> (DC gain 20): output offset ≤ 4.5 mV × 21 ≈ 95 mV; corner f<sub>L</sub> = 1/(2π × 2 MΩ × 1.59 nF) ≈ 50 Hz, so accurate integration from about 500 Hz up.</li>
  <li><strong>Reset switch</strong> held closed by a GPIO until firmware is ready, then released at the start of each measurement window.</li>
  <li><strong>A lower-offset op amp</strong>, if the application needs integration below a few hundred hertz without a reset.</li>
</ul>

<h2>Design checklist</h2>

<ul>
  <li>Set RC from the unity-gain frequency or the required slope, V/(RC).</li>
  <li>Compute the drift (V<sub>OS(max)</sub>/R + I<sub>B</sub>)/C at the hottest operating temperature, not at 25 °C.</li>
  <li>Give the circuit a DC path: R2, a reset switch, or an outer loop. Check V<sub>OS(max)</sub> × (1 + R2/R1) against the output headroom.</li>
  <li>GBW ≥ 10 × the highest frequency you need to integrate.</li>
  <li>C0G or PP film for C, never X7R.</li>
  <li>On a single supply, bias the reference where the op amp's input stage is linear.</li>
  <li>If the integrator is the I term of a control loop, ask whether it belongs in firmware, and add anti-windup wherever it lives.</li>
</ul>
`;
