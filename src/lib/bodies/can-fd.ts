// v3.C — fundamentals: CAN FD vs Classical CAN.
// Primary keyword: "can fd". Secondaries: "can and can fd", "can fd vs can".
// Sources fetched 2027-01-01: Bosch "CAN with Flexible Data-Rate Specification" v1.0
// (April 2012, CAN Newsletter mirror); ST AN5348 Rev 7 "Introduction to FDCAN peripherals
// for STM32 MCUs"; CiA pages "Cyclic redundancy check in CAN frames", "CAN data link
// layer generations", "CAN XL", "CAN FD - the basic idea"; Microchip PIC18-Q84 data sheet
// 38.4.1 "ISO vs. Non-ISO CRC"; Microchip SAMA7G54 MCAN CC Control Register (CCCR);
// TI TCAN1042-Q1 (SLLSES9D) and TCAN1462-Q1 data sheets; Linux kernel SocketCAN
// documentation (networking/can.html); AUTOSAR PRS Secure Onboard Communication
// Protocol R22-11 (document 969).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "can-fd",
  title: "CAN FD vs CAN: Frame Format, CRC, Bit Rates and TDC",
  excerpt:
    "What CAN FD changes in the frame: FDF, BRS and ESI bits, the 64-byte DLC table, CRC-17/21, two bit rates, TDC, and ISO vs non-ISO mismatches.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Can Classical CAN and CAN FD nodes share one bus?",
      a: "Only while nobody sends a CAN FD frame. A CAN FD controller also speaks Classical CAN, so a mixed bus works for Classical frames. But a Classical-only controller cannot parse an FD frame: CiA states that such a legacy node destroys a received CAN FD frame by sending an error frame. The Bosch specification suggests using FD only in modes where the Classical nodes are kept in standby, such as end-of-line software download.",
    },
    {
      q: "What is the difference between ISO CAN FD and non-ISO CAN FD?",
      a: "Non-ISO CAN FD is the original Bosch v1.0 protocol. ISO 11898-1:2015 added a 3-bit Gray-coded stuff-bit count, protected by a parity bit, ahead of the CRC to fix a weakness in error detection. The two compute different CRC fields, so they reject each other's FD frames. CiA recommends ISO CAN FD for series products and says never to mix the two on one network.",
    },
    {
      q: "Do I need a new transceiver for CAN FD?",
      a: "For the data phase, usually yes. The transceiver has to be specified for the data bit rate you intend to use. TI's TCAN1042-Q1 family, for example, supports 2 Mbit/s CAN FD, with the G-suffix parts rated for 5 Mbit/s; signal-improvement (SIC) parts such as TCAN1462-Q1 are rated up to 8 Mbit/s and reduce ringing in complex topologies.",
    },
    {
      q: "Does CAN FD have remote frames?",
      a: "No. The RTR bit of Classical CAN is replaced by a dominant reserved bit (r1, also called RRS), and there are no remote frames in CAN FD format. A controller can still send Classical remote frames on the same bus.",
    },
    {
      q: "Is CAN FD more secure than Classical CAN?",
      a: "Not by itself. The protocol adds no authentication or encryption. What it adds is room: with up to 64 data bytes, a message authentication code and freshness value, as defined by AUTOSAR SecOC, fit alongside the signal data instead of consuming half of an 8-byte frame.",
    },
    {
      q: "What is CAN XL and do I need it instead?",
      a: "CAN XL is the third CAN data link layer generation, standardized in ISO 11898-1:2024. It carries data fields of 1 to 2048 bytes, and with CAN SIC XL transceivers reaches 20 Mbit/s and higher. It is aimed at a different bandwidth class; CAN FD remains the upgrade path for ECUs that outgrew 8 bytes and 1 Mbit/s.",
    },
  ],
};

