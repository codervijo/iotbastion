// v3.C — fundamentals: SAR ADC (successive approximation ADC).
// Primary keyword: "successive approximation adc". Secondaries: "sar adc",
// "sar adc sampling time", "adc source impedance".
// Sources fetched 2027-01-01: ST AN2834 Rev 10 "How to get the best ADC accuracy
// in STM32 microcontrollers" (§2.1 switched-capacitor SAR principle; §3.1 LSB;
// §3.2 reference noise, regulation, decoupling, source resistance, source
// capacitance; §4.2.1 external RC filter and aliasing; §4.2.6 TCONV = TSMPL +
// TSAR; §4.2.8 FAIN condition; §4.4.3 sampling-time formula); ST RM0090 Rev 23
// ch. 13 (STM32F4 ADC: 12/10/8/6-bit, Tconv = sampling + 12 cycles, SMP
// encodings, EOC/EOCS, DMA and OVR recovery, analog watchdog, VREFINT on
// ADC1_IN17); ST DS8626 Rev 12 (STM32F405/407 datasheet: Table 67 ADC
// characteristics, Equation 1 RAIN max, BOR thresholds); TI SBAA147B "A Glossary
// of Analog-to-Digital Specifications and Performance Characteristics" (SAR vs
// delta-sigma acquisition, capacitive-redistribution SAR, Nyquist, oversampling);
// V. Saxena, Boise State University, "Flash ADCs" course handout (2^N−1
// comparators, latency 1 Ts).
// Not fetched (analog.com unreachable from this network on 2027-01-01):
// ADI MT-021. No claim below depends on it.
// C example compiled with gcc -Wall -Wextra -std=c11 (no warnings) and run;
// the trace below is its actual output.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "sar-adc-successive-approximation",
  title: "Successive Approximation ADC: How a SAR ADC Works",
  excerpt:
    "How a SAR ADC binary-searches with a capacitor DAC, a 12-bit conversion traced bit by bit, sampling time vs source impedance, why readings come out low.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Why are my ADC readings lower than the voltage I measure with a meter?",
      a: "The most common cause is a sampling time too short for the source impedance. The ADC's internal sampling capacitor charges through the source resistance plus the ADC's switch resistance; if the sampling window ends before it has charged, ST's AN2834 says the converted value 'is less than the actual value'. High-value resistor dividers are the classic case. Lengthen the sampling time, lower the source impedance, or buffer the signal with an op-amp follower.",
    },
    {
      q: "How many clock cycles does a SAR conversion take?",
      a: "One clock per bit for the successive approximation, plus the sampling time. On STM32F4 parts RM0090 gives Tconv = sampling time + 12 cycles at 12-bit resolution, so the fastest setting is 3 + 12 = 15 ADC clock cycles, 0.5 µs at a 30 MHz ADC clock. Dropping to 10, 8 or 6 bits removes 2, 4 or 6 cycles.",
    },
    {
      q: "Should I divide by 4095 or 4096 when converting a 12-bit reading to volts?",
      a: "ST's AN2834 defines 1 LSB as VREF+/2^N, so a 12-bit reading converts as V = code × VREF+ / 4096. Dividing by 4095 instead changes a reading by less than one LSB, smaller than the specified offset and gain errors of an MCU ADC such as the STM32F4's (±2.5 LSB and ±3 LSB maximum in DS8626), but 4096 is what the vendor definition gives.",
    },
    {
      q: "Is a SAR ADC or a sigma-delta ADC better?",
      a: "Neither in general. TI's SBAA147 notes that a SAR samples the signal once per conversion, while a delta-sigma averages many samples through a digital filter, so its acquisition takes longer and the filter must settle after a step or a multiplexer channel change. TI's advice is to use a SAR when you need a snapshot at a defined moment. Delta-sigma suits slowly varying signals where resolution and noise matter more than latency.",
    },
    {
      q: "Do I need an anti-aliasing filter in front of an MCU ADC?",
      a: "If the signal can contain frequencies above half the sample rate, yes, because they fold back into the band you care about. ST's AN2834 says a simple RC low-pass with its cutoff just above the frequency range of interest is enough to limit noise and aliasing, with the sample rate two to five times the cutoff. The filter's R and C count as source impedance and capacitance, so recheck the sampling time after adding them.",
    },
    {
      q: "Can the ADC detect voltage glitches?",
      a: "Not reliably on its own. An ADC only looks at the supply during its sampling window, so a short glitch between samples is invisible to it. The analog watchdog and the internal reference channel can flag a supply that is out of range for longer, but the on-chip brown-out reset and any dedicated glitch detectors are the mechanisms designed for fast supply faults.",
    },
  ],
};

