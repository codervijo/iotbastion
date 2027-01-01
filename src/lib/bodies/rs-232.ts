// v3.C — fundamentals: RS-232 electrical layer. Primary keyword: "rs232". Secondaries: "rs-232".
// Sources fetched 2027-01-01: TI SLLA037A "Interface Circuits for TIA/EIA-232-F" (electrical
// spec, line length, DB9S pinout and signal functions, Figure 7 null modem); TI MAX3232 data
// sheet SLLS410O; ST DS8626 Rev 12 (STM32F405/407 absolute maximum ratings); Linux kernel
// usb-serial documentation; CISA ICS advisory ICSA-22-333-04 (Moxa UC series, CVE-2023-1257);
// Moxa UC-8100 series datasheet v1.4.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "rs-232",
  title: "RS232 Explained: Voltage Levels, DB9 Pinout, MAX3232",
  excerpt:
    "RS-232 at the wire: ±5–15 V inverted levels, DB9 DTE/DCE pinout, null modem wiring, MAX3232 level shifting, cable limits and why it kills 3.3 V GPIO.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Can I connect RS-232 directly to a microcontroller pin?",
      a: "No. An RS-232 driver swings to between −5 V and −15 V for a 1 and +5 V to +15 V for a 0. A 3.3 V STM32F405 pin is rated for VSS − 0.3 V at the bottom and, even on five-volt-tolerant pins, VDD + 4 V at the top. The idle level alone is below the negative limit. Use a transceiver such as the MAX3232 between the two.",
    },
    {
      q: "What is the difference between a straight-through and a null-modem cable?",
      a: "A straight cable connects pin n to pin n and is for DTE-to-DCE links, such as a PC to a modem. A null-modem cable crosses transmit and receive (pin 3 to pin 2 both ways) and the handshake lines, for linking two DTEs, such as two PCs. Using the wrong one puts two transmitters on the same wire and nothing is received.",
    },
    {
      q: "How long can an RS-232 cable be?",
      a: "The standard limits load capacitance to 2500 pF rather than length. TI's SLLA037A says this 'equates to about 15 to 20 meters of line length, depending on cable capacitance', and that at higher data rates line length 'usually is limited to around 3 meters'. Divide about 2480 pF by your cable's capacitance per metre to get your own figure.",
    },
    {
      q: "What is the maximum RS-232 baud rate?",
      a: "TIA/EIA-232-F specifies up to 20 kbit/s. Drivers routinely go faster over short cables: TI notes the 30 V/µs slew limit allows about 200 kbit/s in theory, around 120 kbit/s in practice, and the MAX3232 is specified for 250 kbit/s typical (150 kbit/s minimum) into 3 kΩ and 1000 pF.",
    },
    {
      q: "Is a USB serial adapter RS-232?",
      a: "Only if it has an RS-232 transceiver. The USB bridge chip is the UART; RS-232 levels need a transceiver after it. An adapter with a DB9 connector includes one, while a cable or breakout meant for logic-level debug headers does not. Check which you have before connecting it to anything.",
    },
    {
      q: "Is RS-232 secure?",
      a: "RS-232 has no security of its own; it is voltage levels and connectors. Whatever listens on the port — a bootloader, a shell, a configuration menu — decides what a person with a cable can do. CISA's advisory ICSA-22-333-04 describes Moxa UC-series gateways where physical access to the console port allowed taking full control of the device.",
    },
  ],
};

