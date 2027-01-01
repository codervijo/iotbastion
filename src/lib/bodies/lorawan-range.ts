// v3.C — LoRaWAN range from the link budget up.
// Primary keyword: "lorawan range". Secondaries: "lora range", "lorawan link budget",
// "lora sf7 vs sf12 range", "how far can lorawan reach".
// Sources fetched 2027-01-01: Semtech SX1276/77/78/79 datasheet Rev 7 (May 2020): §2.5.5
// Table 10 (RFS_L125_HF, RFS_L250_HF, RFS_L500_HF sensitivities), Table 14 (demodulator SNR),
// §3.4.2–3.4.3 (PA modes, +20 dBm limits), §4.1.1.7 (time-on-air formula); LoRa Alliance
// RP002-1.0.3 Regional Parameters (EU863-870 and US902-928 sections, ERP footnote);
// Recommendation ITU-R P.525-5 (11/2024) eq. (6); ITU-R P.526-16 (11/2025) §1, §2.1, §2.5,
// §4.1 eqs. (26), (31); ITU-R P.2109-2 (2023) eqs. (1)–(10), Table 1; ITU-R P.833-10 (2021) §2.1.
// All link budgets, distances, Fresnel radii, horizons, diffraction and building-entry losses
// and time-on-air values below are derived from those sourced formulas and figures with a
// script; none are measurements. No record-distance claims.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "lorawan-range",
  title: "LoRaWAN Range: Link Budget, SF7 vs SF12, Real Limits",
  excerpt:
    "LoRaWAN range worked from the link budget: SX1276 sensitivity per spreading factor, EU868 and US915 power limits, free-space loss, Fresnel zones and walls.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "How far can LoRaWAN reach?",
      a: "There is no single figure; range is whatever distance consumes the link budget. With the EU868 default of +16 dBm EIRP, a 0 dBi receive antenna and SX1276 sensitivity at 125 kHz, the budget is 139 dB at SF7 and 152 dB at SF12. Free-space loss alone would not use that up for hundreds of kilometres, but real links end much earlier at the radio horizon, at obstructions in the Fresnel zone, and at walls and vegetation. Antenna height and placement decide more of the answer than the radio does.",
    },
    {
      q: "Does SF12 really give more range than SF7?",
      a: "Yes, on the link budget: the SX1276 datasheet lists −136 dBm sensitivity at SF12 against −123 dBm at SF7 (125 kHz), 13 dB more, which in free space is about 4.5 times the distance. The cost is time on air: a 24-byte PHY payload takes about 62 ms at SF7 and about 1.48 s at SF12, so under a 1% duty cycle the minimum gap between uplinks grows from about 6 s to about 148 s, and energy per uplink grows with it.",
    },
    {
      q: "Why is my LoRaWAN range much shorter than advertised?",
      a: "Advertised figures usually assume clear line of sight with elevated antennas. Each obstruction in the first Fresnel zone costs diffraction loss (about 6 dB when an edge just touches the line of sight, per ITU-R P.526), buildings add entry loss (ITU-R P.2109 gives a median of about 14 dB for traditional and 31 dB for thermally-efficient buildings at 868 MHz, derived), and a poor or detuned antenna costs more. Every 6 dB lost halves the free-space distance.",
    },
    {
      q: "Is a higher gateway antenna better than more transmit power?",
      a: "Usually. Transmit power is capped by regulation (EU868 defaults to +16 dBm EIRP), while height both extends the radio horizon and lifts the path out of ground clutter and the Fresnel zone. With the ITU-R P.526 equivalent Earth radius of 8 500 km, the geometric horizon is about 5 km for an antenna 1.5 m up and about 22.6 km at 30 m (derived); no amount of power reaches beyond the horizon without diffraction loss.",
    },
    {
      q: "What is the difference between ERP and EIRP in LoRaWAN regional limits?",
      a: "EIRP is referenced to an isotropic antenna (dBi); ERP is referenced to a half-wave dipole (dBd). RP002 gives the conversion ERP = EIRP − 2.15 dB, so the EU868 default of +16 dBm EIRP is 13.85 dBm ERP, the familiar 14 dBm ERP figure. US902-928 limits are stated as conducted power (up to +30 dBm for frequency hopping) with antenna gain above 6 dBi subtracted.",
    },
  ],
};

