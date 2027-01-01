// v3.C — fundamentals: LIN bus.
// Primary keyword: "lin bus". Secondaries: "what is lin bus", "lin protocol".
// Sources fetched 2027-01-01: LIN Specification Package Revision 2.2A (LIN Consortium,
// December 31 2010; protocol, transport layer, node configuration and physical layer
// specifications; CS Group mirror); TI TLIN1029-Q1 LIN transceiver data sheet;
// ST RM0090 Rev 23 (STM32F4 reference manual) section 30.3.8 "LIN mode".
// C code compiled with gcc -Wall -Wextra -std=c11; PID function checked against all
// 64 rows of LIN 2.2A Table 2.4; checksum function reproduces LIN 2.2A Table 2.5 (0xE6).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "lin-bus",
  title: "LIN Bus Explained: Frame, PID Parity, Checksum, Timing",
  excerpt:
    "How a LIN bus frame works: break, 0x55 sync, protected ID parity, classic vs enhanced checksum with tested C code, schedule tables and UART break pitfalls.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is LIN just a UART?",
      a: "Almost. Every LIN byte is a standard UART byte: start bit, 8 data bits LSB first, stop bit. What a plain UART lacks is the break field, at least 13 dominant bit times that no 8N1 character can produce, plus the checksum and schedule logic. UARTs with a LIN mode, such as the STM32F4 USART, can send a 13-bit break and detect one independently of the normal receiver.",
    },
    {
      q: "What is the difference between classic and enhanced checksum?",
      a: "Both are the inverted eight-bit sum with carry. The classic checksum covers the data bytes only; the enhanced checksum also includes the protected identifier. LIN 2.x nodes use enhanced for signal frames, LIN 1.x nodes use classic, and the diagnostic frames 0x3C and 0x3D always use classic, whatever the LIN version.",
    },
    {
      q: "How fast is LIN bus?",
      a: "LIN 2.2A specifies bit rates from 1 to 20 kbit/s. At 20 kbit/s a frame with 8 data bytes takes 6.2 ms nominally and may take up to 8.68 ms, derived from the specification's frame-length formulas. Some transceivers, such as TI's TLIN1029-Q1, receive up to 100 kbit/s for in-line programming, but that is outside normal LIN operation.",
    },
    {
      q: "Master/slave or commander/responder?",
      a: "Same thing. The LIN 2.2A specification uses master and slave. Newer documents use commander and responder; TI, for example, revised its TLIN1029-Q1 data sheet to replace the legacy terms. The commander node runs the schedule and sends every header; responders answer the headers they publish.",
    },
    {
      q: "How many nodes can a LIN bus have?",
      a: "The physical layer specification says a cluster should not exceed 16 nodes, because each added node lowers the network resistance by about 3% and worst-case communication may fail beyond that. The total bus line length is limited to 40 m.",
    },
    {
      q: "Can LIN be secured?",
      a: "Not within the protocol. A LIN frame has no field for a sender identity, MAC or counter, and the checksum is an error check that anyone can compute. In practice LIN security depends on the gateway between LIN and the rest of the vehicle, and on what the responder nodes accept over the diagnostic frames.",
    },
  ],
};

