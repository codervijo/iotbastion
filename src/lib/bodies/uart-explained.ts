// v3.B — fundamentals: UART explained.
// Primary keyword: "uart what is". Secondaries: "uart", "uart protocol".
// Sources fetched 2026-12-24: Microchip SAM L21 SERCOM USART reference (principle of
// operation; asynchronous operational range table 13-58); TI SLLA037A "Interface
// Circuits for TIA/EIA-232-F"; sigrok UART protocol decoder wiki; stty(1) man page
// (GNU coreutils 9.12); picocom(1) man page; Linux kernel serial-console and
// usb-serial docs; U-Boot environment docs and doc/README.autoboot; ETSI EN 303 645
// V3.1.3; Regulation (EU) 2024/2847 Annex I.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "uart-explained",
  title: "What Is UART? Frame Format, Baud Rate and Debugging",
  excerpt:
    "UART frame format bit by bit, how much baud-rate error a receiver tolerates, UART vs RS-232, and how to find the serial console on an unknown board.",
  date: "December 24, 2026",
  dateISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "Is UART a protocol?",
      a: "Loosely. UART is the hardware block — universal asynchronous receiver/transmitter — that serialises bytes. The 'protocol' people mean is its asynchronous frame: a low start bit, 5 to 9 data bits, an optional parity bit and one or two high stop bits, at a baud rate both sides agree on in advance. Anything above that, such as a shell or a binary command set, is defined by the firmware, not by UART.",
    },
    {
      q: "Why do I get garbage characters on a serial console?",
      a: "Almost always the wrong baud rate. The receiver samples at the wrong times, so bits land in the wrong positions and stop bits are read as low, which produces framing errors and random-looking bytes. Wrong data-bit or parity settings, or an RS-232-level signal fed into a logic-level input, cause similar symptoms.",
    },
    {
      q: "What is the difference between UART and RS-232?",
      a: "UART defines the frame and timing; RS-232 (TIA/EIA-232-F) defines voltages, connectors and handshake lines. A microcontroller's UART pin idles high at its logic supply. An RS-232 line represents logic 1 with -5 V to -15 V and logic 0 with +5 V to +15 V at the driver, so the sense is inverted and the voltages can damage a logic-level pin.",
    },
    {
      q: "Do I connect TX to TX or TX to RX?",
      a: "TX to RX and RX to TX, plus a common ground. Each side's transmit output must drive the other side's receive input. Connecting TX to TX puts two outputs against each other and you see nothing.",
    },
    {
      q: "Which baud rate should I try first on an unknown board?",
      a: "115200 is a reasonable first guess: it is U-Boot's default CONFIG_BAUDRATE. Linux's documented console default is 9600n8, so try that next. Better still, measure the narrowest pulse on a logic analyzer and compute the rate instead of guessing.",
    },
    {
      q: "Does leaving a UART console on a product break any rules?",
      a: "It can. ETSI EN 303 645 lists UART as a debug interface and requires debug interfaces to be disabled or protected by access control (provision 5.6-4A). The EU Cyber Resilience Act requires protection from unauthorised access and limiting attack surfaces, including external interfaces. An open root shell on a serial header meets neither.",
    },
  ],
};

