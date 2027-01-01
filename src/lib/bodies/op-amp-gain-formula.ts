// v3.C — op amp gain formula.
// Primary keyword: "op amp gain formula". Secondaries: none.
// Sources fetched 2027-01-01: Microchip AN1177 DS01177A "Op Amp Precision Design: DC
// Errors" (ideal DC model, virtual short, worst-case and RSS analysis); Microchip AN723
// DS00723A "Operational Amplifier AC Specifications and Applications" (closed-loop
// transfer function ACL = AOL/(1 + AOL·β), 1/β, GBWP definition, unity-gain stability,
// AOL in dB, full power bandwidth); Microchip AN884 DS00884B "Driving Capacitive Loads
// With Op Amps" (Eq. 2 K and GN for both topologies, Eq. 3 f3dBA ≈ fGBP/GN); Microchip
// MCP6001/1R/1U/2/4 datasheet DS20001733L (AOL, GBWP, slew rate, VOS, IB, output swing).
// C example compiled with gcc -Wall -Wextra -std=c11 -O2 -lm (no warnings) and run.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "op-amp-gain-formula",
  title: "Op Amp Gain Formula: Inverting, Non-Inverting, Bandwidth",
  excerpt:
    "Op amp gain formulas derived: −Rf/Rin, 1 + Rf/Rg, finite open-loop gain A/(1 + Aβ), gain in dB, GBW bandwidth and 1% resistor error, with a C calculator.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Why is the inverting gain negative?",
      a: "Because the input drives the inverting pin through Rin while the non-inverting pin is held at the reference. Current flowing in through Rin has to flow out through Rf to keep the inverting pin at the reference voltage, so the output moves the opposite way from the input. The minus sign is a 180° phase shift for sine waves, not a loss.",
    },
    {
      q: "Can an inverting amplifier have a gain less than 1?",
      a: "Yes. Gain is −Rf/Rin, so Rf smaller than Rin gives an attenuator: 10 kΩ and 20 kΩ give −0.5. A non-inverting stage cannot go below +1, because its gain is 1 + Rf/Rg and the ratio cannot be negative. For non-inverting attenuation, divide the signal before a follower.",
    },
    {
      q: "What is noise gain and why does it differ from signal gain?",
      a: "Noise gain is 1/β, the gain from a voltage at the op amp's input pins to the output, set by the feedback network. It equals 1 + Rf/Rg in both topologies. For a non-inverting stage it is the same as the signal gain; for an inverting stage of −10 it is 11. Bandwidth, stability and the gain error from finite open-loop gain all depend on noise gain, which is why an inverting −1 stage has half the bandwidth of a follower.",
    },
    {
      q: "Is gain-bandwidth product the same as unity-gain bandwidth?",
      a: "For a unity-gain-stable op amp, yes: Microchip's AN723 says the unity-gain bandwidth equals the GBWP. For a decompensated op amp, which is only stable above some minimum gain, the open-loop gain crosses 0 dB below the GBWP, so the two differ.",
    },
    {
      q: "Does the gain formula work at any frequency?",
      a: "It holds while the loop gain A·β is large. Open-loop gain falls at 20 dB per decade above a low corner frequency, so the formula's accuracy drops as frequency rises, and around GBW/noise gain the gain is already 3 dB down. Large signals also hit the slew-rate limit before the small-signal bandwidth. Check both.",
    },
    {
      q: "How do I get a gain of 1000?",
      a: "Usually not in one stage. A gain of 1000 multiplies offset voltage by 1000 too, and with a 1 MHz GBW part its bandwidth is only about 1 kHz. Split it into two or three stages, use a faster and lower-offset part, or use an instrumentation amplifier or an ADC with programmable gain.",
    },
  ],
};