export const body = `
<p><strong>CAN FD (CAN with flexible data rate) is the successor to Classical CAN that carries up to 64 data bytes per frame instead of 8, and can switch to a faster bit rate after arbitration is won.</strong> The arbitration phase runs at the same nominal rate as Classical CAN, so priority and collision handling work exactly as before; only the data phase, from the BRS bit to the CRC delimiter, goes faster. New control bits flag the frame as FD, a new DLC table encodes lengths above 8, and longer CRCs (17 and 21 bits) protect the longer frames. Bosch released the specification in 2012 and it was standardized in ISO 11898-1:2015.</p>

<p>The rest of this page walks through the frame bit by bit, the two bit-timing configurations and why transmitter delay compensation exists, the ISO vs non-ISO split that still catches projects out, what happens when a Classical-only controller shares the bus, and how the extra payload is used for authentication. If you need the security background first, <a href="/posts/can-bus-security-weak-points/">the weak points of CAN bus security</a> covers the trust model CAN FD inherits unchanged.</p>

<h2>What CAN FD changes in the frame</h2>

<p>The <a href="https://can-newsletter.org/assets/files/ttmedia/raw/e5740b7b5781b8960f55efcc2b93edf8.pdf">Bosch CAN FD Specification v1.0</a> keeps the start of the frame identical to Classical CAN — start of frame, 11- or 29-bit identifier — and changes the control field. The Bosch document names the new bits EDL and r0; ISO 11898-1 and most current vendor manuals, including ST's <a href="https://www.st.com/resource/en/application_note/an5348-introduction-to-fdcan-peripherals-for-stm32-mcus-stmicroelectronics.pdf">AN5348</a>, call them FDF and res. They are the same bits.</p>

<table>
  <thead>
    <tr><th>Bit</th><th>Classical CAN</th><th>CAN FD</th></tr>
  </thead>
  <tbody>
    <tr><td>RTR / r1 (RRS)</td><td>Dominant for data frames, recessive for remote frames</td><td>Always dominant reserved bit; no remote frames exist in FD format</td></tr>
    <tr><td>r0 / FDF (EDL)</td><td>Dominant r0</td><td>Recessive: this is what marks the frame as CAN FD</td></tr>
    <tr><td>res (r0 in Bosch v1.0)</td><td>—</td><td>Dominant reserved bit, always follows FDF</td></tr>
    <tr><td>BRS</td><td>—</td><td>Recessive: switch to the data bit rate. Dominant: stay at the nominal rate</td></tr>
    <tr><td>ESI</td><td>—</td><td>Dominant if the transmitter is error active, recessive if error passive</td></tr>
    <tr><td>DLC</td><td>4 bits, 0–8 bytes</td><td>4 bits, 0–64 bytes via a non-linear table</td></tr>
  </tbody>
</table>

<p>In a base-format (11-bit) frame FDF comes after IDE; in an extended-format (29-bit) frame it comes after r1. The falling edge from the recessive FDF bit to the dominant res bit matters twice: the Bosch specification performs a hard synchronization on it, and it is the edge the transmitter uses to measure its own transceiver loop delay (see TDC below).</p>

<p>ESI is a small but useful addition: every FD frame announces whether its sender is error active or error passive, so a gateway or logger can spot a degrading ECU from ordinary traffic.</p>

<h3>The DLC table: 9 to 15 no longer mean 8</h3>

<p>The DLC stays 4 bits wide. Codes 0 to 8 mean 0 to 8 bytes in both protocols. In Classical CAN, codes 9 to 15 also mean 8 bytes; in CAN FD they encode longer data fields (Bosch v1.0 DLC table; ST AN5348 Table 2):</p>

<table>
  <thead>
    <tr><th>DLC</th><th>0–8</th><th>9</th><th>10</th><th>11</th><th>12</th><th>13</th><th>14</th><th>15</th></tr>
  </thead>
  <tbody>
    <tr><td>Classical CAN</td><td>0–8</td><td>8</td><td>8</td><td>8</td><td>8</td><td>8</td><td>8</td><td>8</td></tr>
    <tr><td>CAN FD</td><td>0–8</td><td>12</td><td>16</td><td>20</td><td>24</td><td>32</td><td>48</td><td>64</td></tr>
  </tbody>
</table>

<p>The practical consequence is padding. A 9-byte payload needs DLC 9 and goes out as a 12-byte data field; a 33-byte payload needs DLC 14 and 48 bytes on the wire. The helper below picks the smallest DLC for a length; it compiles cleanly with <code>gcc -Wall -Wextra -std=c11</code>. On Linux you do not write this yourself: the <a href="https://www.kernel.org/doc/html/latest/networking/can.html">SocketCAN documentation</a> says drivers map DLC to length with <code>can_fd_dlc2len()</code> and <code>can_fd_len2dlc()</code>, and <code>struct canfd_frame</code> carries a plain length of 0 to 64 instead of a DLC.</p>

<pre><code>#include &lt;stdint.h&gt;

/* CAN FD: DLC code -&gt; data field length in bytes. */
static const uint8_t fd_dlc_to_len[16] = {
    0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 16, 20, 24, 32, 48, 64
};

/* Smallest DLC whose data field holds len bytes; -1 if len &gt; 64.
   The gap between len and fd_dlc_to_len[dlc] must be padded. */
int fd_len_to_dlc(unsigned len)
{
    for (int dlc = 0; dlc &lt; 16; dlc++)
        if (fd_dlc_to_len[dlc] &gt;= len)
            return dlc;
    return -1;
}

unsigned fd_dlc_len(unsigned dlc)
{
    return dlc &lt; 16u ? fd_dlc_to_len[dlc] : 0u;
}</code></pre>

<p>What to pad with is not arbitrary. The Bosch specification, describing a controller that handles fewer bytes than the frame requires, says the padding should be a constant pattern chosen so it does not cause stuff bits, giving 0xCC as the example. The same reasoning applies to application padding: 0xCC (binary 11001100) never produces five equal bits in a row.</p>

<h3>The CRC: three polynomials and stuff bits inside the check</h3>

<p>Classical CAN uses a 15-bit CRC. CAN FD adds two more, chosen by frame format and length. From the Bosch specification:</p>

<ul>
  <li><strong>CRC_15</strong>, 0xC599 (x<sup>15</sup>+x<sup>14</sup>+x<sup>10</sup>+x<sup>8</sup>+x<sup>7</sup>+x<sup>4</sup>+x<sup>3</sup>+1): all Classical-format frames.</li>
  <li><strong>CRC_17</strong>, 0x3685B (x<sup>17</sup>+x<sup>16</sup>+x<sup>14</sup>+x<sup>13</sup>+x<sup>11</sup>+x<sup>6</sup>+x<sup>4</sup>+x<sup>3</sup>+x+1): FD frames with a data field of up to 16 bytes.</li>
  <li><strong>CRC_21</strong>, 0x302899 (x<sup>21</sup>+x<sup>20</sup>+x<sup>13</sup>+x<sup>11</sup>+x<sup>7</sup>+x<sup>4</sup>+x<sup>3</sup>+1): FD frames with a data field longer than 16 bytes.</li>
</ul>

<p>Each gives a Hamming distance of 6, the same as Classical CAN, which <a href="https://can-cia.org/can-knowledge/cyclic-redundancy-check-crc-in-can-frames">CiA's CRC page</a> confirms. All three are computed concurrently from the start of frame, because a receiver does not know which one it needs until it has read FDF and the DLC.</p>

<p>Two stuffing changes matter more than the polynomials. First, in FD frames <strong>the stuff bits are included in the CRC calculation</strong>; in Classical frames they are not. Second, the CRC sequence itself uses <strong>fixed stuff bits</strong>: one before the first CRC bit and one after every fourth CRC bit, each the inverse of the bit before it. A receiver that finds a fixed stuff bit equal to its predecessor flags a stuff error. By that rule, a Bosch v1.0 CRC_17 field carries 5 fixed stuff bits and a CRC_21 field carries 6 (derived: one leading bit, plus one after bits 4, 8, 12, 16 and, for CRC_21, 20).</p>

<p>The checksum background — why a CRC detects bursts and what it cannot do against an attacker — is in <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature</a>. CAN FD's CRC is an error-detection code; it authenticates nothing.</p>

<h2>ISO CAN FD vs non-ISO CAN FD</h2>

<p>The Bosch v1.0 frame did not survive standardization unchanged. ISO 11898-1:2015 inserted a <strong>stuff-bit count</strong> before the CRC as an additional safeguard for error detection. According to CiA, it is 3 bits, transmitted in Gray code and protected by a parity bit, with the following fixed stuff bit acting "so to speak" as a second parity bit. Microchip's PIC18-Q84 data sheet (<a href="https://onlinedocs.microchip.com/oxy/GUID-7112B2B7-9230-4367-BBFB-942C5B51D8BF-en-US-15/GUID-B450C10C-7D95-44C5-BB33-51988FC0E978.html">section 38.4.1</a>) describes the count as "added to fix a minor issue in the error detection."</p>

<p>The result is two incompatible protocols that use the same polynomials:</p>

<ul>
  <li><strong>ISO CAN FD</strong>: ISO 11898-1 compliant, with stuff-bit count.</li>
  <li><strong>Non-ISO CAN FD</strong>: the original Bosch v1.0 format, without it.</li>
</ul>

<p>CiA's guidance is unambiguous: use only ISO CAN FD products in series designs, and "never mix ISO CAN FD and non-ISO CAN FD devices." Classical frames are unaffected, so a mixed bus that only ever sends Classical frames still works — which is exactly why the mismatch can survive until the first FD frame.</p>

<p>Many controllers can do both, and the selection bit is easy to get wrong:</p>

<ul>
  <li>Bosch M_CAN (as documented for Microchip's SAMA7G54): <code>CCCR.NISO</code>, bit 15. 0 = ISO 11898-1 (the default), 1 = Bosch v1.0 (<a href="https://onlinedocs.microchip.com/oxy/GUID-999BFD8D-CFE5-4F54-AF70-76475125B7FB-en-US-2/GUID-1648F4C8-8537-4622-ABD2-84EC0FACFF2B.html">MCAN CCCR</a>). The same register holds <code>FDOE</code> (bit 8, FD operation enable) and <code>BRSE</code> (bit 9, bit rate switching enable).</li>
  <li>Microchip PIC18-Q84 CAN FD module: <code>ISOCRCEN</code> (<code>C1CON[5]</code>) selects the ISO CRC.</li>
  <li>Linux SocketCAN: <code>fd-non-iso on|off</code>, for controllers that can switch.</li>
</ul>

<h2>Two bit rates: nominal and data</h2>

<p>A CAN FD controller holds two bit-timing configurations. The Bosch specification sets the ranges:</p>

<ul>
  <li><strong>Nominal bit time</strong>: SYNC_SEG 1 time quantum; PROP_SEG and PHASE_SEG1 programmable from 1 to 32 or more quanta.</li>
  <li><strong>Data bit time</strong>: SYNC_SEG 1 quantum; PROP_SEG 0 to 8 quanta; PHASE_SEG1 1 to 8 quanta.</li>
</ul>

<p>Everything up to the BRS bit runs at the nominal rate. If BRS is recessive, the controller switches immediately after the BRS sample point and stays fast until the CRC delimiter, then drops back. The BRS and CRC delimiter bits are therefore of intermediate length: their sum equals one nominal bit plus one data bit. Error frames, the ACK field, end of frame and every Classical frame use the nominal rate.</p>

<p>How fast the data phase can go is set by the physical layer, not the protocol. ST's AN5348 lists the STM32 FDCAN at up to 1 Mbit/s for arbitration and up to 8 Mbit/s for data. On the transceiver side, TI's <a href="https://www.ti.com/lit/ds/symlink/tcan1042-q1.pdf">TCAN1042-Q1</a> family is specified for CAN FD up to 2 Mbit/s, with G-suffix parts for 5 Mbit/s; the <a href="https://www.ti.com/lit/ds/symlink/tcan1462-q1.pdf">TCAN1462-Q1</a>, a signal-improvement (SIC) transceiver meeting CiA 601-4, is rated up to 8 Mbit/s and suppresses ringing at the dominant-to-recessive edge in topologies with unterminated stubs. <a href="https://can-cia.org/can-knowledge/can-fd-the-basic-idea">CiA</a> gives a 1:8 arbitration-to-data ratio as an example that yields roughly six times the throughput.</p>

<p>On Linux, both configurations are set in one command, as shown in the kernel docs:</p>

<pre><code>ip link set can0 up type can bitrate 500000 sample-point 0.75 \\
        dbitrate 4000000 dsample-point 0.8 fd on</code></pre>

<p>Enabling <code>fd on</code> switches the interface MTU from 16 (<code>CAN_MTU</code>) to 72 (<code>CANFD_MTU</code>), and a raw socket only sees FD frames after setting <code>CAN_RAW_FD_FRAMES</code>, which is off by default.</p>

<h2>Transmitter delay compensation (TDC)</h2>

<p>Every CAN transmitter reads back its own bits and flags a bit error if the value on the bus differs from what it sent. In Classical CAN that check happens at the sample point, which is fine because a bit is long compared with the transceiver's TXD-to-RXD loop delay. In the data phase it stops being fine. The Bosch specification puts it directly: without compensation, the data bit rate is limited because the transmitter detects a bit error if it cannot receive its own bit by that bit's sample point.</p>

<p>TDC moves the transmitter's check to a <strong>secondary sample point (SSP)</strong>. The controller measures the loop delay in every transmitted frame, at the FDF-to-res edge, then checks each data-phase bit at measured delay plus a configured offset. It is used only by the transmitter and only in the data phase. On STM32 (AN5348), TDC is enabled with the <code>TDC</code> bit in <code>FDCAN_DBTP</code>, the offset goes in <code>TDCO[6:0]</code> of <code>FDCAN_TDCR</code>, the measurement resolution is one minimum time quantum, and compensation is always disabled during arbitration. Linux exposes the same two values as TDCV and TDCO, for example <code>tdc-mode auto tdco 15</code>.</p>

<h3>Worked example: when TDC stops being optional</h3>

<p>The TCAN1042-Q1 data sheet specifies total loop delay (TXD to RXD) at up to 160 ns recessive-to-dominant and 175 ns dominant-to-recessive, typical 100 ns and 110 ns, under its stated test load. Take the 0.8 data sample point from the kernel example above. The arithmetic below is derived from those figures and ignores clock tolerance and ringing:</p>

<table>
  <thead>
    <tr><th>Data bit rate</th><th>Bit time</th><th>Sample point at 80%</th><th>vs 175 ns max loop delay</th></tr>
  </thead>
  <tbody>
    <tr><td>2 Mbit/s</td><td>500 ns</td><td>400 ns</td><td>Own bit is back in time; TDC not strictly needed</td></tr>
    <tr><td>5 Mbit/s</td><td>200 ns</td><td>160 ns</td><td>Own bit can arrive after the sample point: bit errors without TDC</td></tr>
  </tbody>
</table>

<p>Conclusion: at 5 Mbit/s with a transceiver at the edge of its delay spec, a transmitter without TDC can see bit errors on its own frames, raise error frames and eventually go error passive, while the bus itself is electrically fine. Because the data sheet's typical and maximum loop delays differ by 60 ns or more, the same design can pass on one board and fail on another. Enable TDC whenever the data phase is fast enough that the loop delay approaches the sample point, and set the offset so the SSP lands in the stable middle of the received bit.</p>

<h2>Mixed networks: Classical nodes on an FD bus</h2>

<p>Every CAN FD controller must also be a compliant Classical CAN controller; that is a condition of the Bosch specification. The reverse is not true. A controller that only knows Classical CAN sees the recessive FDF bit where it expects r0 — and since CAN receivers accept reserved bits of either value, it reads on into a frame it cannot parse. <a href="https://can-cia.org/can-knowledge/can-data-link-layer-generations">CiA</a> states the outcome plainly: a legacy node "destroys a received CAN FD frame by sending an error frame."</p>

<p>That is not a cosmetic problem. One unmodified Classical node is enough to stop every FD frame on the segment. The options are:</p>

<ul>
  <li>Replace or upgrade every controller on the segment before the first FD frame is sent.</li>
  <li>Use FD only in operating modes where the Classical nodes are silent. The Bosch specification gives end-of-line software download as the example, with Classical controllers kept in standby.</li>
  <li>Split the network and put a gateway between the Classical and FD segments.</li>
</ul>

<h3>Failure case: a flash tool that breaks the bus</h3>

<p>Consider a service tool that switches to CAN FD for fast reprogramming on a vehicle network where one body module still has a Classical-only controller. Every FD frame the tool sends is destroyed by that module's error frame, so the download cannot complete. What the tool reports is error frames on its FD traffic, not a message naming the module responsible. The fix is procedural (put the module in standby or isolate it) or architectural (segment the bus). The lesson is that "CAN FD compatible" describes a controller, not a network.</p>

<h2>Three mismatches that look the same on a scope</h2>

<p>These three CAN FD bring-up failures produce the same symptom — FD frames with error frames on top, Classical frames fine — and differ in cause:</p>

<ol>
  <li><strong>ISO vs non-ISO.</strong> One node computes the CRC field with the stuff-bit count and one without. Every FD frame fails the CRC at the other node. Check <code>NISO</code>, <code>ISOCRCEN</code> or the equivalent on every node, and the <code>fd-non-iso</code> setting on any Linux interface, including test tools.</li>
  <li><strong>BRS with poor TDC at a high data rate.</strong> The transmitter flags bit errors on its own frames. Receivers may see nothing wrong until the transmitter's error flag arrives. The clue is that errors track data bit rate: drop <code>dbitrate</code> and they vanish.</li>
  <li><strong>A Classical node on the segment.</strong> Errors appear on every FD frame from every sender. The clue is that clearing BRS does not help: the frame is still FD format.</li>
</ol>

<p>A logic analyzer with a CAN FD decoder configured for both bit rates shows which node raises the first error flag and where in the frame, which is usually enough to pick between the three.</p>

<h2>SecOC on CAN FD: room for a MAC</h2>

<p>CAN FD inherits everything about Classical CAN's trust model: any node can send any identifier, there is no sender authentication, and arbitration can be abused for denial of service. <a href="/posts/can-bus-security-weak-points/">CAN bus security weak points</a> covers those in depth; CAN FD changes none of them. What it changes is the budget for fixing them in software.</p>

<p>AUTOSAR's Secure Onboard Communication (SecOC) adds an authenticator — typically a MAC — and optionally a freshness value to each protected message. The <a href="https://www.autosar.org/fileadmin/standards/R22-11/FO/AUTOSAR_PRS_SecOcProtocol.pdf">SecOC protocol specification (R22-11)</a> proposes AES-CMAC with keys of at least 128 bits, allows the MAC to be truncated to its most significant bits, and notes that MAC sizes of 64 bits and above are considered by NIST to provide sufficient protection against guessing attacks. It also defines compact profiles: Profile 1 transmits the 8 least significant bits of the freshness value and the 24 most significant bits of the CMAC.</p>

<h3>Worked example: fitting SecOC into a frame</h3>

<p>Byte counts below are derived from the SecOC profile lengths and the DLC table:</p>

<table>
  <thead>
    <tr><th>Case</th><th>Bytes needed</th><th>Classical CAN (8 max)</th><th>CAN FD</th></tr>
  </thead>
  <tbody>
    <tr><td>4-byte signal + Profile 1 (1-byte FV, 3-byte MAC)</td><td>8</td><td>Fits, nothing spare</td><td>DLC 8</td></tr>
    <tr><td>8-byte signal + Profile 1</td><td>12</td><td>Does not fit: split or shrink the signal</td><td>DLC 9, 12-byte field, no padding</td></tr>
    <tr><td>8-byte signal + 64-bit MAC + 1-byte FV</td><td>17</td><td>Does not fit</td><td>DLC 11, 20-byte field, 3 bytes padding</td></tr>
  </tbody>
</table>

<p>Conclusion: on Classical CAN, a 24-bit truncated MAC already costs half the frame, and a MAC at the length NIST considers sufficient against guessing does not fit beside any useful signal. On CAN FD it fits with room to spare. That is a concrete engineering reason to plan FD and SecOC together, and it matters when an ECU's cybersecurity case under <a href="/posts/iso-21434-un-r155-ecu-firmware/">ISO/SAE 21434 and UN R155</a> relies on message authentication as a control. Freshness and key management are still the hard part; the payload just stops being the excuse.</p>

<h2>CAN XL, briefly</h2>

<p>CAN XL is the third data link layer generation. <a href="https://can-cia.org/can-knowledge/can-xl">CiA</a> lists data fields from 1 to 2048 bytes, standardization in ISO 11898-1:2024, and bit rates of 20 Mbit/s and higher with CAN SIC XL transceivers (CiA 610-3). CAN XL nodes can send and receive all frame formats in ISO 11898-1:2024, including Classical and FD. A data-link-layer security protocol, CANsec, is under development in CiA 613-2. For an ECU that has outgrown 8 bytes and 1 Mbit/s, CAN FD is the nearer step.</p>

<h2>CAN FD bring-up checklist</h2>

<ul>
  <li>Confirm every controller on the segment is CAN FD capable, and list any Classical-only node that will be present when FD frames are sent.</li>
  <li>Set ISO mode everywhere: <code>NISO = 0</code> on M_CAN, <code>ISOCRCEN = 1</code> on PIC18-Q84, <code>fd-non-iso off</code> on Linux. Check the bus analyzer as well.</li>
  <li>Choose a data bit rate the transceivers are rated for, and read the loop-delay figures in their data sheets.</li>
  <li>Enable TDC when the data bit time gets close to the loop delay, and set the offset near the middle of the data bit.</li>
  <li>Keep sample points consistent across nodes for both configurations.</li>
  <li>Pad short payloads to the next DLC with a stuff-neutral byte such as 0xCC, and make receivers ignore padding.</li>
  <li>Bring up with BRS off first (FD frames at the nominal rate), then enable BRS. That splits frame-format problems from timing problems.</li>
  <li>Plan the SecOC layout in the DLC table before freezing the message catalogue.</li>
</ul>

<p>LIN is the low-cost sub-bus that typically hangs off a CAN or CAN FD backbone; <a href="/posts/lin-bus/">the LIN bus page</a> covers its frame, checksum and the gateway exposure it creates.</p>
`;