export const body = `
<p><strong>A successive approximation ADC (SAR ADC) converts a voltage by binary search: it samples the input onto a capacitor, then compares it with a DAC output that starts at half the reference voltage and halves the step each clock, keeping or clearing one bit per comparison from the MSB down.</strong> An N-bit result takes N comparison steps after the sampling phase. In almost every microcontroller the DAC is an array of binary-weighted capacitors that also acts as the sample-and-hold. It is the architecture of the STM32 microcontroller ADCs used as the running example here, and the ADC type most firmware engineers meet first.</p>

<p>The rest of this page walks through the conversion inside the capacitor array, traces a 12-bit conversion bit by bit, derives the sampling time a given source impedance needs from the vendor formula, compares SAR with sigma-delta and flash converters, and covers the failure modes that make readings low, noisy or wrong: short sampling time, a noisy reference, aliasing, and dropped samples in the DMA path.</p>

<h2>How a SAR ADC converts: sample, hold, binary search</h2>

<p>ST's <a href="https://www.st.com/resource/en/application_note/an2834-how-to-get-the-best-adc-accuracy-in-stm32-microcontrollers-stmicroelectronics.pdf">AN2834</a> describes the STM32 ADC in four sentences: it uses the successive approximation register principle; "the number of conversion steps is equal to the number of bits in the ADC converter"; each step is driven by the ADC clock, and "each ADC clock produces one bit"; and the design "is based on the switched-capacitor technique". The application note's 10-bit example shows the structure: capacitors weighted C, C/2, C/4 … C/512, plus a second C/512 so the array totals 2C, with a switch on each between ground and VREF, one comparator and the SAR logic.</p>

<ol>
  <li><strong>Sample.</strong> All capacitors are connected to the input. They charge to V<sub>IN</sub> for the programmed sampling time.</li>
  <li><strong>Hold.</strong> The input switch opens and the capacitors' bottom plates switch to ground. The charge now stored represents V<sub>IN</sub>, and the comparator node sits at −V<sub>IN</sub>.</li>
  <li><strong>MSB trial.</strong> The largest capacitor, C (half the array), switches to VREF. By charge redistribution the comparator node moves to −V<sub>IN</sub> + VREF/2. The comparator's sign says whether V<sub>IN</sub> is above or below VREF/2, which is the MSB.</li>
  <li><strong>Next bit.</strong> If the MSB was 0, C goes back to ground and C/2 switches to VREF: the comparison is now against VREF/4. If it was 1, C stays on VREF and C/2 is added: the comparison is against 3VREF/4.</li>
  <li><strong>Repeat</strong> down to the smallest capacitor. After N steps the switch positions are the N-bit result.</li>
</ol>

<p>TI's <a href="https://www.ti.com/lit/pdf/sbaa147">SBAA147</a> glossary calls this the capacitive-redistribution topology, which replaced the earlier R-2R ladder because the capacitor array and the rest of the converter can be made in an ordinary CMOS process. That is why it is so easy to put on a microcontroller die.</p>

<p>Two consequences of this structure drive everything that follows. The input is connected to the converter only during sampling, and what it must do in that window is charge a capacitor. And the reference is not a passive voltage: during each bit trial capacitors are switched onto VREF and must settle within one ADC clock, so the reference has to supply sharp current pulses.</p>

<h2>LSB, quantisation and the reference voltage</h2>

<p>AN2834 defines the size of one code step as:</p>

<pre><code>1 LSB = VREF+ / 2^N

digital code = VAIN * 2^N / VREF+</code></pre>

<p>For a 12-bit ADC with VREF+ = 3.3 V, 1 LSB = 3.3 / 4096 = 805.6 µV, the figure AN2834 itself uses. Every reading is a ratio of the input to the reference. If VREF+ is 1% high, every reading is 1% low: the ADC does not know the difference between a change in the input and a change in the reference.</p>

<h3>Worked example: a 12-bit conversion of 1.000 V, bit by bit</h3>

<p>The C program below models an ideal 12-bit SAR: it tries each bit from the MSB down and keeps it if the DAC voltage for the trial code does not exceed the input. It is an idealised, truncating model with no offset, gain or noise, not the STM32's exact transfer function: AN2834 places the ideal first transition at 0.5 LSB rather than 1 LSB.</p>

<pre><code>#include &lt;stdint.h&gt;
#include &lt;stdio.h&gt;

/* Model of an ideal N-bit SAR conversion: try each bit from MSB to LSB,
 * keep it if the DAC output for the trial code does not exceed the input. */
static uint32_t sar_convert(double vin, double vref, unsigned nbits)
{
    uint32_t code = 0;
    for (int bit = (int)nbits - 1; bit &gt;= 0; bit--) {
        uint32_t trial = code | (1u &lt;&lt; bit);
        double vdac = vref * (double)trial / (double)(1u &lt;&lt; nbits);
        int keep = (vin &gt;= vdac);
        printf("bit %2d: trial 0x%03X  vdac %.4f V  -&gt; %s\\n",
               bit, (unsigned)trial, vdac, keep ? "keep 1" : "clear 0");
        if (keep) {
            code = trial;
        }
    }
    return code;
}

/* Raw 12-bit code to millivolts, rounded, integer-only. */
static uint32_t code_to_mv(uint32_t code, uint32_t vref_mv)
{
    return (code * vref_mv + 2048u) / 4096u;
}

int main(void)
{
    uint32_t code = sar_convert(1.0, 3.3, 12);
    printf("result 0x%03X = %u -&gt; %u mV\\n",
           (unsigned)code, (unsigned)code, (unsigned)code_to_mv(code, 3300u));
    return 0;
}</code></pre>

<p>Compiled with <code>gcc -Wall -Wextra -std=c11</code> it builds without warnings and prints:</p>

<pre><code>bit 11: trial 0x800  vdac 1.6500 V  -&gt; clear 0
bit 10: trial 0x400  vdac 0.8250 V  -&gt; keep 1
bit  9: trial 0x600  vdac 1.2375 V  -&gt; clear 0
bit  8: trial 0x500  vdac 1.0312 V  -&gt; clear 0
bit  7: trial 0x480  vdac 0.9281 V  -&gt; keep 1
bit  6: trial 0x4C0  vdac 0.9797 V  -&gt; keep 1
bit  5: trial 0x4E0  vdac 1.0055 V  -&gt; clear 0
bit  4: trial 0x4D0  vdac 0.9926 V  -&gt; keep 1
bit  3: trial 0x4D8  vdac 0.9990 V  -&gt; keep 1
bit  2: trial 0x4DC  vdac 1.0022 V  -&gt; clear 0
bit  1: trial 0x4DA  vdac 1.0006 V  -&gt; clear 0
bit  0: trial 0x4D9  vdac 0.9998 V  -&gt; keep 1
result 0x4D9 = 1241 -&gt; 1000 mV</code></pre>

<p>Twelve trials, one per bit, and the result 0x4D9 matches the value AN2834 gives for a 1 V input with a 3.3 V reference: (1 / 3.3) × 4096 = 0x4D9. Each trial halves the remaining uncertainty; after the last one the input is known to within one LSB. The first trial already decides that the input is in the lower half of the range, which is why an error in the MSB step (for example from a reference that has not settled) is the most expensive one.</p>

<p>The integer conversion routine rounds by adding half the divisor before dividing. With a 32-bit unsigned intermediate the largest product is 4095 × 3300 = 13,513,500, far below the 32-bit limit, so it is safe for any 12-bit code and a reference in millivolts (derived).</p>

<h2>Conversion time: sampling plus one clock per bit</h2>

<p>AN2834 splits every conversion into two phases: sampling time T<sub>SMPL</sub>, set by the channel's SMP field, and bit conversion time T<sub>SAR</sub>, set by the resolution. The conversion time is their sum and the maximum sample rate is its reciprocal.</p>

<p>On the STM32F4, <a href="https://www.st.com/resource/en/reference_manual/rm0090-stm32f405415-stm32f407417-stm32f427437-and-stm32f429439-advanced-armbased-32bit-mcus-stmicroelectronics.pdf">RM0090</a> §13.5 gives:</p>

<pre><code>Tconv = Sampling time + 12 cycles

Example: ADCCLK = 30 MHz, sampling time = 3 cycles
Tconv = 3 + 12 = 15 cycles = 0.5 µs</code></pre>

<p>Reducing the resolution removes cycles from the bit-conversion phase: 15 cycles at 12 bits, 13 at 10, 11 at 8 and 9 at 6 bits, with the minimum 3-cycle sampling time. Sampling time is set per channel with the 3-bit SMPx fields in ADC_SMPR1 and ADC_SMPR2:</p>

<table>
  <thead>
    <tr><th>SMPx</th><th>Sampling time (cycles)</th><th>Tconv at 12 bits, 30 MHz ADCCLK (derived)</th></tr>
  </thead>
  <tbody>
    <tr><td>000</td><td>3</td><td>15 cycles = 0.50 µs</td></tr>
    <tr><td>001</td><td>15</td><td>27 cycles = 0.90 µs</td></tr>
    <tr><td>010</td><td>28</td><td>40 cycles ≈ 1.33 µs</td></tr>
    <tr><td>011</td><td>56</td><td>68 cycles ≈ 2.27 µs</td></tr>
    <tr><td>100</td><td>84</td><td>96 cycles = 3.20 µs</td></tr>
    <tr><td>101</td><td>112</td><td>124 cycles ≈ 4.13 µs</td></tr>
    <tr><td>110</td><td>144</td><td>156 cycles = 5.20 µs</td></tr>
    <tr><td>111</td><td>480</td><td>492 cycles = 16.40 µs</td></tr>
  </tbody>
</table>

<p>The ADC clock itself comes from APB2 through a prescaler of /2, /4, /6 or /8. The <a href="https://www.st.com/resource/en/datasheet/stm32f405rg.pdf">STM32F405/407 datasheet</a> (DS8626, Table 67) gives f<sub>ADC</sub> a typical 30 MHz and maximum 36 MHz at VDDA 2.4 V to 3.6 V, and 18 MHz maximum from 1.8 V to 2.4 V. The fastest sampling time is only useful if the signal source can charge the sampling capacitor in it, which is the next section.</p>

<h2>Sampling time versus source impedance</h2>

<p>During sampling, the internal capacitor C<sub>ADC</sub> charges through the ADC's switch resistance R<sub>ADC</sub> plus whatever resistance R<sub>AIN</sub> the source presents. AN2834 §3.2.7 gives the time constant as t<sub>c</sub> = (R<sub>ADC</sub> + R<sub>AIN</sub>) × C<sub>ADC</sub> and states the consequence: if the sampling time is shorter than the time needed to charge C<sub>ADC</sub>, "the digital value converted by the ADC is less than the actual value".</p>

<p>The STM32F405/407 datasheet turns this into a design formula (DS8626, Equation 1), giving the maximum source impedance for an error below 1/4 LSB, where k is the number of sampling cycles and N the resolution:</p>

<pre><code>RAIN_max = (k - 0.5) / ( fADC * CADC * ln(2^(N+2)) ) - RADC</code></pre>

<p>Table 67 gives C<sub>ADC</sub> = 4 pF and R<sub>ADC</sub> = 6 kΩ (both maximum), and caps R<sub>AIN</sub> at 50 kΩ. Plugging in f<sub>ADC</sub> = 30 MHz and N = 12, so ln(2<sup>14</sup>) ≈ 9.70, gives the following (all derived from the datasheet values):</p>

<table>
  <thead>
    <tr><th>Sampling cycles k</th><th>RAIN max at 30 MHz, 12-bit (derived)</th></tr>
  </thead>
  <tbody>
    <tr><td>3</td><td>negative: not met with worst-case R<sub>ADC</sub>, even from a zero-impedance source</td></tr>
    <tr><td>15</td><td>≈ 6.5 kΩ</td></tr>
    <tr><td>28</td><td>≈ 17.6 kΩ</td></tr>
    <tr><td>56</td><td>≈ 41.7 kΩ</td></tr>
    <tr><td>84 and above</td><td>formula exceeds 50 kΩ; the datasheet's 50 kΩ limit applies</td></tr>
  </tbody>
</table>

<p>AN2834 §4.4.3 gives the same relationship solved for the sampling time, in ADC clock cycles, for a maximum error of 1/2 LSB:</p>

<pre><code>TS &gt;= fADC * (Rin * Csh) * ln(2^(N+1))   [cycles]</code></pre>

<p>It adds two practical notes: slowing the ADC clock increases the sampling time in seconds, and when lengthening sampling for a high-impedance source you should not add an external capacitor to the pin, because it increases the time constant and the problem remains. The external capacitance and PCB parasitics still count (§4.4.3).</p>

<h3>Worked example: a battery divider that reads low</h3>

<p>A battery monitor divides the cell voltage with two 20 kΩ resistors into an STM32F4 ADC pin. Seen from the pin, the divider's Thevenin resistance is the two resistors in parallel: 10 kΩ (derived). Firmware uses the fastest setting, SMP = 000, 3 cycles.</p>

<ul>
  <li>From the table, 3 cycles cannot meet the 1/4 LSB condition at any source impedance with worst-case R<sub>ADC</sub>, and 15 cycles allows only about 6.5 kΩ. A 10 kΩ source needs more.</li>
  <li>Solving Equation 1 for k with R<sub>AIN</sub> = 10 kΩ: k ≥ (10 kΩ + 6 kΩ) × 30 MHz × 4 pF × 9.70 + 0.5 ≈ 19.1 cycles (derived). The next available setting is 28 cycles (SMP = 010).</li>
  <li>The cost is conversion time: 40 cycles, about 1.33 µs per conversion instead of 0.5 µs (derived). For a battery monitor that is irrelevant.</li>
</ul>

<p>How far off the reading is at 3 cycles is not a fixed number: an unsettled sampling capacitor ends somewhere between the true input and whatever voltage it held before sampling, so on a multi-channel scan the error can depend on which channel was converted previously. AN2834's statement covers the usual case, a reading below the actual value. The alternative to a longer sampling time is a lower impedance: smaller divider resistors (at the cost of more battery drain), or an op-amp follower, which AN2834 §4.2.7 recommends because it "isolates R<sub>AIN</sub> from R<sub>ADC</sub>", at the price of the amplifier's own offset and speed limits.</p>

<p>The signal source also has a bandwidth limit of its own. AN2834 §4.2.8 requires the signal period to be at least 10 × R<sub>AIN</sub> × (C<sub>AIN</sub> + C<sub>p</sub>); its example of 25 kΩ with 7 pF source and 3 pF parasitic capacitance limits the source to 400 kHz.</p>

<h2>Failure modes: reference noise, aliasing and lost samples</h2>

<h3>A noisy or sagging VREF</h3>

<p>Because the code is a ratio, reference noise appears in every reading. AN2834 §3.2.1 works an example: 1 V input, VREF+ = VDDA = 3.3 V gives 0x4D9; with 40 mV peak-to-peak ripple on the reference, the reading at the ripple peak becomes 0x4CA, an error of 15 LSB. In §3.2.2, a reference that sags to 3.292 V under load shifts the same reading to 0x4DC, 3 LSB. On packages where VREF+ is tied to VDDA, the analog supply is the reference, and the quality of its decoupling is ADC accuracy.</p>

<p>The reference must also supply current pulses. AN2834 §3.2.3 explains that the capacitor network is charged from the reference "in a very short time" during each approximation cycle, so the reference must have very low output impedance "including low inductance"; parasitic inductance can leave a bit trial unsettled, or ring with the capacitor network. Its remedy is decoupling capacitors "located very close to pins". The <a href="/posts/decoupling-capacitors/">decoupling capacitor guide</a> covers values and placement, and the ferrite-bead ringing AN2834 warns about on VDDA.</p>

<h3>Aliasing without an anti-alias filter</h3>

<p>TI's SBAA147 states the Nyquist condition: the sampling rate must exceed twice the bandwidth of the input. Anything above half the sample rate does not disappear; it folds back and appears as a lower-frequency signal that no amount of digital filtering afterwards can separate from the real one. AN2834 §4.2.3 recommends a simple RC low-pass with its cutoff "just above the frequency range of interest" and a sample rate typically two to five times that cutoff. Its note matters: the filter's R and C become the source impedance and source capacitance in the sampling-time conditions above, so a 100 kΩ filter resistor can bring back the low-reading problem.</p>

<h3>Lost conversions: overrun in the DMA or ISR path</h3>

<p>The STM32F4 regular channels share one data register, ADC_DR. RM0090 §13.8 says to use DMA when converting more than one regular channel, to avoid losing data already in the register. If data is lost anyway, the OVR bit in ADC_SR is set, DMA requests are blocked and further regular triggers are ignored. Recovery in DMA mode is three steps: reinitialise the DMA stream (destination address and NDTR counter), clear OVR, and retrigger the ADC. Data already transferred before the overrun is valid.</p>

<p>Without DMA, the EOCS bit in ADC_CR2 selects whether EOC is set after each conversion or only after the whole sequence; with EOCS = 1 overrun detection is automatically enabled, and the <a href="/posts/interrupt-service-routine/">end-of-conversion interrupt handler</a> must read ADC_DR before the next conversion completes. A minimum-length conversion is 15 ADC clocks, 0.5 µs at 30 MHz (derived from RM0090), which leaves a per-sample ISR very little time; that is the practical reason DMA is the default for multi-channel scans.</p>

<h2>SAR vs sigma-delta vs flash ADCs</h2>

<table>
  <thead>
    <tr><th></th><th>SAR</th><th>Sigma-delta (ΔΣ)</th><th>Flash</th></tr>
  </thead>
  <tbody>
    <tr><td>How it converts</td><td>Binary search, one bit per clock, N steps for N bits (AN2834)</td><td>Oversampling modulator followed by a digital FIR or IIR filter and decimator (SBAA147)</td><td>Input compared with 2<sup>N</sup>−1 reference voltages at once by 2<sup>N</sup>−1 comparators (Saxena)</td></tr>
    <tr><td>Samples per result</td><td>One: "only samples the signal once for each conversion" (SBAA147)</td><td>Many, averaged by the filter (SBAA147)</td><td>One</td></tr>
    <tr><td>Latency</td><td>Sampling time plus N clocks</td><td>Longer; the filter must refresh after a step or a multiplexer change (SBAA147)</td><td>One sample period (Saxena)</td></tr>
    <tr><td>Anti-alias filtering</td><td>External filter needed below Nyquist</td><td>Oversampling "makes anti-aliasing filter design easier" (SBAA147)</td><td>External filter needed</td></tr>
    <tr><td>Cost of more resolution</td><td>One more clock and capacitor per bit</td><td>Higher decimation ratio: more samples averaged, lower noise, lower output rate (SBAA147)</td><td>Comparator count doubles per bit: 1023 for 10 bits (Saxena)</td></tr>
    <tr><td>Best fit</td><td>A snapshot at a defined moment; multiplexed channels (SBAA147)</td><td>Slow signals where noise and resolution matter more than latency</td><td>Very high speed at low resolution</td></tr>
  </tbody>
</table>

<p>The flash column is from the <a href="https://www.eecis.udel.edu/~vsaxena/courses/ece614/Handouts/Flash%20ADCs.pdf">flash ADC course handout by Vishal Saxena (Boise State University)</a>, which also notes that the large comparators load the input with a large capacitance that is hard to drive. The comparator count is why flash resolution is expensive: a 12-bit flash would need 4,095 comparators (derived), while a 12-bit SAR needs one comparator and twelve clock cycles.</p>

<h2>The security angle: ADCs, supply monitoring and glitches</h2>

<p>The ADC sees the chip's supply, so it is tempting to use it as a glitch detector. The STM32F4 makes supply monitoring possible: RM0090 connects the internal reference VREFINT to ADC1_IN17, and the analog watchdog sets the AWD flag, with an optional interrupt, when a converted value falls outside thresholds programmed in ADC_HTR and ADC_LTR. Converting VREFINT against VDDA and watching the result is a reasonable way to detect a supply that is drifting or sagging over a longer period.</p>

<p>It is not a defence against <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching</a>. The ADC measures only during its sampling window; a glitch timed between samples is never seen. The on-chip brown-out reset is the purpose-built mechanism: DS8626 lists three selectable BOR thresholds, with falling-edge typicals of 2.19 V, 2.50 V and 2.83 V, set through option bytes. Enable the strictest level your supply allows, and pair it with the software countermeasures in the glitching guide.</p>

<p>Accurate ADC readings are also a test target in their own right. A <a href="/posts/hardware-in-the-loop-testing/">hardware-in-the-loop rig</a> that drives known voltages through the real source impedance into the real pin catches the short-sampling-time and reference-noise failures above before they show up as field data that is quietly wrong.</p>

<h2>Practical checklist for an MCU SAR ADC</h2>

<ul>
  <li>Compute the source impedance each channel presents, including dividers and filter resistors, and set that channel's sampling time from the datasheet formula. Do not leave every channel at the minimum.</li>
  <li>Decouple VREF+ and VDDA as the device's hardware note specifies, right at the pins. On packages where VREF+ = VDDA, treat the analog supply as the reference.</li>
  <li>Put a low-pass RC in front of any input that can carry content above half the sample rate, and recheck sampling time with its R and C included.</li>
  <li>Use DMA for multi-channel scans and handle OVR explicitly: reinitialise DMA, clear OVR, retrigger.</li>
  <li>Convert codes with VREF+/2<sup>N</sup> per LSB, and if VREF+ is not a precision reference, measure it (via VREFINT on parts that provide it) rather than assuming 3.3 V.</li>
  <li>Match the input range to the reference: AN2834 notes that a 0 V to 2.5 V signal on a 3.3 V reference leaves 992 codes unused.</li>
  <li>Rely on the brown-out reset, not the ADC, to catch fast supply faults.</li>
</ul>
`;
