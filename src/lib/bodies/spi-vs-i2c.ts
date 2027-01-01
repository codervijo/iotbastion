// v3.C — fundamentals: SPI vs I2C.
// Primary keyword: "spi vs i2c". Secondaries: "what is spi".
// Sources fetched 2027-01-01: NXP UM10204 I2C-bus specification and user manual Rev. 7.0
// (1 October 2021) §3.1.1–3.1.16, §3.2, §5.1–5.2, Tables 4, 10, 11, §7.1–7.2; Motorola SPI Block
// User Guide S12SPIV2/D V02.07 §3.3 (SPICR1 CPOL/CPHA), §4.1, §4.4; Microchip PIC32CK data sheet
// DS60001795H §51.5.4 (SPI mode numbering); Nordic nRF52833 Product Specification, SPI master
// (mode table, chip select, max bit rate); flashrom(8) manual.
// Bus-clear C example compiled with gcc 12.2 -Wall -Wextra -std=c11 against a simulated target;
// no warnings. Pull-up values derived from UM10204 §7.1 with stated inputs.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "spi-vs-i2c",
  title: "SPI vs I2C: Wires, Speed, Pull-ups and Failure Modes",
  excerpt:
    "SPI vs I2C compared from the specs: wiring, speed modes, SPI modes 0–3, I2C pull-up sizing, stuck-bus recovery, and why both leak secrets off a board.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is SPI faster than I2C?",
      a: "Usually. I2C's bidirectional modes top out at 100 kbit/s (Standard-mode), 400 kbit/s (Fast-mode), 1 Mbit/s (Fast-mode Plus) and 3.4 Mbit/s (High-speed mode) under NXP's UM10204. SPI has no bus-level speed limit; the ceiling is whatever the controller and device support and the board's clock-to-data timing allows. As one vendor example, the nRF52833's SPI master runs at up to 8 Mbps.",
    },
    {
      q: "What happens when an I2C device does not acknowledge?",
      a: "SDA stays high on the ninth clock, which is a NACK. The controller then either sends a STOP to abort or a repeated START to begin a new transfer. UM10204 lists the causes: no device at that address, a device busy with a real-time function, data or a command it does not understand, a receiver that cannot take more bytes, or a controller that is reading and signalling the last byte. A NACK on the address byte during a bus scan simply means nothing answered there.",
    },
    {
      q: "Why does my I2C bus hang with SDA stuck low?",
      a: "A target was part-way through sending a byte or an acknowledge when the controller stopped clocking, typically after a controller reset mid-transfer, so it is still holding SDA low waiting for more clocks. UM10204's bus-clear procedure is to send nine clock pulses; the target should release SDA within them. If it does not, or if SCL itself is stuck low, use the devices' hardware reset or cycle their power.",
    },
    {
      q: "Do I need pull-up resistors for SPI?",
      a: "Not for the data lines in normal operation: SPI lines are actively driven. A pull-up on each chip-select line is still common practice so devices stay deselected while the controller's pins float during reset. I2C is the one that requires pull-ups on SDA and SCL, because every device only ever pulls the lines low.",
    },
    {
      q: "What do SPI mode 0 and mode 3 mean?",
      a: "They are CPOL/CPHA combinations. Mode 0 is CPOL=0, CPHA=0: the clock idles low and data is latched on the first (rising) edge. Mode 3 is CPOL=1, CPHA=1: the clock idles high and data is latched on the second edge, which is also a rising edge. Many devices accept both because they latch on the rising edge either way; check the device's timing diagram.",
    },
    {
      q: "How many devices can share an I2C bus?",
      a: "The hard limit is electrical, not addresses: UM10204 caps bus capacitance at 400 pF for Standard- and Fast-mode and 550 pF for Fast-mode Plus, and every device pin and centimetre of trace adds to it. On addresses, 7-bit addressing has 128 values, of which UM10204 reserves two groups of eight, leaving 112 for ordinary targets.",
    },
  ],
};