export const body = `
<p><strong>LIN (Local Interconnect Network) is a low-cost, single-wire serial bus for the small electronic modules in a vehicle, running at up to 20 kbit/s on the 12 V battery supply.</strong> One commander node (called the master in the LIN 2.2A specification) owns a schedule table and sends every frame header; responder nodes (slaves) answer with data. Each frame is a break, a 0x55 sync byte, a protected identifier with two parity bits, one to eight data bytes and an eight-bit checksum. Because every byte is an ordinary UART character, a responder can be built from a UART, a transceiver and an on-chip RC oscillator — no crystal required.</p>

<p>This page covers the frame field by field with the exact parity and checksum rules, working C code for both, the timing that drives schedule tables, how diagnostics and node configuration ride on top, where UART-based implementations go wrong, and why a LIN segment is an easy target once someone can reach it. LIN sits underneath CAN in most vehicle architectures; the <a href="/posts/can-fd/">CAN FD page</a> covers the backbone side.</p>

<h2>LIN bus at a glance</h2>

<p>All figures below come from the <a href="https://www.cs-group.de/wp-content/uploads/2016/11/LIN_Specification_Package_2.2A.pdf">LIN Specification Package Revision 2.2A</a>, which bundles the protocol, transport layer, node configuration, diagnostic and physical layer specifications.</p>

<table>
  <thead>
    <tr><th>Property</th><th>LIN 2.2A value</th></tr>
  </thead>
  <tbody>
    <tr><td>Topology</td><td>Single commander, multiple responders, one signal wire plus ground</td></tr>
    <tr><td>Bit rate</td><td>1 to 20 kbit/s</td></tr>
    <tr><td>Supply</td><td>ECU operating range V<sub>BAT</sub> 8 V to 18 V</td></tr>
    <tr><td>Bus levels</td><td>Receiver dominant below 0.4 × V<sub>SUP</sub>, recessive above 0.6 × V<sub>SUP</sub></td></tr>
    <tr><td>Termination</td><td>Commander 1 kΩ (900–1100 Ω), responder 30 kΩ (20–60 kΩ), each with a mandatory series diode to V<sub>BAT</sub></td></tr>
    <tr><td>Nodes</td><td>Should not exceed 16</td></tr>
    <tr><td>Bus length</td><td>40 m maximum</td></tr>
    <tr><td>Bus capacitance</td><td>1 nF to 10 nF total, 4 nF typical</td></tr>
    <tr><td>Data per frame</td><td>1 to 8 bytes</td></tr>
    <tr><td>Error detection</td><td>PID parity (2 bits) and an 8-bit inverted sum-with-carry checksum</td></tr>
  </tbody>
</table>

<p>The line is open-drain: the recessive level is pulled up to battery through the termination resistor, and a node drives it low for dominant. The series diode is there so a module that loses its battery connection is not back-powered from the bus.</p>

<p>Compared with CAN, LIN trades bandwidth and arbitration for cost. There is no arbitration at all: only the commander starts a frame, and the only collisions the protocol allows for are between responders answering the same event-triggered header, which the commander resolves by schedule. The specification lists the design goals as a low-cost implementation based on common UART/SCI hardware and self-synchronization without a quartz or ceramic resonator in the responder nodes. TI lists body electronics and lighting, infotainment and cluster, and powertrain among the applications of its <a href="https://www.ti.com/lit/ds/symlink/tlin1029-q1.pdf">TLIN1029-Q1</a> transceiver.</p>

<h2>The LIN frame, field by field</h2>

<p>A frame is a <strong>header</strong>, always sent by the commander, followed by a <strong>response</strong>, sent by whichever node publishes that frame identifier — which can be the commander's own responder task.</p>

<pre><code>|---------------- header (commander) ----------------|------ response (publisher) ------|
 break (&gt;=13 bits) | delim | sync 0x55 | protected ID | data 1 ... data n | checksum</code></pre>

<h3>Break field</h3>

<p>The break is at least 13 nominal bit times of dominant, followed by a break delimiter of at least one bit time recessive. A responder must use a break detection threshold of 11 of its own bit times; a responder whose clock is better than ±1.5% (typically one with a crystal or ceramic resonator) may use 9.5. The break is the only field that is not a normal UART character, and it is what lets a responder find the start of a frame even if it has lost byte alignment: a break/sync sequence aborts any transfer in progress.</p>

<h3>Sync byte: 0x55</h3>

<p>0x55 sent LSB first is 1,0,1,0,1,0,1,0 after a 0 start bit, so the line alternates every bit. The physical layer specification bases synchronization on the falling edges, which arrive at 2, 4, 6 and 8 bit times; measuring from the first to the last falling edge gives 8 bit times and hence the bit rate. This is how a responder running on an RC oscillator that is only within ±14% before synchronization locks to within ±2% of the commander for the rest of the frame.</p>

<h3>Protected identifier: six ID bits, two parity bits</h3>

<p>Bits 0 to 5 are the frame identifier (0 to 63); bits 6 and 7 are parity:</p>

<pre><code>P0 = ID0 ^ ID1 ^ ID2 ^ ID4
P1 = NOT(ID1 ^ ID3 ^ ID4 ^ ID5)</code></pre>

<p>Identifier ranges are fixed: 0 to 59 (0x3B) carry signals, 60 (0x3C) and 61 (0x3D) carry diagnostic and configuration data, 62 and 63 are reserved. Because P1 is inverted, the PID for ID 0x00 is 0x80, not 0x00. Running all 64 identifiers through the rule shows that no valid PID is 0x00 or 0xFF, so an all-zeros or all-ones byte in the PID position is always rejected.</p>

<h3>Data: 1 to 8 bytes, little-endian</h3>

<p>The number of bytes for each identifier is fixed by agreement between publisher and subscribers (in practice, the LIN description file for the cluster) and is not encoded in the frame. Multi-byte values are sent least significant byte first. Unused bits are recessive (1).</p>

<h3>Checksum: classic or enhanced</h3>

<p>The checksum is the inverted eight-bit sum with carry. "Sum with carry" means: add, and whenever the running total reaches 256 or more, subtract 255 — which folds the carry back into bit 0. There are two models:</p>

<ul>
  <li><strong>Classic</strong>: data bytes only. Used by LIN 1.x nodes and, always, by the diagnostic frames 0x3C and 0x3D.</li>
  <li><strong>Enhanced</strong>: protected identifier plus data bytes. Used for signal frames with LIN 2.x nodes.</li>
</ul>

<p>The choice is made per frame identifier by the commander, and is not signalled on the wire. A receiver checks a frame by summing the same bytes plus the received checksum: a correct frame gives 0xFF.</p>

<h2>PID and checksum in C</h2>

<p>The code below implements both rules as the specification states them. It compiles with no warnings under <code>gcc -Wall -Wextra -std=c11</code>. <code>lin_pid()</code> was checked against all 64 rows of the specification's Table 2.4 (valid frame identifiers), and <code>lin_checksum_classic()</code> reproduces the specification's worked example in Table 2.5.</p>

<pre><code>#include &lt;stdint.h&gt;
#include &lt;stddef.h&gt;

/* Protected identifier (LIN 2.2A, 2.3.1.3):
   bits 0-5 = frame ID, bit 6 = P0, bit 7 = P1
   P0 = ID0 ^ ID1 ^ ID2 ^ ID4
   P1 = NOT(ID1 ^ ID3 ^ ID4 ^ ID5)                        */
uint8_t lin_pid(uint8_t id)
{
    id &amp;= 0x3Fu;
    unsigned b0 = id &amp; 1u,        b1 = (id &gt;&gt; 1) &amp; 1u;
    unsigned b2 = (id &gt;&gt; 2) &amp; 1u, b3 = (id &gt;&gt; 3) &amp; 1u;
    unsigned b4 = (id &gt;&gt; 4) &amp; 1u, b5 = (id &gt;&gt; 5) &amp; 1u;

    unsigned p0 = b0 ^ b1 ^ b2 ^ b4;
    unsigned p1 = (b1 ^ b3 ^ b4 ^ b5) ^ 1u;
    return (uint8_t)(id | (p0 &lt;&lt; 6) | (p1 &lt;&lt; 7));
}

/* Receiver side: is this PID byte self-consistent? */
int lin_pid_ok(uint8_t pid)
{
    return lin_pid(pid &amp; 0x3Fu) == pid;
}

/* Inverted eight-bit sum with carry (LIN 2.2A, 2.3.1.5).
   seed = PID for the enhanced checksum, 0 for classic.  */
static uint8_t lin_sum(uint8_t seed, const uint8_t *data, size_t len)
{
    unsigned sum = seed;
    for (size_t i = 0; i &lt; len; i++) {
        sum += data[i];
        if (sum &gt;= 256u)
            sum -= 255u;      /* fold the carry back into bit 0 */
    }
    return (uint8_t)~sum;
}

uint8_t lin_checksum_classic(const uint8_t *data, size_t len)
{
    return lin_sum(0u, data, len);
}

uint8_t lin_checksum_enhanced(uint8_t id, const uint8_t *data, size_t len)
{
    /* IDs 0x3C/0x3D (diagnostic frames) always use classic. */
    if ((id &amp; 0x3Fu) &gt;= 0x3Cu)
        return lin_checksum_classic(data, len);
    return lin_sum(lin_pid(id), data, len);
}</code></pre>

<h3>Worked example 1: the specification's checksum, and a PID that fails parity</h3>

<p>LIN 2.2A section 2.8.3 sums the bytes 0x4A, 0x55, 0x93, 0xE5:</p>

<pre><code>0x4A + 0x55 = 0x9F
0x9F + 0x93 = 0x132 -&gt; carry -&gt; 0x33
0x33 + 0xE5 = 0x118 -&gt; carry -&gt; 0x19
checksum   = ~0x19  = 0xE6
check: 0x19 + 0xE6  = 0xFF</code></pre>

<p><code>lin_checksum_classic()</code> over those four bytes returns 0xE6. The specification adds that the arithmetic is the same whether the four bytes are four data bytes or "the protected identifier and three data bytes." Treat that as arithmetic only: 0x4A is not a valid PID. Its ID bits are 0x0A, and the correct PID for ID 0x0A is 0xCA (Table 2.4 and <code>lin_pid(0x0A)</code> agree). <code>lin_pid_ok(0x4A)</code> returns 0, so a responder would drop that header before looking at any data. That is the parity bits doing their job.</p>

<h3>Worked example 2: the same data under both checksum models</h3>

<p>Take ID 0x0A (PID 0xCA) with data 0x55, 0x93, 0xE5. Computed with the functions above and checkable by hand:</p>

<table>
  <thead>
    <tr><th>Model</th><th>Bytes summed</th><th>Sum with carry</th><th>Checksum</th></tr>
  </thead>
  <tbody>
    <tr><td>Enhanced</td><td>0xCA 0x55 0x93 0xE5</td><td>0x99</td><td>0x66</td></tr>
    <tr><td>Classic</td><td>0x55 0x93 0xE5</td><td>0xCE</td><td>0x31</td></tr>
  </tbody>
</table>

<p><strong>Failure case:</strong> a LIN 2.x responder publishes this frame with enhanced checksum 0x66, but the commander's configuration has the frame marked classic — for example after a LIN 1.3 part is replaced by a LIN 2.x part without updating the cluster description. The commander expects 0x31 and receives 0x66: a checksum error on every frame from that node, while the waveform is clean. The specification's own glossary lists "wrong checksum model" as one cause of a checksum error. When a node fails checksum consistently and never intermittently, check the model before the wiring.</p>

<p>Mixing versions has limits the specification spells out: a LIN 2.2 commander can run a cluster with LIN 1.3 responders by avoiding LIN 2.x features such as the enhanced checksum, but LIN 2.2 responders cannot operate with a LIN 1.3 commander, because the LIN 1.3 commander does not support the enhanced checksum.</p>

<h2>Frame timing and schedule tables</h2>

<p>The commander's schedule table decides which header goes out when. Each entry is a frame slot that is an integer multiple of the time base, which the specification says is usually 5 or 10 ms. When the table reaches its end it starts again; a switch to another table takes effect at the start of a frame slot. Because only the commander starts frames and the schedule is fixed, worst-case latency can be computed in advance — that determinism is a stated goal of the protocol.</p>

<p>The frame-length formulas, with T<sub>bit</sub> the nominal bit time:</p>

<pre><code>T_header_nominal   = 34 * T_bit            (14-bit break+delimiter, sync, PID)
T_response_nominal = 10 * (N_data + 1) * T_bit
T_frame_maximum    = 1.4 * (T_header_nominal + T_response_nominal)
T_frame_slot       &gt; jitter + T_frame_maximum</code></pre>

<h3>Worked example 3: sizing a slot for an 8-byte frame at 20 kbit/s</h3>

<p>Derived from the formulas above: T<sub>bit</sub> = 50 µs. Header 34 × 50 µs = 1.7 ms. Response 10 × 9 × 50 µs = 4.5 ms. Nominal frame 6.2 ms; maximum 1.4 × 6.2 = 8.68 ms. With a 5 ms time base the slot must be at least two ticks (10 ms), leaving 1.32 ms for jitter. A 2-byte frame at the same rate is 34 + 30 = 64 bit times, 3.2 ms nominal and 4.48 ms maximum, so it fits a single 5 ms tick only if jitter stays under 0.52 ms.</p>

<p>Beyond unconditional frames (IDs 0 to 59, always answered), LIN 2.x defines three special types:</p>

<ul>
  <li><strong>Event-triggered frames</strong>: several responders share one header and answer only if a signal in their frame was updated; each response reserves its first data byte for the protected identifier of the frame it carries, so subscribers can tell who answered. If two answer at once the response collides, and the commander's driver automatically runs a collision-resolving schedule table that polls each candidate individually, then returns to the previous table.</li>
  <li><strong>Sporadic frames</strong>: a slot shared by several commander-published frames, used only when one has updated signals; otherwise the slot is silent.</li>
  <li><strong>Diagnostic frames</strong>: 0x3C (master request) and 0x3D (slave response), always 8 data bytes, always classic checksum.</li>
</ul>

<h2>Sleep, wake-up, diagnostics and node configuration</h2>

<p><strong>Sleep.</strong> The commander puts the cluster to sleep with a go-to-sleep command: a 0x3C frame with the first data byte 0x00 and the other seven 0xFF. Responders also enter bus sleep on their own after 4 to 10 s of bus inactivity. By the classic checksum rule, that frame's checksum is 0x00 (derived: 0xFF summed seven times with carry stays 0xFF, inverted is 0x00).</p>

<p><strong>Wake-up.</strong> Any node may wake the cluster by driving the bus dominant for 250 µs to 5 ms.</p>

<p><strong>Transport layer.</strong> Diagnostics use the same message format as ISO 15765-2, the CAN transport layer, so a tester on the CAN backbone can reach LIN responders through the commander acting as gateway. Each PDU starts with a NAD (node address), then a PCI byte: single frame (up to 5 data bytes plus SID), or first frame and consecutive frames for messages up to 4095 bytes. There is no flow control on LIN; if the backbone tester needs flow-control PDUs, the commander generates them on the backbone side. After the PCI comes the service identifier (SID): 0xB0 to 0xB7 are node configuration services, the rest of 0x00 to 0xFE are diagnostics. NAD 0x7E is reserved as the functional address for diagnostics.</p>

<p><strong>Node configuration.</strong> LIN 2.2A's configuration services include Assign NAD (SID 0xB0, optional), Read by Identifier (0xB2, mandatory), Save Configuration (0xB6, optional) and Assign Frame Identifier Range (0xB7, mandatory). They exist so off-the-shelf responders can be dropped into a cluster and have their NAD and frame identifiers set in the vehicle.</p>

<h2>Building LIN on a UART</h2>

<p>Every byte field is a standard 8N1 UART character sent LSB first, so the data path is the same as in <a href="/posts/uart-explained/">UART explained</a>. The transceiver converts the logic-level TXD/RXD pair to the single open-drain bus line; TI's TLIN1029-Q1, for example, takes TXD from "LIN controller or SCI/UART" and returns an open-drain RXD. Three things need more than a plain UART.</p>

<h3>Sending the break</h3>

<p>An 8N1 character can hold the line low for at most 9 bit times (start bit plus eight 0 data bits) before the stop bit forces it high. A break needs 13. UARTs with a LIN mode handle this in hardware: on STM32F4, per <a href="https://www.st.com/resource/en/reference_manual/rm0090-stm32f405415-stm32f407417-stm32f427437-and-stm32f429439-advanced-armbased-32bit-mcus-stmicroelectronics.pdf">RM0090</a> section 30.3.8, setting <code>LINEN</code> in <code>USART_CR2</code> and then <code>SBK</code> sends 13 zero bits followed by a 1. The specification's own footnote warns that a UART can only produce whole bits, so the break delimiter can come out shorter than one bit time on the physical layer, and recommends a delimiter longer than one nominal bit.</p>

<h3>Detecting the break</h3>

<p>To a UART without LIN support, a break is a character whose start bit and eight data bits are all 0 and whose stop bit is also 0 — a framing error on what would decode as 0x00. Software that discards framing errors discards every frame start. RM0090 describes the hardware alternative: a break detector independent of the normal receiver, which sets the <code>LBD</code> flag after 10 or 11 consecutive 0 bits followed by a delimiter, selected by <code>LBDL</code> in <code>USART_CR2</code>. In LIN mode, a framing error (which "is the case for any break frame") stops the receiver until the break detector sees either a 1 or a delimiter.</p>

<p><strong>Failure case: a break threshold set to the nominal 13 bits.</strong> The commander sends at least 13 nominal bit times, but a responder measures in its own bit times. A responder whose RC oscillator runs 14% slow — the edge of the ±14% unsynchronized tolerance — sees 13 / 1.14 ≈ 11.4 of its own bit times (derived). That clears the 11-bit threshold the specification requires, which is why the threshold is 11 and not 13. Firmware that insists on 13 local bit times, for example by timing the low period in software, misses breaks from any commander that sends the minimum length whenever the responder's clock is slow. The symptom is missed headers that come and go with the clock's drift, not a total failure. On STM32 the compliant setting is <code>LBDL = 1</code> (11-bit detection).</p>

<h3>Auto-baud and tolerances</h3>

<p>A responder without a crystal measures the sync field in every frame. The physical layer specification's budget: commander within ±0.5% of nominal, a responder that does not synchronize within ±1.5%, an unsynchronized responder within ±14% (enough to detect the break), and within ±2% of the commander after synchronization. The bit sampling window is defined in sixteenths of a bit: for a UART with 16 samples per bit, the earliest sample point is 7/16 and the latest 9/16 of the bit.</p>

<p>On the transceiver side, the TLIN1029-Q1 adds TXD dominant time-out protection with a dominant state time-out of 20 to 80 ms, which limits how long a node whose TXD is stuck low can hold the bus dominant. A 13-bit break at 20 kbit/s is 0.65 ms (derived), far below that limit.</p>

<h2>LIN bus security: no authentication, and a gateway in the middle</h2>

<p>The LIN frame has no field for a sender identity, a counter or a MAC, and the checksum is a public function of the bytes — the distinction between an error check and an authenticity check is set out in <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature</a>. Anything that can drive the bus can therefore:</p>

<ul>
  <li>answer a header in place of the real publisher, or collide with it;</li>
  <li>send headers itself and act as a second commander;</li>
  <li>send the go-to-sleep frame (PID 0x3C, data 00 FF FF FF FF FF FF FF, checksum 0x00), which carries nothing that identifies its sender;</li>
  <li>issue node configuration requests such as Assign Frame Identifier Range (SID 0xB7), which are ordinary diagnostic frames.</li>
</ul>

<p>The bigger exposure is the gateway. The LIN transport layer was designed so a tester on the CAN backbone can run diagnostics on LIN responders through the commander. That makes the commander ECU a protocol gateway, and its routing rules decide whether an attacker who reaches the CAN side — the situation described in <a href="/posts/can-bus-security-weak-points/">CAN bus security weak points</a> — can also reconfigure or silence the LIN modules behind it. LIN itself cannot be fixed; the commander's filtering of backbone-originated diagnostic requests, and the responders' acceptance of configuration services outside a controlled mode, are where the controls go. In a vehicle program these belong in the threat analysis and the cybersecurity case under <a href="/posts/iso-21434-un-r155-ecu-firmware/">ISO/SAE 21434 and UN R155</a>, alongside the CAN-side controls.</p>

<h2>LIN cluster checklist</h2>

<ul>
  <li>Confirm every frame's checksum model in the description file matches the node's LIN version; 0x3C and 0x3D are always classic.</li>
  <li>Validate received PIDs with the parity rule before acting on them.</li>
  <li>Use a hardware LIN mode for break transmit and detect where available, with the 11-bit responder threshold.</li>
  <li>Size each schedule slot from T<sub>frame_maximum</sub> plus measured jitter, not from the nominal frame time.</li>
  <li>Keep the cluster at or below 16 nodes and 40 m, and check total bus capacitance against the 10 nF limit.</li>
  <li>Decide which backbone diagnostic requests the commander forwards to LIN, and whether responders accept configuration services outside the factory or workshop context.</li>
</ul>
`;