export const body = `
<p><strong>A UART (universal asynchronous receiver/transmitter) is the hardware block that sends bytes one bit at a time over a single wire, with no shared clock.</strong> Both ends agree on a baud rate in advance; each byte is framed by a low start bit and one or two high stop bits, and the line sits high when idle. Two signal wires (TX and RX, crossed between the two ends) and a ground are enough for a full-duplex link. It is the simplest serial interface on almost every microcontroller and SoC, which is why it carries most debug consoles and boot logs.</p>

<p>The rest of this page covers what is actually on the wire, how much clock error the scheme tolerates, how UART differs from RS-232, what usually goes wrong, how to find and read a UART on a board nobody documented, and why that same console is one of the first things an attacker looks for.</p>

<h2>The UART frame, bit by bit</h2>

<p>Microchip's SAM L21 reference for its <a href="https://onlinedocs.microchip.com/oxy/GUID-4B3D771E-5647-4191-AD45-C897B0D23071-en-US-3/GUID-7BA3A2AA-EFBF-4C3A-BB96-17B8A413DE69.html">SERCOM USART</a> gives the frame in one list, and it matches what most UARTs implement:</p>

<ul>
  <li><strong>Idle:</strong> no frame is being sent; the signal "is always high in this state".</li>
  <li><strong>1 start bit</strong>, always low. The falling edge from idle to start is what the receiver synchronises to.</li>
  <li><strong>5 to 9 data bits</strong>, MSB or LSB first (a configurable bit on that part). LSB first is the usual order; the <a href="https://sigrok.org/wiki/Protocol_decoder:Uart">sigrok UART decoder documentation</a> describes MSB-first as a special case.</li>
  <li><strong>Optional parity bit:</strong> none, even or odd.</li>
  <li><strong>1 or 2 stop bits</strong>, always high. Decoders such as sigrok's also accept 1.5 and 0.5 stop bits for equipment that uses them.</li>
</ul>

<p>Settings are written in shorthand as data bits, parity and stop bits: <strong>8N1</strong> is 8 data bits, no parity, 1 stop bit, and is the setting you will meet most often.</p>

<h3>Worked example: the letter "A" at 8N1</h3>

<p>"A" is 0x41, binary 0100 0001. Sent LSB first, the data bits go out as 1, 0, 0, 0, 0, 0, 1, 0. On the wire, from left to right in time:</p>

<pre><code>idle  start  d0 d1 d2 d3 d4 d5 d6 d7  stop  idle
 1     0     1  0  0  0  0  0  1  0    1     1 ...</code></pre>

<p>That is 10 bit periods for 8 bits of data. At 115200 baud one bit lasts 1/115200 s, about 8.68 µs, and the whole frame about 86.8 µs. The maximum payload rate at 8N1 is therefore 115200 / 10 = 11,520 bytes per second, before any gaps between frames.</p>

<h2>Baud rate and clock tolerance</h2>

<p>Because there is no clock wire, the receiver times every bit from the start edge using its own clock. Any difference between the transmitter's and receiver's actual bit rates accumulates across the frame, and the last bits — the final data bit, parity, the stop bit — are where it fails first. That is why the tolerance gets tighter as frames get longer.</p>

<p>Microchip publishes the numbers for its 16× oversampling receiver in the SAM L21 <a href="https://onlinedocs.microchip.com/oxy/GUID-4B3D771E-5647-4191-AD45-C897B0D23071-en-US-3/GUID-345CA83F-5C48-47EF-B658-C0ECE2ECF1FB.html">asynchronous operational range</a> section (Table 13-58). D is data bits plus parity:</p>

<table>
  <thead>
    <tr><th>D (data + parity)</th><th>Max. total error</th><th>Recommended max. Rx error</th></tr>
  </thead>
  <tbody>
    <tr><td>5</td><td>+5.88 / −7.69 %</td><td>±2.5 %</td></tr>
    <tr><td>6</td><td>+5.08 / −6.67 %</td><td>±2.0 %</td></tr>
    <tr><td>7</td><td>+4.48 / −5.88 %</td><td>±2.0 %</td></tr>
    <tr><td>8</td><td>+4.00 / −5.26 %</td><td>±2.0 %</td></tr>
    <tr><td>9</td><td>+3.61 / −4.76 %</td><td>±1.5 %</td></tr>
    <tr><td>10</td><td>+3.30 / −4.35 %</td><td>±1.5 %</td></tr>
  </tbody>
</table>

<p>Microchip notes that the recommended figure "assumes that the receiver and transmitter equally divide the maximum total error". Two practical consequences:</p>

<ul>
  <li><strong>8N1 is D = 8, so each side should stay within ±2.0 %.</strong> Add even parity (8E1) and D becomes 9, so the per-side budget drops to ±1.5 %.</li>
  <li><strong>The budget covers both clock-source and divider error.</strong> A baud rate generator divides a peripheral clock by an integer or fractional value, so the rate you get is rarely exactly the rate you asked for. Compute the actual rate from your part's divider formula and add the oscillator's tolerance from its datasheet; if the sum is near the per-side figure, change the peripheral clock or use a crystal.</li>
</ul>

<p>Other vendors' UARTs sample differently and publish their own tables. Use the one for the part you are designing with.</p>

<h2>UART vs RS-232 vs "TTL" serial</h2>

<p>UART defines the frame. It says nothing about voltages. Two physical layers are common:</p>

<p><strong>Logic-level ("TTL") UART.</strong> The MCU or SoC pin itself: idle high at the chip's I/O supply, start bit pulled to ground. This is what you find on debug headers inside products. The exact input and output thresholds are in your chip's datasheet; check them before connecting an adapter, because a 5 V adapter on a 1.8 V or 3.3 V pin may exceed its absolute maximum rating.</p>

<p><strong>RS-232 (TIA/EIA-232-F).</strong> TI's design note <a href="https://www.ti.com/lit/pdf/slla037">SLLA037A, Interface Circuits for TIA/EIA-232-F</a>, gives the electrical specification:</p>

<ul>
  <li>A driver represents logic 0 with 5 V to 15 V and logic 1 with −5 V to −15 V.</li>
  <li>A receiver reads 3 V to 15 V as 0 and −3 V to −15 V as 1; the band between ±3 V is undefined, giving "a 2-V minimum noise margin".</li>
  <li>Voltage at the connector pins must not exceed ±25 V, and each line has a load of 3 kΩ to 7 kΩ.</li>
  <li>An idle transmit line is held in the Mark state, which is logic 1 — a negative voltage.</li>
</ul>

<p>So RS-232 is inverted relative to a logic-level UART (idle is negative, not high) and swings well beyond any MCU's supply. You need a transceiver between the two; never wire an RS-232 port straight to a microcontroller pin. TI's note also describes the DB9 connector, with signal ground on pin 5.</p>

<h2>Flow control: RTS/CTS and XON/XOFF</h2>

<p>A UART has no built-in way to say "stop, my buffer is full". Two schemes add one:</p>

<ul>
  <li><strong>Hardware (RTS/CTS).</strong> Per SLLA037A, Request To Send is turned on by the DTE when it is ready to transmit, and Clear To Send is turned on by the DCE to indicate it is ready to receive. On a logic-level link between two chips, the same two pins are usually wired crossed (each side's RTS to the other's CTS) so each receiver can pause the other's transmitter.</li>
  <li><strong>Software (XON/XOFF).</strong> The receiver sends in-band control characters to pause and resume (stty's <code>ixon</code> option enables it), so it needs no extra wires.</li>
</ul>

<p>Most debug consoles use neither. If a terminal shows nothing at all with correct wiring, check that hardware flow control is <em>off</em> on the host side — with it on, the host waits for a CTS signal the board never drives.</p>

<h2>Common UART faults and what they look like</h2>

<table>
  <thead>
    <tr><th>Symptom</th><th>Likely cause</th><th>Check</th></tr>
  </thead>
  <tbody>
    <tr><td>Random characters, framing errors</td><td>Wrong baud rate</td><td>Measure the bit time; try 115200, then 9600</td></tr>
    <tr><td>Mostly right text with occasional wrong characters</td><td>Baud rate slightly off, near the tolerance limit</td><td>Compute actual divider rate plus oscillator error against the table above</td></tr>
    <tr><td>Nothing at all</td><td>TX and RX not crossed; or host hardware flow control on</td><td>Swap the two signal wires; disable RTS/CTS on the host</td></tr>
    <tr><td>Output readable, input ignored</td><td>Only TX connected, or the console has input disabled in firmware</td><td>Check the host TX → board RX wire; check bootloader config</td></tr>
    <tr><td>Garbage that changes with cable movement or board power</td><td>No common ground</td><td>Connect adapter GND to board GND</td></tr>
    <tr><td>Bytes look bit-inverted</td><td>RS-232 levels into a logic-level receiver (or the reverse)</td><td>Use the correct transceiver; sigrok's decoder can invert RX/TX to confirm</td></tr>
    <tr><td>Parity errors on every byte</td><td>Parity or data-bit setting mismatch</td><td>Try 8N1, then 7E1</td></tr>
  </tbody>
</table>

<h2>Reading a UART on an unknown board</h2>

<p>Teardowns and security assessments often start with a row of unlabeled pads. The approach below finds the console without documentation.</p>

<ol>
  <li><strong>Find ground</strong> with a multimeter in continuity mode against a known ground: a connector shield, the negative terminal of a regulator, a large copper pour.</li>
  <li><strong>Find TX by its behaviour.</strong> With the board powered and idle, a UART transmit line sits high, because idle is defined as high. During boot it toggles as the bootloader and kernel print. A pad that sits high and bursts with activity at power-up is a strong TX candidate. A pad that sits high but never toggles may be RX (pulled up, waiting for input).</li>
  <li><strong>Measure the baud rate.</strong> On a logic analyzer, find the narrowest low or high pulse in a burst of activity. Its width is one bit time; the baud rate is its reciprocal. A width of about 8.68 µs means 115200; about 104 µs means 9600.</li>
  <li><strong>Decode.</strong> sigrok's UART decoder takes the baud rate, data bits, parity, stop bits and bit order as options, and can invert RX or TX if the line turns out to be inverted.</li>
  <li><strong>Connect an adapter</strong>: adapter RX to board TX, adapter TX to board RX, GND to GND. Leave the adapter's power pin unconnected so the two supplies do not fight.</li>
</ol>

<p>The same detective method — find ground, watch idle levels, look for activity at boot — is how you locate JTAG on an unlabeled board; the <a href="/posts/jtag-swd-connector-pinout-reference/">JTAG connector and pinout reference</a> covers that side.</p>

<h3>Opening the port on Linux</h3>

<p>A USB-serial adapter usually appears as <code>/dev/ttyUSB0</code> (the kernel's <a href="https://docs.kernel.org/usb/usb-serial.html">usb-serial documentation</a> lists the ttyUSB device nodes). With <a href="https://github.com/npat-efault/picocom/blob/master/picocom.1.md">picocom</a>, whose defaults are 8 data bits, no parity, 1 stop bit and no flow control:</p>

<pre><code>picocom -b 115200 /dev/ttyUSB0
# exit: Ctrl-a, then Ctrl-x</code></pre>

<p>To log the session to a file, add <code>-g boot.log</code>. For an explicit 8N1 with hardware flow control off using only coreutils, the <a href="https://man7.org/linux/man-pages/man1/stty.1.html">stty</a> equivalents are:</p>

<pre><code>stty -F /dev/ttyUSB0 115200 cs8 -cstopb -parenb -crtscts raw -echo
stty -F /dev/ttyUSB0 -a    # print the settings back to check them</code></pre>

<p>In stty, <code>csN</code> sets the character size, <code>-cstopb</code> selects one stop bit, <code>-parenb</code> disables parity and <code>-crtscts</code> turns RTS/CTS handshaking off. On the target side, the Linux kernel takes its console settings in the form <code>console=ttyS0,115200n8</code>: the <a href="https://docs.kernel.org/admin-guide/serial-console.html">serial-console documentation</a> defines the options as speed, parity (n/o/e), bits and flow control ("r" for RTS), with a default of 9600n8.</p>

<h2>The security angle: debug consoles on production units</h2>

<p>The UART console that made bring-up easy is still there when the product ships unless someone removes it. Typical exposures:</p>

<ul>
  <li><strong>An interruptible bootloader.</strong> U-Boot's <a href="https://docs.u-boot.org/en/latest/usage/environment.html">bootdelay</a> variable controls whether a keypress on the console stops autoboot: 0 autoboots with no delay "but you can stop it by key input", −1 disables autoboot, and −2 autoboots with no delay "and not check for abort". Stopping autoboot lands at the U-Boot command prompt, before any operating-system access control exists. U-Boot's <a href="https://qemu.googlesource.com/u-boot/+/refs/heads/master/doc/README.autoboot">README.autoboot</a> documents CONFIG_AUTOBOOT_KEYED, which requires a specific string to stop autoboot, and an option that compares a hash of the input against the <code>bootstopkeysha256</code> environment variable.</li>
  <li><strong>A root shell on the Linux console.</strong> If the kernel console and a login-free shell are attached to the UART, anyone with three wires has root.</li>
  <li><strong>Firmware extraction.</strong> A bootloader prompt with memory-read commands can dump the flash over serial, after which the image can be unpacked offline — see <a href="/posts/binwalk-firmware-extraction/">binwalk firmware extraction</a>.</li>
</ul>

<p>Standards now address this directly. <a href="https://www.etsi.org/deliver/etsi_en/303600_303699/303645/03.01.03_60/en_303645v030103p.pdf">ETSI EN 303 645 V3.1.3</a> defines a debug interface as one used during development or triage and not part of consumer-facing functionality, giving "Test points, UART, SWD, JTAG" as examples. Provision 5.6-4A says debug interfaces "shall be disabled or protected via a best practice authentication or access control mechanism", with the example of "a UART serial interface ... disabled through the bootloader software" so that "no logon prompt and no interactive menu is available". Provision 5.6-4B adds that physical debug ports should be physically protected, for example by a casing that must be opened with tools. How EN 303 645 relates to the EU's other device rules is in <a href="/posts/en-303-645-vs-en-18031-vs-cra/">EN 303 645 vs EN 18031 vs the CRA</a>.</p>

<p>Under the <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Cyber Resilience Act</a>, Annex I Part I(2)(d) requires protection from unauthorised access "by appropriate control mechanisms", and (2)(j) requires products to be designed "to limit attack surfaces, including external interfaces". A serial header that drops to a root shell is an external interface with no access control. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA guide for embedded engineers</a> covers how those requirements are assessed.</p>

<p>Locking the console is only half the job. If the bootloader will boot any kernel, an attacker who cannot use the console can still replace the image in flash. Disabling the console and <a href="/posts/secure-boot-isnt-just-turn-it-on/">enforcing signed boot</a> belong in the same release checklist.</p>

<h2>Practical checklist for a production UART</h2>

<ul>
  <li>Decide per build type what the console does: full shell on engineering builds, output-only or disabled on production builds.</li>
  <li>Set U-Boot's bootdelay to −2 on production, or use AUTOBOOT_KEYED with a hashed stop string if field service needs access.</li>
  <li>Remove the getty or shell from the serial console in the production root filesystem; keep kernel log output only if you need it for returns analysis.</li>
  <li>Do not rely on unpopulated headers: pads that accept three pogo pins are still a port.</li>
  <li>Check your baud rate budget against the vendor's tolerance table whenever you change the peripheral clock or switch from a crystal to an internal oscillator.</li>
</ul>
`;