export const body = `
<p><strong>The op amp gain formula is G = −R<sub>f</sub>/R<sub>in</sub> for an inverting amplifier and G = 1 + R<sub>f</sub>/R<sub>g</sub> for a non-inverting amplifier.</strong> Both come from two ideal rules: with negative feedback the two input pins sit at the same voltage, and no current flows into them. With a real op amp of finite open-loop gain A, the closed-loop gain is A/(1 + Aβ), where β is the fraction of the output fed back. It approaches 1/β when Aβ is large. Bandwidth follows from the same β: the −3 dB frequency is roughly the gain-bandwidth product divided by 1/β.</p>

<p>This page derives each formula, then puts numbers on the gap between ideal and real using one datasheet throughout, Microchip's <a href="https://ww1.microchip.com/downloads/en/DeviceDoc/MCP6001-1R-1U-2-4-1-MHz-Low-Power-Op-Amp-DS20001733L.pdf">MCP6001/2/4 (DS20001733L)</a>: 88 dB minimum DC open-loop gain, 1.0 MHz typical GBWP. It covers gain in decibels, resistor tolerance, a C function that computes gain and bandwidth, and the common mistake of asking one stage for too much gain. The circuits themselves, and when to choose each topology, are on <a href="/posts/inverting-vs-non-inverting-op-amp/">inverting vs non-inverting op amp</a>; the <a href="/posts/op-amp-circuits/">op amp circuits hub</a> lists the rest.</p>

<h2>The two ideal rules</h2>

<p>Microchip's <a href="https://ww1.microchip.com/downloads/en/AppNotes/01177a.pdf">AN1177</a> states the ideal DC model as V<sub>OUT</sub> = A<sub>OL</sub>(V<sub>N</sub> − V<sub>I</sub>) with A<sub>OL</sub> infinite. "When negative feedback is applied, the ideal op amp's infinite gain forces V<sub>N</sub> and V<sub>I</sub> to be exactly equal; this is the virtual short." Here V<sub>N</sub> is the non-inverting input and V<sub>I</sub> the inverting input. The second rule is that the inputs draw no current. On a CMOS part like the MCP6002, input bias current is ±1.0 pA typical at 25 °C, so the rule is a close approximation at ordinary resistor values.</p>

<ol>
  <li><strong>Virtual short:</strong> V<sub>+</sub> = V<sub>−</sub> (only with negative feedback).</li>
  <li><strong>No input current:</strong> all current through R<sub>in</sub> or R<sub>g</sub> also flows through R<sub>f</sub>.</li>
</ol>

<h2>Inverting gain: −R<sub>f</sub>/R<sub>in</sub></h2>

<p>The non-inverting input is grounded (or tied to a reference). The signal drives R<sub>in</sub> into the inverting input, and R<sub>f</sub> runs from the output back to the same pin.</p>

<ol>
  <li>Rule 1: the inverting pin is at 0 V, the virtual ground.</li>
  <li>Current into R<sub>in</sub>: I = V<sub>in</sub>/R<sub>in</sub>.</li>
  <li>Rule 2: the same current flows through R<sub>f</sub>, from the pin to the output: V<sub>out</sub> = 0 − I·R<sub>f</sub>.</li>
  <li>So <strong>V<sub>out</sub>/V<sub>in</sub> = −R<sub>f</sub>/R<sub>in</sub></strong>.</li>
</ol>

<p>The input impedance is R<sub>in</sub>, because one end of it sits at virtual ground. That is the usual reason to pick the other topology for a high-impedance source. Adding more input resistors to the same virtual-ground node gives the <a href="/posts/summing-op-amp/">summing amplifier</a>; replacing R<sub>f</sub> with a capacitor gives the <a href="/posts/op-amp-integrator/">op amp integrator</a>. Both reuse this derivation with currents added or integrated.</p>

<h2>Non-inverting gain: 1 + R<sub>f</sub>/R<sub>g</sub></h2>

<p>The signal drives the non-inverting input directly. R<sub>f</sub> runs from the output to the inverting input, and R<sub>g</sub> from the inverting input to ground. The MCP6002 datasheet's front-page typical application is this circuit, labelled Gain = 1 + R<sub>1</sub>/R<sub>2</sub>.</p>

<ol>
  <li>Rule 1: the inverting pin is at V<sub>in</sub>.</li>
  <li>R<sub>f</sub> and R<sub>g</sub> form a divider from V<sub>out</sub> to ground, with no current leaving to the pin (rule 2): V<sub>in</sub> = V<sub>out</sub>·R<sub>g</sub>/(R<sub>f</sub> + R<sub>g</sub>).</li>
  <li>So <strong>V<sub>out</sub>/V<sub>in</sub> = (R<sub>f</sub> + R<sub>g</sub>)/R<sub>g</sub> = 1 + R<sub>f</sub>/R<sub>g</sub></strong>.</li>
</ol>

<p>With R<sub>f</sub> = 0 or R<sub>g</sub> open, the gain is 1: the <a href="/posts/op-amp-buffer/">voltage follower</a>. Microchip's <a href="https://ww1.microchip.com/downloads/en/AppNotes/00884b.pdf">AN884</a> (Equation 2) gives both results as the DC gain K (K = 1 + R<sub>F</sub>/R<sub>G</sub> non-inverting, K = −R<sub>F</sub>/R<sub>G</sub> inverting) and adds a third quantity that matters for everything below: the noise gain G<sub>N</sub> = 1 + R<sub>F</sub>/R<sub>G</sub>, the same for both topologies.</p>

<h2>With finite open-loop gain: A/(1 + Aβ)</h2>

<p>Microchip's <a href="https://ww1.microchip.com/downloads/en/AppNotes/00723a.pdf">AN723</a> derives the closed-loop transfer function from a block diagram: the output is fed back through the network β and subtracted from the input, and the difference is amplified by A<sub>OL</sub>. Writing V<sub>out</sub> = A<sub>OL</sub>(V<sub>in</sub> − β·V<sub>out</sub>) and collecting terms:</p>

<pre><code>A_CL = A_OL / (1 + A_OL * beta)
as A_OL -&gt; infinity:  A_CL -&gt; 1 / beta</code></pre>

<p>β is the feedback factor, the fraction of the output that reaches the inverting input: β = R<sub>g</sub>/(R<sub>f</sub> + R<sub>g</sub>). So 1/β = 1 + R<sub>f</sub>/R<sub>g</sub>, which is the non-inverting gain and the noise gain. AN723 calls 1/β the quantity used for stability analysis, and notes that for the inverting circuit it does not equal the signal gain. The product A<sub>OL</sub>·β is the loop gain, and the fractional gain error is 1/(1 + A<sub>OL</sub>β).</p>

<p>For the inverting stage the same approach (inverting-pin voltage by superposition of V<sub>in</sub> and V<sub>out</sub> through the two resistors, then V<sub>out</sub> = −A<sub>OL</sub>·V<sub>−</sub>) gives, derived:</p>

<pre><code>A_CL = -(Rf / Rin) * (A_OL * beta) / (1 + A_OL * beta),   beta = Rin / (Rin + Rf)</code></pre>

<p>The error term is the same function of loop gain. An inverting −10 stage has β = 1/11, the same as a non-inverting +11, not +10.</p>

<h3>How large is the error with a real A<sub>OL</sub>?</h3>

<p>The MCP6002 specifies DC open-loop gain A<sub>OL</sub> as 88 dB minimum and 112 dB typical, for V<sub>OUT</sub> = 0.3 V to V<sub>DD</sub> − 0.3 V. AN723 gives open-loop gain in dB as 20 log of the voltage ratio, so those are 25,119 V/V and 398,107 V/V (derived). Non-inverting gain error (derived):</p>

<table>
  <thead>
    <tr><th>Ideal gain 1/β</th><th>Actual at A<sub>OL</sub> = 88 dB (min)</th><th>Error</th><th>Actual at 112 dB (typ)</th><th>Error</th></tr>
  </thead>
  <tbody>
    <tr><td>1</td><td>0.99996</td><td>0.004%</td><td>0.9999975</td><td>0.0003%</td></tr>
    <tr><td>10</td><td>9.9960</td><td>0.040%</td><td>9.99975</td><td>0.003%</td></tr>
    <tr><td>100</td><td>99.60</td><td>0.40%</td><td>99.975</td><td>0.025%</td></tr>
    <tr><td>1000</td><td>961.7</td><td>3.8%</td><td>997.5</td><td>0.25%</td></tr>
  </tbody>
</table>

<p>Use the minimum, not the typical value, for a worst case. The error scales with noise gain: every factor of ten in gain costs a factor of ten in loop gain. Near the supply rails, outside the 0.3 V window where A<sub>OL</sub> is specified, the datasheet does not guarantee it.</p>

<h2>Gain in decibels</h2>

<p>Voltage gain in dB is 20 log<sub>10</sub>(|V<sub>out</sub>/V<sub>in</sub>|), the same form AN723 uses for open-loop gain. Useful reference points (derived): ×10 is 20 dB, ×100 is 40 dB, ×1000 is 60 dB, ×0.5 is −6.02 dB. The sign of an inverting gain is phase, not magnitude: −10 is 20 dB with 180° phase shift. On a Bode plot, the op amp's open-loop curve and the closed-loop gain 1/β are drawn on the same dB axis. The closed-loop response follows 1/β until it meets the falling open-loop curve, and then follows the open-loop curve down.</p>

<h2>Gain-bandwidth product and −3 dB bandwidth</h2>

<p>AN723 defines gain-bandwidth product as "the product of the amplifier open loop gain times the frequency at any point in the frequency range where the amplifier response is attenuating at a rate of −20dB per decade". For a unity-gain-stable part it equals the unity-gain bandwidth. AN884 Equation 3 gives the closed-loop bandwidth directly:</p>

<pre><code>f_3dB = f_GBP / G_N        (G_N = noise gain = 1 + Rf/Rg)</code></pre>

<p>With the MCP6002's 1.0 MHz typical GBWP (derived):</p>

<table>
  <thead>
    <tr><th>Stage</th><th>Signal gain</th><th>Noise gain</th><th>f<sub>−3 dB</sub></th></tr>
  </thead>
  <tbody>
    <tr><td>Follower</td><td>+1</td><td>1</td><td>≈1 MHz</td></tr>
    <tr><td>Inverting, R<sub>f</sub> = R<sub>in</sub></td><td>−1</td><td>2</td><td>≈500 kHz</td></tr>
    <tr><td>Non-inverting, 9 k / 1 k</td><td>+10</td><td>10</td><td>≈100 kHz</td></tr>
    <tr><td>Inverting, 10 k / 1 k</td><td>−10</td><td>11</td><td>≈91 kHz</td></tr>
    <tr><td>Non-inverting, 999 k / 1 k</td><td>+1000</td><td>1000</td><td>≈1 kHz</td></tr>
  </tbody>
</table>

<p>Two limits on this. GBWP is a typical figure, and the formula assumes a single dominant pole, so treat the results as estimates. And it is a small-signal bandwidth. AN723's full-power bandwidth is set by equating a sine wave's maximum slope, 2πf·V<sub>peak</sub>, to the slew rate. With the MCP6002's 0.6 V/µs, a 1.5 V peak (3 V p-p) sine is slew-limited above about 64 kHz (derived), below the 100 kHz small-signal bandwidth of a ×10 stage.</p>

<h2>Resistor tolerance: worst-case gain with 1% resistors</h2>

<p>AN1177 names worst-case analysis ("all tolerances at minimum or maximum") and root-sum-of-squares as the two standard methods. Worst case for a ratio is one resistor high and the other low (derived):</p>

<table>
  <thead>
    <tr><th>Circuit (nominal)</th><th>Worst-case low</th><th>Worst-case high</th><th>Spread</th></tr>
  </thead>
  <tbody>
    <tr><td>Non-inverting +10: R<sub>f</sub> 9 kΩ, R<sub>g</sub> 1 kΩ</td><td>9.822 (R<sub>f</sub> −1%, R<sub>g</sub> +1%)</td><td>10.182 (R<sub>f</sub> +1%, R<sub>g</sub> −1%)</td><td>−1.78% / +1.82%</td></tr>
    <tr><td>Inverting −10: R<sub>f</sub> 10 kΩ, R<sub>in</sub> 1 kΩ</td><td>−9.802</td><td>−10.202</td><td>−1.98% / +2.02%</td></tr>
  </tbody>
</table>

<p>Two patterns fall out. An inverting gain carries the full sum of both tolerances, about ±2% for two 1% parts. A non-inverting gain is slightly less sensitive, because the fixed "1 +" term does not vary: the sensitivity is (G − 1)/G times the ratio error, so a ×2 stage sees only half. And at ×10, the 2% resistor spread is 50 times the 0.04% worst-case error from finite A<sub>OL</sub>. For DC gain accuracy at moderate gains, the resistors are the budget, not the op amp; use 0.1% parts, a matched network, or calibrate.</p>

<h2>A C function for gain and bandwidth</h2>

<p>This computes the ideal gain, the finite-A<sub>OL</sub> gain, the error and the −3 dB bandwidth for either topology, plus the gain magnitude at a given frequency from a single-pole model. It was compiled with <code>gcc -Wall -Wextra -std=c11 -O2 gain.c -lm</code> with no warnings.</p>

<pre><code>#include &lt;math.h&gt;
#include &lt;stdio.h&gt;

/* Closed-loop gain and -3 dB bandwidth of a single op-amp stage.
 * aol_db: DC open-loop gain from the datasheet, in dB.
 * gbw_hz: gain-bandwidth product, in Hz.
 * Single-pole model: valid while the stage is unity-gain stable
 * and the signal is well below the op amp's second pole. */
struct stage {
    double ideal;   /* gain with infinite open-loop gain */
    double actual;  /* gain with finite DC open-loop gain */
    double err_pct; /* gain error from finite AOL, percent */
    double f3db_hz; /* closed-loop -3 dB bandwidth */
};

static struct stage opamp_stage(double rf, double rg, int inverting,
                                double aol_db, double gbw_hz)
{
    struct stage s;
    double a = pow(10.0, aol_db / 20.0);
    double beta = rg / (rg + rf);     /* feedback factor */
    double noise_gain = 1.0 / beta;   /* 1 + Rf/Rg for both topologies */
    double loop = a * beta;           /* loop gain A*beta */

    s.ideal = inverting ? -rf / rg : noise_gain;
    s.actual = s.ideal * loop / (1.0 + loop);
    s.err_pct = 100.0 * (1.0 - s.actual / s.ideal);
    s.f3db_hz = gbw_hz / noise_gain;
    return s;
}

static double gain_at(double ideal, double noise_gain, double gbw_hz,
                      double f_hz)
{
    double fc = gbw_hz / noise_gain;
    return fabs(ideal) / sqrt(1.0 + (f_hz / fc) * (f_hz / fc));
}

int main(void)
{
    /* MCP6002: AOL 88 dB minimum, GBWP 1 MHz typical (DS20001733L). */
    const double aol_db = 88.0, gbw = 1.0e6;
    struct stage s;

    s = opamp_stage(9000.0, 1000.0, 0, aol_db, gbw);
    printf("non-inv  1+9k/1k : ideal %.3f actual %.4f err %.3f%% f3dB %.0f Hz\n",
           s.ideal, s.actual, s.err_pct, s.f3db_hz);

    s = opamp_stage(10000.0, 1000.0, 1, aol_db, gbw);
    printf("inv    -10k/1k   : ideal %.3f actual %.4f err %.3f%% f3dB %.0f Hz\n",
           s.ideal, s.actual, s.err_pct, s.f3db_hz);

    s = opamp_stage(999000.0, 1000.0, 0, aol_db, gbw);
    printf("non-inv  G=1000  : actual %.1f  f3dB %.0f Hz  |G| at 10 kHz %.1f\n",
           s.actual, s.f3db_hz, gain_at(s.ideal, 1000.0, gbw, 10.0e3));
    printf("gain in dB       : %.1f dB\n", 20.0 * log10(fabs(s.ideal)));
    return 0;
}</code></pre>

<p>Output:</p>

<pre><code>non-inv  1+9k/1k : ideal 10.000 actual 9.9960 err 0.040% f3dB 100000 Hz
inv    -10k/1k   : ideal -10.000 actual -9.9956 err 0.044% f3dB 90909 Hz
non-inv  G=1000  : actual 961.7  f3dB 1000 Hz  |G| at 10 kHz 99.5
gain in dB       : 60.0 dB</code></pre>

<p>The inverting −10 stage has slightly more error and less bandwidth than the non-inverting +10 because its noise gain is 11. The single-pole model in <code>gain_at()</code> is only valid for unity-gain-stable parts at frequencies well below the second pole.</p>

<h2>Worked example: a ×20 sensor amplifier</h2>

<p><strong>Requirement:</strong> amplify a 0 V to 100 mV signal to 0 V to 2 V for a 3.3 V ADC, bandwidth at least 20 kHz, MCP6002 on a single 3.3 V supply.</p>

<ul>
  <li><strong>Resistors:</strong> non-inverting, G = 1 + R<sub>f</sub>/R<sub>g</sub> = 20, so R<sub>f</sub>/R<sub>g</sub> = 19: 19 kΩ and 1 kΩ.</li>
  <li><strong>Finite gain:</strong> β = 1/20, A<sub>OL</sub>β ≥ 25,119/20 ≈ 1,256, error ≤ 0.08% (derived).</li>
  <li><strong>Resistor tolerance:</strong> with 1% parts, G = 1 + 19 × (1.01/0.99) = 20.38 to 1 + 19 × (0.99/1.01) = 19.62, about ±1.9% (derived). This dominates.</li>
  <li><strong>Bandwidth:</strong> 1 MHz / 20 = 50 kHz (derived), so 20 kHz is met.</li>
  <li><strong>Slew:</strong> 2 V p-p (1 V peak) at 20 kHz needs 2π × 20 kHz × 1 V ≈ 0.126 V/µs, under 0.6 V/µs (derived).</li>
  <li><strong>Offset:</strong> V<sub>OS</sub> ±4.5 mV maximum × noise gain 20 = ±90 mV at the output (derived), 4.5% of the 2 V span. That is the largest error of all, and a reason to calibrate or pick a precision part.</li>
  <li><strong>Bottom of range:</strong> the output cannot go below about V<sub>SS</sub> + 25 mV (datasheet, at 5.5 V supply), and A<sub>OL</sub> is only specified above 0.3 V, so the lowest part of the 0 V to 2 V range is not linear. See the <a href="/posts/op-amp-buffer/">op amp buffer</a> page for this floor.</li>
</ul>

<p><strong>Conclusion:</strong> the formula gives the gain exactly; the error budget is offset first, resistors second, open-loop gain a distant third.</p>

<h2>Failure case: a gain of 1000 from one stage at 10 kHz</h2>

<p><strong>The design:</strong> a non-inverting stage with R<sub>f</sub> = 999 kΩ and R<sub>g</sub> = 1 kΩ on the MCP6002, meant to give ×1000 (60 dB) to a 10 kHz signal.</p>

<p><strong>Open-loop gain at 10 kHz.</strong> From AN723's definition of GBWP, open-loop gain on the −20 dB/decade slope is about GBWP/f: 1 MHz / 10 kHz = 100 (derived). The op amp has only about ×100 available at 10 kHz, so no amount of feedback can deliver ×1000.</p>

<p><strong>Closed-loop gain.</strong> f<sub>−3 dB</sub> = 1 MHz / 1000 = 1 kHz. A single-pole closed-loop response gives |G| = 1000/√(1 + (10 kHz / 1 kHz)<sup>2</sup>) ≈ 99.5 at 10 kHz (derived), matching the C program's output. The stage delivers about 40 dB, not 60.</p>

<p><strong>And at DC:</strong> A<sub>OL</sub>β = 25,119/1000 ≈ 25 at worst, so even the DC gain is 961.7, 3.8% low (derived). Worse, input offset is multiplied by the noise gain: ±4.5 mV × 1000 = ±4.5 V (derived). On a 3.3 V supply, a worst-case part's output sits at a rail with no input at all.</p>

<p><strong>Fixes</strong> (derived for the same part):</p>

<ul>
  <li><strong>Three ×10 stages:</strong> each has f<sub>−3 dB</sub> ≈ 100 kHz and |G| ≈ 9.95 at 10 kHz, so the cascade is about 985 (−0.13 dB from 1000). Offset from the first stage is still amplified by the later ones, so AC-couple between stages or trim the first.</li>
  <li><strong>Two ×31.6 stages:</strong> each f<sub>−3 dB</sub> ≈ 31.6 kHz, cascade ≈ 909 (−0.83 dB) at 10 kHz.</li>
  <li><strong>A faster part:</strong> for one stage, GBWP must be well above 1000 × 10 kHz = 10 MHz. At exactly 10 MHz the stage would be 3 dB down at 10 kHz.</li>
</ul>

<h2>Quick reference</h2>

<table>
  <thead>
    <tr><th>Quantity</th><th>Formula</th></tr>
  </thead>
  <tbody>
    <tr><td>Inverting gain</td><td>−R<sub>f</sub>/R<sub>in</sub></td></tr>
    <tr><td>Non-inverting gain</td><td>1 + R<sub>f</sub>/R<sub>g</sub></td></tr>
    <tr><td>Feedback factor</td><td>β = R<sub>g</sub>/(R<sub>f</sub> + R<sub>g</sub>) (R<sub>g</sub> = R<sub>in</sub> for inverting)</td></tr>
    <tr><td>Noise gain</td><td>1/β = 1 + R<sub>f</sub>/R<sub>g</sub>, both topologies</td></tr>
    <tr><td>Closed loop, finite A</td><td>A/(1 + Aβ); error ≈ 1/(1 + Aβ)</td></tr>
    <tr><td>Gain in dB</td><td>20 log<sub>10</sub>|G|</td></tr>
    <tr><td>−3 dB bandwidth</td><td>GBWP / noise gain</td></tr>
    <tr><td>Slew-limited frequency</td><td>SR / (2π·V<sub>peak</sub>)</td></tr>
    <tr><td>Output offset</td><td>V<sub>OS</sub> × noise gain</td></tr>
  </tbody>
</table>
`;