export const body = `
<p><strong>LoRaWAN range is not a fixed distance: it is the distance at which path loss uses up the link budget, which is transmit power plus antenna gains minus the receiver's sensitivity.</strong> With the EU868 default of +16 dBm EIRP, a 0 dBi receive antenna and Semtech SX1276 sensitivity at 125 kHz, the budget is 139 dB at SF7 and 152 dB at SF12 (derived below). Free-space loss would not consume that for hundreds of kilometres, so real range is set by everything free space ignores: the radio horizon, obstructions in the Fresnel zone, building walls, vegetation and the antenna itself. Those are what this page quantifies.</p>

<p>LoRaWAN fundamentals (the network architecture, device classes, regional channel plans and the security model) are covered in <a href="/posts/what-is-lorawan/">what LoRaWAN is</a>. This page assumes them and works the range question from the physics up: sensitivity per spreading factor, regional power limits, the free-space formula, why the theoretical distance is fiction, what range costs in time on air, and three worked examples including a basement sensor that never joins.</p>

<h2>The link budget equation</h2>

<p>A link closes when the received power is at or above the receiver's sensitivity. In decibels:</p>

<pre><code>Received power (dBm) = P_TX (dBm) + G_TX (dBi) − L_cable − L_path (dB) + G_RX (dBi)
Link budget (dB)     = P_TX + G_TX + G_RX − L_cable − Sensitivity (dBm)
Link closes when     L_path ≤ Link budget (less whatever margin you reserve)</code></pre>

<p>Regional limits are usually stated as EIRP, which already includes the transmit antenna gain. Sensitivity is negative (in dBm), so subtracting it adds to the budget: a more sensitive receiver buys budget exactly as more power does. Everything on the path, including free-space spreading, diffraction over terrain, walls, foliage and fading, comes out of L_path.</p>

<h2>Receiver sensitivity per spreading factor</h2>

<p>LoRa trades data rate for sensitivity by spreading each symbol over more chips. The <a href="https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf">SX1276/77/78/79 datasheet (Rev 7)</a> lists the sensitivity in Table 10 for Band 1 (862–1020 MHz), "highest LNA gain, LnaBoost … using split Rx/Tx path", and the demodulator SNR each spreading factor tolerates in Table 14:</p>

<table>
<thead><tr><th>SF</th><th>Demodulator SNR</th><th>Sensitivity, 125 kHz</th><th>Sensitivity, 250 kHz</th><th>Sensitivity, 500 kHz</th></tr></thead>
<tbody>
<tr><td>7</td><td>−7.5 dB</td><td>−123 dBm</td><td>−120 dBm</td><td>−116 dBm</td></tr>
<tr><td>8</td><td>−10 dB</td><td>−126 dBm</td><td>−123 dBm</td><td>−119 dBm</td></tr>
<tr><td>9</td><td>−12.5 dB</td><td>−129 dBm</td><td>−125 dBm</td><td>−122 dBm</td></tr>
<tr><td>10</td><td>−15 dB</td><td>−132 dBm</td><td>−128 dBm</td><td>−125 dBm</td></tr>
<tr><td>11</td><td>−17.5 dB</td><td>−133 dBm</td><td>−130 dBm</td><td>−128 dBm</td></tr>
<tr><td>12</td><td>−20 dB</td><td>−136 dBm</td><td>−133 dBm</td><td>−130 dBm</td></tr>
</tbody>
</table>

<p>Two patterns fall out of the table. Each step up in spreading factor buys roughly 2.5 to 3 dB of sensitivity, because the demodulator tolerates 2.5 dB lower SNR per step. Halving the bandwidth buys roughly 3 dB. The "−148 dBm" headline on the datasheet's first page applies to the narrowest bandwidths, which the datasheet advises pairing with a TCXO and which LoRaWAN's common channel plans do not use. The datasheet's "168 dB maximum link budget" is that −148 dBm plus +20 dBm output, and is equally out of reach for a LoRaWAN uplink.</p>

<p>These are the SX1276's figures. Uplinks in a LoRaWAN network are received by a gateway's concentrator chip, which has its own datasheet sensitivity; substitute the gateway's figures when planning uplink coverage, and use the device radio's figures for downlinks.</p>

<h2>Regional transmit power limits</h2>

<p>The LoRa Alliance's <a href="https://lora-alliance.org/wp-content/uploads/2021/05/RP002-1.0.3-FINAL-1.pdf">RP002-1.0.3 Regional Parameters</a> set the power and duty-cycle frame for each region:</p>

<ul>
<li><strong>EU863-870.</strong> "By default, the Max EIRP is considered to be +16 dBm." RP002 defines ERP as EIRP − 2.15 dB, so that is 13.85 dBm ERP, the 14 dBm ERP figure often quoted. TXPower steps reduce it in 2 dB decrements. The three default channels (868.1, 868.3, 868.5 MHz) carry a duty cycle below 1%, and data rates run from DR0 (SF12/125 kHz) to DR5 (SF7/125 kHz).</li>
<li><strong>US902-928.</strong> Frequency-hopping operation allows "a measured conducted power level no greater than +30 dBm, for a period of no more than 400 msec and over at least 50 channels"; antennas with more than +6 dBi directional gain must reduce conducted power by the excess. Consistent with that 400 ms dwell limit, US915 uplinks at 125 kHz stop at DR0 = SF10; SF11 and SF12 appear only at 500 kHz, for downlinks.</li>
</ul>

<p>The radio has its own ceiling. The SX1276's PA_BOOST output "permits continuous operation at up to +17 dBm and duty cycled operation at up to +20dBm", and the datasheet limits +20 dBm operation to a 1% transmit duty cycle with a maximum VSWR of 3:1 at the antenna port. A US915 end device on an SX1276 therefore works with 20 dBm at most, well under the regulatory +30 dBm.</p>

<h2>Link budget per spreading factor</h2>

<p>Derived from the sensitivities above, with no cable loss and a 0 dBi antenna at the receiver. The EU868 column uses the +16 dBm EIRP default; the US915 column assumes an SX1276 at +20 dBm into a 0 dBi antenna.</p>

<table>
<thead><tr><th>SF (125 kHz)</th><th>EU868 link budget</th><th>US915 link budget</th></tr></thead>
<tbody>
<tr><td>7</td><td>139 dB</td><td>143 dB</td></tr>
<tr><td>8</td><td>142 dB</td><td>146 dB</td></tr>
<tr><td>9</td><td>145 dB</td><td>149 dB</td></tr>
<tr><td>10</td><td>148 dB</td><td>152 dB (US DR0, the lowest uplink rate)</td></tr>
<tr><td>11</td><td>149 dB</td><td>not an uplink rate at 125 kHz</td></tr>
<tr><td>12</td><td>152 dB</td><td>not an uplink rate at 125 kHz</td></tr>
</tbody>
</table>

<p>Going from SF7 to SF12 in EU868 adds 13 dB. A gateway antenna with gain adds its gain in dBi to every row; a lossy cable or connector subtracts.</p>

<h2>Free-space distance, and why it is fiction</h2>

<p><a href="https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.525-5-202411-I!!PDF-E.pdf">Recommendation ITU-R P.525-5</a> gives the free-space basic transmission loss as</p>

<pre><code>L_bf = 32.4 + 20 log10(f) + 20 log10(d)   dB      f in MHz, d in km       (eq. 6)</code></pre>

<p>At 868 MHz the frequency term is 58.8 dB, so 1 km costs 91.2 dB, 2 km costs 97.2 dB and 5 km costs 105.1 dB. Solving for the distance at which free-space loss alone equals the budget gives about 246 km at SF7 and about 1,100 km at SF12 for EU868 (derived). Two consequences of the formula are useful on their own: every 6 dB of budget doubles the free-space distance, and the 13 dB from SF7 to SF12 multiplies it by about 4.5.</p>

<p>Those distances are fiction because free space assumes nothing between the antennas and no Earth underneath. Three things intervene long before:</p>

<ul>
<li><strong>The radio horizon.</strong> <a href="https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.526-16-202511-I!!PDF-E.pdf">ITU-R P.526-16</a> says that "if no other information is available, an equivalent Earth radius of 8 500 km may be taken as a basis" to account for atmospheric refraction. The geometric horizon distance for an antenna at height h over a smooth sphere of radius R is √(2Rh). That gives about 5.0 km for a device 1.5 m up, 7.1 km at 3 m, 13.0 km at 10 m and 22.6 km at 30 m (derived). A link's horizon-limited reach is the sum of both ends' horizons: a 1.5 m sensor and a 30 m gateway have about 27.6 km over smooth ground, before terrain or buildings.</li>
<li><strong>Fresnel-zone obstruction and diffraction.</strong> Covered next; this is what limits most links well inside the horizon.</li>
<li><strong>Entry and clutter losses.</strong> Walls, floors and vegetation, covered after that.</li>
</ul>

<h2>What actually consumes the budget</h2>

<h3>Fresnel-zone clearance</h3>

<p>Line of sight is not enough. P.526 states that "as a practical rule, propagation is assumed to occur in line-of-sight (LoS), i.e. with negligible diffraction phenomena if there is no obstacle within the first Fresnel ellipsoid", and gives its radius in practical units (eq. 3) as</p>

<pre><code>R1 = 550 × √( d1 × d2 / ((d1 + d2) × f) )   metres      d1, d2 in km, f in MHz</code></pre>

<p>At the midpoint of an 868 MHz path that is (derived):</p>

<table>
<thead><tr><th>Path length</th><th>First Fresnel radius at midpoint</th><th>0.6 × R1</th></tr></thead>
<tbody>
<tr><td>2 km</td><td>13.2 m</td><td>7.9 m</td></tr>
<tr><td>5 km</td><td>20.9 m</td><td>12.5 m</td></tr>
<tr><td>10 km</td><td>29.5 m</td><td>17.7 m</td></tr>
<tr><td>15 km</td><td>36.2 m</td><td>21.7 m</td></tr>
</tbody>
</table>

<p>At sub-GHz frequencies the Fresnel zone is large: a 10 km path needs tens of metres of clearance around the straight line, which a sensor at 1.5 m above ground and a gateway on a modest mast cannot have over anything but open water or flat fields. P.526 uses 0.6 of the first Fresnel zone radius as the clearance criterion for an isolated obstacle (§2.5).</p>

<h3>Diffraction loss over an obstacle</h3>

<p>When something does intrude, P.526 §4.1 models it as a knife edge. The geometry collapses into one parameter, ν, which is zero when the obstacle's tip just touches the line of sight and positive when it blocks it; the loss is</p>

<pre><code>J(ν) = 6.9 + 20 log10( √((ν − 0.1)² + 1) + ν − 0.1 )   dB      for ν > −0.78   (eq. 31)</code></pre>

<p>Combining eq. (26) with the Fresnel radius of eq. (2), ν = √2 × h / R1 for an obstacle of height h relative to the line of sight, so clearance of 0.6 R1 is ν ≈ −0.85, below the −0.78 threshold where the loss is taken as zero. An edge grazing the line of sight (ν = 0) costs about 6.0 dB; ν = 1 costs 13.9 dB; ν = 2 costs 19.0 dB (derived). A single hill, roof line or row of buildings can therefore take a fifth or more of the SF7 budget, and the 6 dB at grazing alone halves the free-space distance.</p>

<h3>Building entry loss</h3>

<p><a href="https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.2109-2-202308-I!!PDF-E.pdf">ITU-R P.2109-2</a> models building entry loss statistically for two building classes, "traditional" and "thermally-efficient" (metallised glass, foil-backed panels), because measurements show the latter have "significantly higher" loss. Evaluating its equations (1)–(10) with the Table 1 coefficients at 0.868 GHz and horizontal incidence gives (derived):</p>

<table>
<thead><tr><th>Building class</th><th>Median loss (50%)</th><th>Loss not exceeded at 90% of locations</th></tr></thead>
<tbody>
<tr><td>Traditional</td><td>14.2 dB</td><td>25.0 dB</td></tr>
<tr><td>Thermally-efficient</td><td>31.2 dB</td><td>46.6 dB</td></tr>
</tbody>
</table>

<p>The model adds 0.212 dB per degree of elevation at the façade and is defined for entry into the building from outside; it does not model below-ground floors, so for a basement these figures are a lower bound.</p>

<h3>Vegetation</h3>

<p><a href="https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.833-10-202109-I!!PDF-E.pdf">ITU-R P.833-10</a> models the excess loss for a terminal within woodland as A_ev = A_m[1 − exp(−dγ/A_m)], where γ is the specific attenuation (dB/m) and A_m the maximum attenuation, and stresses that vegetation loss "varies widely due to the irregular nature of the medium". Two points from it matter for LoRaWAN planning: at around 1 GHz, trees in leaf attenuate about 20% more (dB/m) than leafless trees, so a link planned in winter can degrade in summer; and wind-driven foliage movement adds variation on top.</p>

<h3>The antenna</h3>

<p>The antenna is in the budget twice, as gain and as match. An antenna tuned for another band, detuned by a plastic enclosure or a nearby battery, or mounted inside a metal housing, loses both. Mismatch loss follows from the VSWR: at 2:1 it is about 0.5 dB, at 3:1 about 1.25 dB (derived from the reflection coefficient, |Γ| = (VSWR − 1)/(VSWR + 1)). The pattern and efficiency loss of a compromised antenna is usually larger than the mismatch loss itself and can only be established by measurement, but 3:1 is also the SX1276's stated VSWR limit for +20 dBm operation.</p>

<h2>What range costs: time on air and duty cycle</h2>

<p>Higher spreading factors buy range by sending each symbol for longer. The SX1276 time-on-air formula (§4.1.1.7) with LoRaWAN's usual PHY settings (8-symbol preamble, explicit header, coding rate 4/5, CRC on, and LowDataRateOptimize, which the datasheet mandates "when the symbol duration exceeds 16ms") gives, for a 24-byte PHY payload at 125 kHz (derived):</p>

<table>
<thead><tr><th></th><th>SF7</th><th>SF12</th></tr></thead>
<tbody>
<tr><td>Symbol time</td><td>1.024 ms</td><td>32.768 ms</td></tr>
<tr><td>Time on air</td><td>61.7 ms</td><td>1,482.8 ms</td></tr>
<tr><td>Minimum gap between uplinks at 1% duty cycle</td><td>6.2 s</td><td>148.3 s</td></tr>
<tr><td>EU868 link budget</td><td>139 dB</td><td>152 dB</td></tr>
</tbody>
</table>

<p>SF12 costs 24 times the airtime for 13 dB, and the radio's transmit energy per uplink scales with airtime. It also occupies the channel for longer, raising the chance of collision with other devices. This is why LoRaWAN networks use adaptive data rate to push devices to the lowest spreading factor their link supports; the mechanics, and the duty-cycle rules, are in <a href="/posts/what-is-lorawan/">what LoRaWAN is</a>. Range bought with spreading factor is paid for in battery life and network capacity.</p>

<h2>Worked examples</h2>

<h3>1. SF7 vs SF12 over 5 km with a ridge in the way</h3>

<p>EU868, device at +16 dBm EIRP, gateway antenna 0 dBi for simplicity. Free-space loss at 5 km is 105.1 dB, so in free space the SF7 margin is 139 − 105.1 = 33.9 dB and the SF12 margin is 46.9 dB. Add a ridge whose crest blocks the line of sight at ν = 1: 13.9 dB of diffraction loss. SF7 is left with 20.0 dB and SF12 with 33.0 dB. <strong>Conclusion:</strong> on paper SF7 closes, and the remaining 20 dB is what must absorb fading, body and enclosure effects and interference. Whether that is enough is a question for site measurement, not the formula; but the arithmetic shows that SF12 is not needed here, and using it would cost 24 times the airtime. A gateway mast tall enough to clear the ridge is worth more than the spreading factor.</p>

<h3>2. Failure case: the basement meter that never joins</h3>

<p>A water-meter sensor sits in the basement of a modern office building 2 km from a rooftop gateway. Free-space loss is 97.2 dB, so at SF7 the margin before the building is 41.8 dB. The P.2109 entry loss for a thermally-efficient building, derived above, is 31.2 dB at the median and 46.6 dB at the 90th percentile, and that is for entry at ground level, before the basement's floor slab and surrounding soil, which the model does not cover. At SF7 the margin is 10.6 dB at the median location and −4.8 dB at the 90th percentile, already negative. At SF12 the 90th-percentile margin is 8.2 dB, still before the below-grade loss.</p>

<p>What happens in the field: join requests fail at the faster data rates; a device that steps down to slower data rates may eventually join, and adaptive data rate then leaves it at SF12 with 1.48 s uplinks and a 148 s minimum gap under the 1% duty cycle, draining the battery at many times the planned rate. <strong>Conclusion:</strong> no spreading factor fixes an underground installation reliably. Move the antenna above grade on a cable (and count the cable loss), install a gateway inside the building, or choose a different technology for that location. Survey before committing a deployment of basement devices.</p>

<h3>3. Failure case: the antenna that was never matched</h3>

<p>A product designed for US915 is re-released for EU868 with a firmware change only. The PCB antenna and its matching network stay tuned for 915 MHz, and the enclosure is a new, thicker plastic. The radio reports the expected output power at its pin, and bench tests at a few metres pass. In the field, range falls well short of the EU link-budget calculation. Each 6 dB lost in the antenna halves the free-space distance, and the loss hides because the configured output power describes the radio's pin, not what the antenna radiates. <strong>Conclusion:</strong> retune the matching network for the new band inside the final enclosure and measure radiated performance; a VSWR within the SX1276's 3:1 limit protects the PA but says little about radiated efficiency.</p>

<h2>Security: range works for attackers too</h2>

<p>Radio links are reciprocal. The budget that lets a sensor reach a gateway 5 km away also lets an attacker's receiver 5 km away record its frames, and lets an attacker's transmitter at a similar distance reach the gateway or the device. A longer-range design therefore enlarges the area from which someone can jam a channel, capture traffic for analysis or attempt replays. LoRaWAN's frame counters and MIC are what stop replayed frames being accepted; a device or network server configured to relax counter checks loses that protection at whatever range the link reaches. Jamming cannot be prevented by cryptography at all, so a device whose function matters should detect and report loss of link rather than fail silently.</p>

<p>These belong in the threat model with the radio's range as an input; <a href="/posts/stride-threat-model-embedded/">STRIDE for embedded devices</a> gives a method. For radio equipment placed on the EU market, the <a href="/posts/en-18031-red-cybersecurity-firmware/">EN 18031 guide</a> covers the Radio Equipment Directive cybersecurity requirements that apply to it.</p>

<h2>Practical guidance</h2>

<ul>
<li><strong>Work the budget per link, not per product.</strong> Start with EIRP, gateway antenna gain, cable loss and the receiver's datasheet sensitivity; subtract free-space loss; then subtract diffraction, building entry and vegetation losses for the actual path. What remains is margin.</li>
<li><strong>Check the Fresnel zone, not just the sight line.</strong> At 868 MHz over 10 km the midpoint radius is about 30 m; height at the gateway is the cheapest way to buy clearance and horizon.</li>
<li><strong>Use the right receiver figures.</strong> The SX1276 table is for an SX1276. Use the gateway concentrator's datasheet for uplinks.</li>
<li><strong>Treat SF12 as a reserve, not a plan.</strong> Design so devices close at a mid spreading factor with margin; ADR can then adapt to fading without a large share of the fleet sitting at SF12.</li>
<li><strong>Tune and test the antenna in the final enclosure</strong> and in the band the product ships for.</li>
<li><strong>Treat record distances as exceptional.</strong> Any headline distance is a best-case line-of-sight result; the horizon and Fresnel arithmetic above shows why a sensor near ground level will not reproduce it.</li>
<li><strong>Plan for loss of link.</strong> A device should report when it stops hearing the network, because jamming and obstruction look identical from the inside.</li>
</ul>

<p>For the choice of microcontroller behind the radio, including parts with an integrated sub-GHz radio, see <a href="/posts/stm32-vs-esp32/">STM32 vs ESP32</a>.</p>
`;