export const body = `
<p><strong>SPI and I2C are both short-distance serial buses for connecting a microcontroller to chips on the same board, and they trade off in opposite directions.</strong> SPI (Serial Peripheral Interface) uses four signals (clock, data out, data in and a chip select per device), has no addressing or acknowledge, and shifts data both ways at once at whatever clock rate the parts support, often several Mbit/s. I2C (Inter-IC) uses just two shared open-drain wires with pull-up resistors, selects devices by a 7-bit address, acknowledges every byte, and runs at 100 kbit/s, 400 kbit/s, 1 Mbit/s or 3.4 Mbit/s. Pick SPI for throughput (flash, displays, fast ADCs) and I2C for many slow devices on few pins (sensors, EEPROMs, power management).</p>

<p>The rest of this page works from the primary documents, NXP's I2C specification and a Motorola SPI block guide, through how each bus actually moves a bit, a side-by-side comparison, how to size I2C pull-ups, the failure modes that stall a board, and why an external SPI flash or I2C EEPROM is one of the first things an attacker reads.</p>

<h2>What is SPI?</h2>

<p>SPI is a synchronous shift-register link. Motorola's <a href="https://www.eecs.yorku.ca/course_archive/2011-12/W/3215/labs%20documentation/S12SPIV2.pdf">SPI Block User Guide (S12SPIV2/D, V02.07)</a> describes it as "duplex, synchronous, serial communication" over four pins:</p>

<ul>
  <li><strong>SCK</strong>, serial clock, always driven by the master (the controller).</li>
  <li><strong>MOSI</strong>, master out / slave in.</li>
  <li><strong>MISO</strong>, master in / slave out.</li>
  <li><strong>SS</strong>, slave select (also called CS, chip select), one per device.</li>
</ul>

<p>The guide's model is worth keeping in your head: the 8-bit data register in the master and the one in the slave "are linked by the MOSI and MISO pins to form a distributed 16-bit register". Eight clocks rotate that register, so the master's byte ends up in the slave and the slave's byte ends up in the master. Every transfer is an exchange; to read, the master has to send something, and to write, it receives something it may throw away. "Slave devices that are not selected do not interfere with SPI bus activities", which is why several devices can share SCK, MOSI and MISO as long as each has its own select line.</p>

<p>There is no address, no acknowledge and no standard framing. What the bytes mean, such as a command byte followed by a 24-bit address for a flash chip, is defined entirely by the device's datasheet. Some controllers do not even drive SS for you: Nordic's <a href="https://docs.nordicsemi.com/r/bundle/ps_nrf52833/page/spi.html?section=topic">nRF52833 SPI master</a> "does not implement support for chip select directly", so firmware toggles a GPIO.</p>

<h3>SPI modes 0–3: CPOL and CPHA</h3>

<p>Two configuration bits decide when data changes and when it is sampled, and both ends must agree. From the block guide's register description (SPICR1) and transfer-format section 4.4:</p>

<ul>
  <li><strong>CPOL</strong> sets the clock's idle level: 0 = "active-high clocks selected; SCK idles low", 1 = "active-low clocks selected; SCK idles high". The guide says CPOL "has no significant effect on the transmission format", but "to transmit data between SPI modules, the SPI modules must have identical CPOL values".</li>
  <li><strong>CPHA</strong> selects one of "two fundamentally different transmission formats". With CPHA = 0 the first bit is already on the data line when the device is selected and the first SCK edge latches it; data is "latched on odd numbered edges and shifted on even numbered edges". With CPHA = 1 the first edge shifts the first bit out and "the second edge ... is the latching edge for both the master and slave".</li>
</ul>

<p>The mode numbers used in most datasheets and drivers map onto those bits the same way in Microchip's <a href="https://onlinedocs.microchip.com/oxy/GUID-23E87D1E-D394-4999-8B0C-DC4246E39160-en-US-8/GUID-1D652BF8-5B01-4AA9-87D2-0CB61426D53E.html">PIC32CK data sheet (Table 51-2)</a> and Nordic's nRF52833 specification. Combining them with the block guide's definitions gives the edge each mode samples on (derived):</p>

<table>
  <thead>
    <tr><th>Mode</th><th>CPOL</th><th>CPHA</th><th>SCK idle</th><th>Data sampled on</th><th>Data changed on</th></tr>
  </thead>
  <tbody>
    <tr><td>0</td><td>0</td><td>0</td><td>Low</td><td>First edge: rising</td><td>Falling</td></tr>
    <tr><td>1</td><td>0</td><td>1</td><td>Low</td><td>Second edge: falling</td><td>Rising</td></tr>
    <tr><td>2</td><td>1</td><td>0</td><td>High</td><td>First edge: falling</td><td>Rising</td></tr>
    <tr><td>3</td><td>1</td><td>1</td><td>High</td><td>Second edge: rising</td><td>Falling</td></tr>
  </tbody>
</table>

<p>Modes 0 and 3 both sample on rising edges, which is why many devices list support for both. Two more rules from the block guide catch people out: change CPOL, CPHA or master/slave mode only while the SPI is idle, because changing them mid-transfer corrupts data; and in CPHA = 0 format SS must be deasserted between bytes, because if it is held low "the new byte written to the data register would not be transmitted, instead the last received byte would be transmitted" on that block.</p>

<h2>What is I2C?</h2>

<p>NXP's <a href="https://www.nxp.com/docs/en/user-guide/UM10204.pdf">UM10204, I2C-bus specification and user manual (Rev. 7.0, October 2021)</a> is the definition. Its essentials:</p>

<ul>
  <li><strong>Two wires, open-drain.</strong> SDA (data) and SCL (clock) are "connected to a positive supply voltage via a current-source or pull-up resistor. When the bus is free, both lines are HIGH." Device outputs "must have an open-drain or open-collector to perform the wired-AND function": any device can pull a line low, none can drive it high.</li>
  <li><strong>Speed modes.</strong> Up to 100 kbit/s in Standard-mode, 400 kbit/s in Fast-mode, 1 Mbit/s in Fast-mode Plus (Fm+) and 3.4 Mbit/s in High-speed mode, all bidirectional. Ultra Fast-mode reaches 5 Mbit/s but is a write-only push-pull variant for devices such as LED drivers and has no multi-controller capability (section 3.2).</li>
  <li><strong>Framing.</strong> A transaction starts with a START (SDA falling while SCL is high) and ends with a STOP (SDA rising while SCL is high). Bytes are eight bits, most significant bit first, and "each byte must be followed by an Acknowledge bit".</li>
  <li><strong>Addressing.</strong> After START comes a 7-bit target address and a R/W bit (0 = write, 1 = read). Addresses 0000 XXX and 1111 XXX are reserved (Table 4): general call, START byte, CBUS, Hs-mode controller codes, device ID and the 10-bit address prefix 1111 0XX. 10-bit addressing exists but, in NXP's words, "is not being widely used".</li>
  <li><strong>ACK and NACK.</strong> On the ninth clock the receiver pulls SDA low to acknowledge. SDA left high is a NACK, which UM10204 lists five causes for: no device at that address, a receiver busy with a real-time function, data or commands it does not understand, a receiver that cannot take more bytes, and a controller-receiver signalling the end of a read.</li>
  <li><strong>Clock stretching.</strong> A target may hold SCL low to pause the controller. It is optional, and "most target devices do not include an SCL driver so they are unable to stretch the clock".</li>
  <li><strong>Multi-controller.</strong> Because the bus is wired-AND, two controllers that start together arbitrate bit by bit: each checks that SDA matches what it sent, and the first one to send a HIGH while seeing SDA LOW has lost, turns off its SDA driver and retries when the bus is free. No data is lost.</li>
  <li><strong>Capacitance limit.</strong> Table 11 caps the load on each bus line (Cb) at 400 pF for Standard- and Fast-mode and 550 pF for Fm+. The rise-time limits in the same table are 1000 ns, 300 ns and 120 ns respectively.</li>
</ul>

<h2>SPI vs I2C side by side</h2>

<table>
  <thead>
    <tr><th></th><th>SPI</th><th>I2C</th></tr>
  </thead>
  <tbody>
    <tr><td>Signals</td><td>SCK, MOSI, MISO, plus one SS per device</td><td>SDA and SCL, shared by all devices</td></tr>
    <tr><td>Drivers</td><td>Each line driven by one side; unselected slaves stay off the bus</td><td>Open-drain, wired-AND, with pull-ups</td></tr>
    <tr><td>Speed</td><td>Set by the parts, not the bus (nRF52833 example: up to 8 Mbps)</td><td>100 k / 400 k / 1 M / 3.4 Mbit/s; 5 Mbit/s write-only UFm</td></tr>
    <tr><td>Duplex</td><td>Full: transmit and receive shift simultaneously</td><td>Half: one transmitter on SDA at a time</td></tr>
    <tr><td>Device selection</td><td>Dedicated select line</td><td>7-bit address (10-bit optional)</td></tr>
    <tr><td>Acknowledge</td><td>None</td><td>ACK/NACK after every byte</td></tr>
    <tr><td>Error detection</td><td>None at bus level; the S12 block's only error flag is mode fault</td><td>None for data; NACK reports absence or refusal, not corruption</td></tr>
    <tr><td>Flow control</td><td>None; the master owns the clock</td><td>Clock stretching (optional, few targets)</td></tr>
    <tr><td>Multiple controllers</td><td>Contention detection only (mode fault when SS is pulled low on a master)</td><td>Built-in arbitration and clock synchronisation</td></tr>
    <tr><td>Reach</td><td>Limited by the device's clock-to-output and setup/hold timing</td><td>Limited by bus capacitance: 400 pF (Sm/Fm), 550 pF (Fm+)</td></tr>
    <tr><td>Pin cost for 8 devices</td><td>3 + 8 = 11 (derived)</td><td>2 (derived)</td></tr>
  </tbody>
</table>

<p>Nordic's note on SPI reach is the practical one: "the actual maximum data rate depends on the slave's CLK to MISO and MOSI setup and hold timings". On SPI the master samples MISO relative to its own clock edge, so the round trip through trace, the slave's output delay and back has to fit inside half a clock period. Neither bus is meant to leave the board; both are designed around short traces and a handful of picofarads per pin (UM10204 Table 10 allows up to 10 pF per I/O pin).</p>

<h2>Sizing I2C pull-up resistors</h2>

<p>Section 7.1 of UM10204 brackets the pull-up value from both sides.</p>

<p><strong>Maximum value, from rise time.</strong> The line rises through the pull-up resistor charging the bus capacitance: V(t) = V<sub>DD</sub>(1 − e<sup>−t/RC</sup>). Rise time is measured between 0.3 V<sub>DD</sub> and 0.7 V<sub>DD</sub>, which UM10204 works out as t<sub>1</sub> = 0.3566749 RC and t<sub>2</sub> = 1.2039729 RC, so T = 0.8473 RC. Setting T equal to the mode's maximum rise time gives:</p>

<pre><code>Rp(max) = tr / (0.8473 × Cb)</code></pre>

<p><strong>Minimum value, from sink current.</strong> A device must pull the line below V<sub>OL</sub> while sinking the pull-up current. UM10204 specifies a minimum sink current of 3 mA at V<sub>OL</sub> = 0.4 V for Standard- and Fast-mode and 20 mA for Fm+ (Table 10; for V<sub>DD</sub> ≤ 2 V the figure is 2 mA at 0.2 V<sub>DD</sub>). So:</p>

<pre><code>Rp(min) = (VDD − VOL(max)) / IOL</code></pre>

<h3>Worked example: three buses at 3.3 V</h3>

<p>All values below are derived from those two formulas with the stated bus capacitance, which you have to estimate or measure for your own board (pins, traces and connectors all count).</p>

<table>
  <thead>
    <tr><th>Mode</th><th>tr max</th><th>Cb (assumed)</th><th>Rp(max)</th><th>Rp(min) at 3.3 V</th><th>Result</th></tr>
  </thead>
  <tbody>
    <tr><td>Standard</td><td>1000 ns</td><td>100 pF</td><td>≈ 11.8 kΩ</td><td>≈ 967 Ω (3 mA)</td><td>Anything from about 1 kΩ to 11.8 kΩ works</td></tr>
    <tr><td>Fast</td><td>300 ns</td><td>200 pF</td><td>≈ 1.77 kΩ</td><td>≈ 967 Ω (3 mA)</td><td>Narrow window, roughly 1.0–1.77 kΩ</td></tr>
    <tr><td>Fast</td><td>300 ns</td><td>400 pF</td><td>≈ 885 Ω</td><td>≈ 967 Ω (3 mA)</td><td>No valid resistor: Rp(max) &lt; Rp(min)</td></tr>
    <tr><td>Fast-mode Plus</td><td>120 ns</td><td>100 pF</td><td>≈ 1.42 kΩ</td><td>≈ 145 Ω (20 mA)</td><td>Wide window thanks to the stronger drivers</td></tr>
  </tbody>
</table>

<p>The third row is the failure case, and UM10204 says so in two places. Section 5.1 allows a plain resistor in Fast-mode only "for bus loads up to 200 pF"; between 200 and 400 pF the pull-up "can be a current source (3 mA max.) or a switched resistor circuit". And a note to Table 10 says that "to drive full bus load at 400 kHz, 6 mA I<sub>OL</sub> is required at 0.6 V V<sub>OL</sub>" — with those figures Rp(min) becomes (3.3 − 0.6) / 0.006 = 450 Ω (derived), which reopens the window for parts that meet it. Section 7.2 lists the other ways out: lower the SCL frequency, use higher-drive devices, add bus buffers or multiplexers to split the capacitance, or use a switched pull-up. Within the valid range, UM10204 suggests battery-powered designs lean towards the high end to save supply current.</p>

<h2>Failure modes worth recognising</h2>

<h3>I2C: SDA stuck low after a reset</h3>

<p>The symptom is a bus that was fine until the controller reset, then every transfer fails because SDA reads low and the controller cannot generate a START. The cause is a target that was mid-byte, driving a 0 data bit or an acknowledge, when the controller stopped clocking; it is still waiting for the rest of the byte. UM10204 section 3.1.16, "Bus clear", gives the fix: "If the data line (SDA) is stuck LOW, the controller should send nine clock pulses. The device that held the bus LOW should release it sometime within those nine clocks. If not, then use the HW reset or cycle power to clear the bus." If SCL is stuck low instead, the preferred fix is the devices' hardware reset input, or a power cycle to trigger their power-on reset.</p>

<p>If your I2C controller peripheral cannot generate clock pulses outside a transfer, switch the pins to GPIO for the recovery. A minimal version, with the board-specific pin helpers left to you:</p>

<pre><code>/* Board-specific helpers: drive low = output 0, release = input
   (the pull-up takes the line high). delay_half_period() waits
   half an SCL period at the bus's slowest mode, e.g. 5 us for
   100 kHz Standard-mode. */
void scl_low(void);
void scl_release(void);
void sda_low(void);
void sda_release(void);
bool sda_is_high(void);
bool scl_is_high(void);
void delay_half_period(void);

/* Returns true if the bus is free afterwards. */
bool i2c_bus_clear(void)
{
    sda_release();
    scl_release();
    delay_half_period();
    if (!scl_is_high())
        return false;              /* SCL stuck low: needs HW reset or power cycle */

    for (int i = 0; i &lt; 9 &amp;&amp; !sda_is_high(); i++) {
        scl_low();
        delay_half_period();
        scl_release();
        delay_half_period();
    }
    if (!sda_is_high())
        return false;              /* target never let go: reset or power cycle */

    /* Generate a STOP: SDA low-to-high while SCL is high. */
    scl_low();
    delay_half_period();
    sda_low();
    delay_half_period();
    scl_release();
    delay_half_period();
    sda_release();
    delay_half_period();
    return true;
}</code></pre>

<p>The pins are only ever driven low or released, never driven high, which keeps the recovery within the open-drain rules. The 5 µs half-period gives a 10 µs clock, which satisfies Standard-mode's minimum LOW time of 4.7 µs and HIGH time of 4.0 µs from Table 11. The STOP at the end returns the bus to the free state that UM10204 defines after a STOP, so the next START is unambiguous for every target. Run it at start-up, before the controller peripheral is enabled, and whenever a transfer times out.</p>

<h3>SPI: wrong mode, data off by one bit</h3>

<p>Suppose a sensor works in mode 0 (samples on rising edges, changes its MISO output on falling edges) and the controller is configured for mode 1 (samples on falling edges). The controller now samples MISO on the same edge the sensor uses to change it. Which value it catches depends on the sensor's output delay relative to the controller's sampling point, so the result is timing-dependent (derived from the mode table above). When the sensor's output changes before the sample is taken, every bit read is the <em>next</em> bit: a byte the sensor sends as 0xA5 (1010 0101) arrives as 0x4A or 0x4B, shifted left one place with the low bit taken from whatever follows (derived). The same mismatch in the other direction corrupts commands the sensor receives.</p>

<p>Signs that point to a mode problem rather than wiring: reads that are consistently shifted by one bit, a device ID register that reads as its datasheet value doubled or halved, or data that is correct at low clock rates and wrong at high ones, because the race between output change and sampling gets tighter as the clock speeds up. The fix is to read the device's timing diagram for the idle clock level and the sampling edge, not to trust a driver's default. If the bus has devices that need different modes, the block guide's advice applies: change CPOL/CPHA only between transfers, while the SPI is idle.</p>

<h3>I2C: two devices at the same address</h3>

<p>Two identical sensors with fixed or identically strapped addresses both acknowledge the same address byte. On writes both accept the data; UM10204 even describes using this deliberately for group broadcasts, with the caveat that "it is impossible to determine that each target acknowledges". On reads, both targets drive SDA at the same time, and because the bus is wired-AND any 0 wins: the controller receives the bitwise AND of the two devices' replies (derived from the open-drain behaviour). Two temperature readings of 0x1A and 0x2C would read back as 0x08, a plausible-looking wrong value with no error. An I2C scan that finds fewer devices than are fitted is the clue. Fixes are address-select pins strapped differently, parts ordered with different address options, or a bus multiplexer putting the duplicates on separate segments.</p>

<h2>Which one to use</h2>

<ul>
  <li><strong>Bulk data or hard real-time reads</strong> (NOR flash, displays, high-rate ADCs, radio transceivers): SPI. Full duplex, no addressing overhead, and the clock rate is limited only by the parts and the layout.</li>
  <li><strong>Many slow peripherals on few pins</strong> (sensors, EEPROMs, RTCs, PMICs, port expanders): I2C. Two wires regardless of device count, and the acknowledge tells firmware when a device is missing.</li>
  <li><strong>Devices spread across boards or cables:</strong> neither bus was designed for it. On I2C the capacitance budget is what runs out; UM10204 section 7.2 covers lower clock rates and bus buffers for that case.</li>
  <li><strong>Debugging and bring-up:</strong> I2C's addresses and ACK make a bus scan informative; on SPI, no response looks exactly like 0xFF or 0x00, depending on how MISO floats.</li>
</ul>

<p>For the third common board-level serial link, the asynchronous one that carries consoles and boot logs, see <a href="/posts/uart-explained/">UART explained</a>. Sharing data between an SPI or I2C driver's interrupt and main code has its own rules, covered in <a href="/posts/interrupt-service-routine/">what an interrupt service routine is and how to write one</a>.</p>

<h2>Security: the buses you can read with a clip</h2>

<p>Neither bus has any notion of authentication or encryption. Both specifications define only how bits and bytes move; whoever can drive the clock and see the data lines takes part in the conversation. On a device you hold in your hand, that makes the external memories on these buses an easy target.</p>

<ul>
  <li><strong>External SPI flash.</strong> A device that boots from, or keeps configuration in, an external SPI NOR flash exposes that chip on the board. The open-source <a href="https://www.flashrom.org/classic_cli_manpage.html">flashrom</a> utility, "for detecting, reading, writing, verifying and erasing flash chips", reads them through cheap programmers such as CH341A, FT2232H or a Bus Pirate, or through Linux <code>spidev</code>; its Bus Pirate driver has an option to "power the ROM chip directly", which matters when reading a chip still soldered to the board. The dump goes straight into <a href="/posts/binwalk-firmware-extraction/">binwalk for extraction</a>.</li>
  <li><strong>Passive sniffing.</strong> A logic analyser on SCK, MOSI, MISO and SS during boot captures every byte the processor reads from flash, with no need to desolder anything, because SPI carries plaintext unless the firmware encrypts the contents.</li>
  <li><strong>I2C EEPROMs and secure elements.</strong> An EEPROM holding calibration data, serial numbers or keys answers any controller that addresses it. A second controller attached to the bus is a legitimate participant as far as UM10204's arbitration is concerned.</li>
  <li><strong>Finding the bus.</strong> The same board survey that locates debug headers finds the flash and EEPROM packages and their test points; the approach in the <a href="/posts/jtag-swd-connector-pinout-reference/">JTAG/SWD pinout reference</a> for unlabeled headers applies here too.</li>
</ul>

<p>In a threat model, the external memory is a data store and the bus to it is a data flow crossing the processor's trust boundary. The <a href="/posts/stride-threat-model-embedded/">STRIDE walkthrough for an embedded device</a> uses exactly this case, an external SPI flash holding Wi-Fi credentials and a device key, and works through the information-disclosure and tampering threats. The usual mitigations follow from it: keep long-term secrets in the MCU's internal protected storage or a secure element rather than a plain external memory, encrypt and authenticate what must live off-chip with a key that never leaves the processor, and verify firmware read from external flash before executing it, which is what <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot done properly</a> is for.</p>
`;