export const body = `
<p><strong>RS-232 (today TIA/EIA-232-F) is the electrical and connector standard for the classic serial port: it defines voltage levels, pinout and handshake lines, not the byte framing.</strong> A driver sends a logic 1 ("mark") as −5 V to −15 V and a logic 0 ("space") as +5 V to +15 V; a receiver accepts anything beyond ±3 V. The idle line is negative, so RS-232 is inverted relative to a microcontroller's UART pin, and it swings far beyond any MCU's supply. A transceiver such as the MAX3232 sits between the two.</p>

<p>The bytes on an RS-232 line are UART frames — start bit, data bits, optional parity, stop bits — and those are explained in <a href="/posts/uart-explained/">UART explained</a>. This page covers the layer below: the levels and why they are what they are, the DB9 pinout from the DTE and DCE side, straight and null-modem cables, the handshake lines, cable length and speed as the standard states them, level shifting with a MAX3232, and what happens to a 3.3 V GPIO wired straight to a serial port. How it compares with RS-485 is covered on its own page (<em>RS-232 vs RS-485</em>).</p>

<h2>Where RS-232 comes from</h2>

<p>TI's design note <a href="https://www.ti.com/lit/an/slla037a/slla037a.pdf">SLLA037A, Interface Circuits for TIA/EIA-232-F</a>, gives the history: the EIA introduced the standard in 1962 "to standardize the interface between DTE and Data Communication Equipment (DCE)". <strong>DTE</strong> (data terminal equipment) is the computer or terminal; <strong>DCE</strong> was originally the modem. RS-232-C (1969) was superseded by EIA-232-D (1986), then TIA/EIA-232-E, and the current revision TIA/EIA-232-F "does not have any technical changes that will create compatibility problems with equipment conforming to previous revisions", aligning it with ITU-T V.24, V.28 and ISO/IEC 2110. "RS-232", "EIA-232" and "232" refer to the same family.</p>

<p>The standard covers electrical and signal characteristics, the mechanical interface (a 25-pin D connector in the standard itself), and the functional description of each interchange circuit. DTE and DCE matter because every pin name is written from the DTE's point of view: "Transmit Data" is the line the DTE transmits on and the DCE receives on.</p>

<h2>Voltage levels: inverted, bipolar, with a dead band</h2>

<p>SLLA037A's electrical specification:</p>

<table>
  <thead><tr><th>Parameter</th><th>TIA/EIA-232-F value</th></tr></thead>
  <tbody>
    <tr><td>Driver output, logic 0 (space)</td><td>+5 V to +15 V</td></tr>
    <tr><td>Driver output, logic 1 (mark)</td><td>−5 V to −15 V</td></tr>
    <tr><td>Receiver input read as 0</td><td>+3 V to +15 V</td></tr>
    <tr><td>Receiver input read as 1</td><td>−3 V to −15 V</td></tr>
    <tr><td>Transition region (undefined)</td><td>−3 V to +3 V</td></tr>
    <tr><td>Maximum at connector pins</td><td>±25 V</td></tr>
    <tr><td>Receiver input impedance (line load)</td><td>3 kΩ to 7 kΩ</td></tr>
    <tr><td>Driver power-off impedance</td><td>&gt; 300 Ω</td></tr>
    <tr><td>Load capacitance, including receiver input</td><td>&lt; 2500 pF</td></tr>
    <tr><td>Driver slew rate</td><td>30 V/µs max</td></tr>
  </tbody>
</table>

<p>The ±5 V driver minimum against the ±3 V receiver threshold "effectively gives a 2-V minimum noise margin". The note also requires that "All pins must be able to withstand a short circuit to any other pin without sustaining permanent damage" — which is why the wrong cable is usually harmless to RS-232 parts, and why an MCU pin is not an RS-232 part.</p>

<p>Two consequences for embedded work:</p>

<ul>
  <li><strong>Polarity is inverted.</strong> A UART pin idles high; an RS-232 transmit line idles at mark, a negative voltage. The transceiver inverts in both directions: in the MAX3232 function tables, a high DIN gives a low DOUT, and a low RIN gives a high ROUT.</li>
  <li><strong>0 V is not a valid level.</strong> An unpowered or disconnected driver sits inside the ±3 V dead band, and a 0–3.3 V logic signal only reaches the "space" threshold at its top. A logic-level TX wired to an RS-232 receiver sends space (valid) for high and an undefined level for low — sometimes it works on the bench, which is worse than failing outright.</li>
</ul>

<p>The slew-rate limit exists for crosstalk: "The faster the transition edge, the greater the amount of crosstalk" between conductors in a multicore cable. Together with the single shared ground, it is what keeps RS-232 slow and short.</p>

<h2>The DB9 connector: DTE pinout, DCE pinout</h2>

<p>The standard specifies a 25-pin connector, but as SLLA037A notes, PCs adopted a 9-pin D connector (DB9S, also called DE-9), with the handshaking lines "reduced accordingly, but still are sufficient for most applications". On both sizes, "the DCE connector is male for the connector housing and female for the connection pins", and the DTE connector "is a female housing with male connection pins".</p>

<table>
  <thead><tr><th>Pin</th><th>Signal</th><th>Name</th><th>Direction at the DTE (PC)</th><th>Direction at the DCE</th></tr></thead>
  <tbody>
    <tr><td>1</td><td>DCD</td><td>Data Carrier Detect</td><td>Input</td><td>Output</td></tr>
    <tr><td>2</td><td>RD (RxD)</td><td>Receive Data</td><td>Input</td><td>Output</td></tr>
    <tr><td>3</td><td>TD (TxD)</td><td>Transmit Data</td><td>Output</td><td>Input</td></tr>
    <tr><td>4</td><td>DTR</td><td>Data Terminal Ready</td><td>Output</td><td>Input</td></tr>
    <tr><td>5</td><td>GND</td><td>Signal ground</td><td>—</td><td>—</td></tr>
    <tr><td>6</td><td>DSR</td><td>Data Set Ready</td><td>Input</td><td>Output</td></tr>
    <tr><td>7</td><td>RTS</td><td>Request To Send</td><td>Output</td><td>Input</td></tr>
    <tr><td>8</td><td>CTS</td><td>Clear To Send</td><td>Input</td><td>Output</td></tr>
    <tr><td>9</td><td>RI</td><td>Ring Indicator</td><td>Input</td><td>Output</td></tr>
  </tbody>
</table>

<p>Pin numbers and names are from SLLA037A's Figures 6 and 7; the DTE directions follow its statement that the "DB9S DTE interface has three transmit lines and five receive lines" (TD, RTS and DTR out, the rest in), and the DCE column is the same pins seen from the other end. Signal ground on pin 5 "is separate from the protective ground", which is bonded to the equipment frame so that static discharges go to ground "without affecting the signal lines".</p>

<h2>Handshake lines: what each one means</h2>

<p>SLLA037A describes each DB9 signal in its original modem role:</p>

<ul>
  <li><strong>DTR</strong> (DTE → DCE): the DTE is "ready to receive or transmit data". "DTE must be On before the DCE can turn on the DSR."</li>
  <li><strong>DSR</strong> (DCE → DTE): the DCE "is connected to the line".</li>
  <li><strong>RTS</strong> (DTE → DCE): the DTE is ready to transmit; after some delay the DCE answers with CTS. When the DTE finishes, it drops RTS, and the DCE drops CTS once all data has been received.</li>
  <li><strong>CTS</strong> (DCE → DTE): the DCE "is ready to receive data", turned on in response to RTS, DSR and DTR.</li>
  <li><strong>DCD</strong> (DCE → DTE): the DCE is receiving a valid carrier from the remote modem.</li>
  <li><strong>RI</strong> (DCE → DTE): ringing is being received; "used primarily in autoanswer systems".</li>
</ul>

<p>Modern links between two pieces of equipment rarely involve a modem, so these lines are either repurposed as RTS/CTS hardware flow control — covered with XON/XOFF in <a href="/posts/uart-explained/">the UART page</a> — or ignored. The note observes that "not all equipment uses every pin": a serial mouse could use as few as four lines (signal ground, RI, TD and RD), and most equipment uses at least RTS, DTR, TD, RD, CTS and DSR. An embedded console typically uses three: TD, RD and GND.</p>

<h2>Straight-through and null-modem cables</h2>

<p>A straight-through cable (pin n to pin n) joins a DTE to a DCE: the DTE's TD on pin 3 reaches the DCE's TD input on pin 3. Joining two DTEs — two PCs, or a PC and a board wired as a DTE — needs a <strong>null modem</strong>, which SLLA037A describes as the means of "communication between DTEs". Its Figure 7 wires a full DB9 null modem as:</p>

<ul>
  <li>TD (3) on each side to RD (2) on the other;</li>
  <li>DTR (4) on each side to DSR (6) on the other;</li>
  <li>RTS (7) looped to its own CTS (8) on each side, and also taken to DCD (1) on the other side — "The null modem feeds back the RTS signal to the CTS line on each interface";</li>
  <li>GND (5) to GND (5); RI (9) unconnected.</li>
</ul>

<p>A three-wire null modem (2–3, 3–2, 5–5) is enough when neither side uses hardware handshaking.</p>

<h2>Cable length and speed, as the standard states them</h2>

<p>RS-232 does not specify a maximum length. SLLA037A: the original RS-232-C figure of 15 m was revised and "is now specified more correctly as a maximum capacitive load of 2500 pF. This equates to about 15 to 20 meters of line length, depending on cable capacitance." The standard's data-rate limit is <strong>20 kbit/s</strong>, with the transition through the ±3 V region limited to 4% of a bit time. Extrapolating the 4% rule with the 30 V/µs slew limit gives 200 kbit/s; "in practice, this is limited to around 120 kbit/s", and at higher rates "the line length usually is limited to around 3 meters".</p>

<p><strong>Length from capacitance, derived.</strong> Subtracting a 20 pF receiver input leaves 2480 pF for the cable. Maximum length = 2480 pF ÷ cable capacitance per metre (signal to everything else). SLLA037A suggests about 100 pF/m mutual capacitance for standard cable plus stray capacitance that, for shielded cable, "typically is double the mutual capacitance" — 300 pF/m, or about 8 m. The note's own prose and figure quote different lengths (20 m and 10 m shielded) from different per-metre assumptions, which is the point: use the figure from your cable's data sheet, not a rule of thumb.</p>

<p><strong>Speed from capacitance, derived.</strong> SLLA037A approximates the transition time of a typical driver (20 mA short-circuit current) into a 5 kΩ receiver as t<sub>t</sub> ≈ 300 × C<sub>l</sub> seconds. Combining that with the 4% rule:</p>

<ul>
  <li>At 115,200 bit/s, a bit is 8.68 µs, so t<sub>t</sub> must stay below 347 ns, which limits C<sub>l</sub> to about 1.16 nF — a few metres of cable. The MAX3232's data-rate specification is given at a 1000 pF load.</li>
  <li>At the full 2500 pF, t<sub>t</sub> ≈ 750 ns, so a bit must be at least 18.75 µs: about 53 kbit/s under the 4% rule with that driver.</li>
</ul>

<h2>Level shifting: the MAX3232</h2>

<p>An MCU cannot produce ±5 V from a 3.3 V supply, so RS-232 transceivers generate the rails themselves. TI's <a href="https://www.ti.com/lit/ds/symlink/max3232.pdf">MAX3232 data sheet</a> (SLLS410O) describes two drivers, two receivers and "a dual charge-pump circuit", which "increases, inverts, and regulates voltage at V+ and V- pins" from "a single 3-V to 5.5-V supply" with four external capacitors. Figures that matter for a design:</p>

<ul>
  <li>Capacitors: 0.1 µF for C1–C4 at 3.3 V ± 0.3 V; C1 = 0.047 µF and C2–C4 = 0.33 µF at 5 V ± 0.5 V.</li>
  <li>Driver output: at least ±5 V into 3 kΩ (typical ±5.4 V) — exactly the standard's minimum.</li>
  <li>Driver logic input: V<sub>IH</sub> 2 V at 3.3 V supply, and it "Accepts 5-V logic input with 3.3-V supply".</li>
  <li>Receiver input: rated −25 V to +25 V, with an internal 3–7 kΩ load (typical 5 kΩ). Thresholds are 1.5/2.4 V rising and 0.6/1.2 V falling at 3.3 V, with 0.3 V typical hysteresis; an open input gives a high ROUT, the idle state.</li>
  <li>Receiver output: V<sub>OH</sub> at least V<sub>CC</sub> − 0.6 V, so at 3.3 V it drives an MCU input directly.</li>
  <li>Speed: 250 kbit/s typical, 150 kbit/s minimum, into 3 kΩ and 1000 pF; slew rate up to 30 V/µs.</li>
  <li>Robustness: ±15 kV HBM ESD on RIN, DOUT and GND; "When MAX3232 is unpowered, it can be safely connected to an active remote RS232 device."</li>
</ul>

<h3>Worked example 1: MCU UART to a PC's DB9 port via a MAX3232</h3>

<p>Goal: a 3.3 V board's UART reachable from a PC's serial port with an ordinary straight cable. The PC is a DTE, so the board presents a DCE-style connector:</p>

<ol>
  <li>MAX3232 at V<sub>CC</sub> = 3.3 V with four 0.1 µF capacitors on C1±, C2±, V+ and V−, plus supply decoupling.</li>
  <li>MCU TX → DIN1 (pin 11). DOUT1 (pin 14) → DB9 pin 2 (RD — the line the PC receives on).</li>
  <li>DB9 pin 3 (TD — the PC's transmit) → RIN1 (pin 13). ROUT1 (pin 12) → MCU RX.</li>
  <li>DB9 pin 5 → board ground.</li>
  <li>Handshake: if the terminal program has hardware flow control off, leave 1, 4, 6, 7, 8 and 9 unconnected. If the host insists on CTS/DSR, use the second driver to assert CTS from an MCU pin, or tie them as in the null-modem loopback above.</li>
</ol>

<p>Check on a meter before connecting the PC: with the MCU idle (TX high), DB9 pin 2 should sit at about −5 V or below — a mark. If it sits at a positive voltage, the MCU's TX is low or the driver input is miswired. Had the board been wired with TX on pin 3 (a DTE-style board), the PC would need a null-modem cable instead.</p>

<h2>USB-to-serial adapters</h2>

<p>Most PCs no longer have a DB9 port, so the PC end is a USB adapter. Linux drives them through its <a href="https://www.kernel.org/doc/html/latest/usb/usb-serial.html">usb-serial</a> subsystem, which presents them as <code>/dev/ttyUSB0</code> and up; the kernel documentation lists drivers for adapters built on chips such as the Prolific PL2303 and the WCH CH341, which it calls a "USB-RS232 Converter". The bridge chip plays the role of the UART — the "asynchronous communication controller" in the MAX3232 data sheet's description of where a transceiver sits. Whether the connector end is RS-232 depends on whether the adapter adds a transceiver: one with a DB9 plug does; a cable or breakout meant for logic-level debug headers does not. Confusing the two is an easy way to put RS-232 levels on a logic pin, or logic levels on an RS-232 port that then receives nothing reliable.</p>

<h2>Worked example 2 (failure): RS-232 wired straight to a 3.3 V GPIO</h2>

<p>A PC or industrial controller's RS-232 TD is wired directly to an STM32F405's USART RX pin, powered at 3.3 V. ST's data sheet <a href="https://www.st.com/resource/en/datasheet/stm32f405rg.pdf">DS8626</a> (Rev 12) gives the absolute maximum input voltage as V<sub>SS</sub> − 0.3 V to V<sub>DD</sub> + 4 V on five-volt-tolerant pins and V<sub>SS</sub> − 0.3 V to 4.0 V on other pins, with injected current limited to −5 mA (negative only) on five-volt-tolerant pins.</p>

<ul>
  <li><strong>Idle:</strong> the driver holds mark, −5 V to −15 V. That is below −0.3 V from the moment the cable is plugged in, and it stays there whenever the line is idle.</li>
  <li><strong>Space:</strong> +5 V to +15 V. On a 3.3 V supply the five-volt-tolerant limit is 7.3 V, so anything from a driver above that exceeds it; on a non-tolerant pin anything over 4.0 V does.</li>
  <li><strong>Current:</strong> a voltage below V<sub>SS</sub> injects current out of the pin, and the data sheet caps that at 5 mA. SLLA037A's typical RS-232 driver has a 20 mA short-circuit current, so nothing in the link keeps the injection inside the limit.</li>
</ul>

<p>Even if the pin survived, the logic is inverted: the idle line reads as a continuous low, so the UART sees a break condition and no valid frames. The fix is a transceiver. A resistor and clamp diodes can protect a pin, but they do not fix the polarity or the dead-band problem in the other direction.</p>

<h2>Worked example 3 (failure): straight vs null-modem swap</h2>

<p>Two DTEs — a laptop's USB-RS232 adapter and a device whose DB9 is wired as a DTE — are joined with a straight cable. Each side's TD on pin 3 drives the other's TD on pin 3; both RDs on pin 2 are inputs connected to each other with no driver. Result: silence in both directions, or garbage if the two drivers fight during traffic. Because "All pins must be able to withstand a short circuit to any other pin without sustaining permanent damage", neither side is usually harmed, which is why this fault can persist for hours.</p>

<p>Diagnosis with a meter at each end with the cable unplugged: on a DTE, pin 3 sits negative (the transmitter idling at mark) and pin 2 sits near 0 V (a receiver's 3–7 kΩ load). On a DCE it is the other way round. If both ends show the negative voltage on pin 3, use a null modem — or the reverse if both show it on pin 2.</p>

<h2>Security: RS-232 console ports on industrial equipment</h2>

<p>RS-232 itself has no authentication, encryption or integrity check; it is voltages and pins. Anything listening on the port — a bootloader prompt, a root shell, a configuration menu — is reachable by whoever can plug in a cable. The same exposures described for logic-level debug UARTs in <a href="/posts/uart-explained/">UART explained</a> — interruptible bootloaders, login-free shells, flash dumps — apply to an RS-232 console, with the difference that an RS-232 console is often a connector on the outside of the enclosure rather than pads inside it.</p>

<p>A documented case: CISA advisory <a href="https://www.cisa.gov/news-events/ics-advisories/icsa-22-333-04">ICSA-22-333-04</a> (first published 29 November 2022) covers Moxa UC-series industrial IoT gateways, CVE-2023-1257, classed as CWE-1263 "Improper Physical Access Control" with CVSS v3 7.6. An attacker with physical access could restart the device and reach the BIOS and a terminal, and exploitation "could allow an attacker with physical access to take full control of the device using the console port." Among the affected models, Moxa's <a href="https://www.moxa.com/Moxa/media/PDIM/S100000015/moxa-uc-8100-series-datasheet-v1.4.pdf">UC-8100 data sheet</a> lists that console port as "RS-232 (TxD, RxD, GND), 4-pin header output (115200, n, 8, 1)".</p>

<p>Treat the console as part of the attack surface in design reviews:</p>

<ul>
  <li>In a threat model, the serial port sits on the physical-access trust boundary; the <a href="/posts/stride-threat-model-embedded/">STRIDE walkthrough</a> draws that boundary as the enclosure and asks what each interface crossing it exposes.</li>
  <li>IEC 62443-4-2 includes a requirement on diagnostic and test interfaces under its authorisation requirements (FR 2); <a href="/posts/iec-62443-4-1-4-2-device-firmware/">the 62443 guide for firmware teams</a> covers what that means for a device.</li>
  <li>In firmware: require authentication on any shell or menu the port exposes, make bootloader interruption opt-in and keyed, and do not expose memory read/write commands in production builds.</li>
</ul>

<h2>RS-232 next to other buses</h2>

<p>RS-232 is a point-to-point link between two boxes over a cable, with one driver per signal and a shared ground. The board-level buses — <a href="/posts/spi-vs-i2c/">SPI and I²C</a> — connect chips on the same board at logic levels, with no transceiver and no cable specification. When a link needs more length, speed or devices than 2500 pF and one driver per line allow, RS-232 is the wrong standard to push; the alternatives are compared on the <em>RS-232 vs RS-485</em> page.</p>

<h2>Practical checklist</h2>

<ul>
  <li>Never wire RS-232 to a logic pin or logic to an RS-232 port; put a transceiver in between and know which kind your USB adapter is.</li>
  <li>Decide whether your board is DTE or DCE and label it; pick straight or null-modem cable to match.</li>
  <li>Check idle levels with a meter before the first connection: the transmitting pin should sit at −5 V or below.</li>
  <li>Size cable length from 2480 pF ÷ cable pF/m, and derate speed as capacitance rises.</li>
  <li>Use a 3.3 V transceiver with the data-sheet capacitor values for your supply, and keep RIN and DOUT on the connector side for ESD.</li>
  <li>Turn off host flow control unless you wire RTS/CTS.</li>
  <li>Treat an external console port as attack surface: authenticate it, and keep bootloader and memory commands out of production.</li>
</ul>
`;
