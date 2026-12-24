import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "can-bus-security-weak-points",
  title: "CAN Bus Security: What 10 Years of Motor Control Taught Me About the Protocol's Weak Points",
  excerpt:
    "CAN was designed for trust between cooperating MCUs in a sealed enclosure. Every modern attack against it exploits the same assumption. Notes from a decade on the bench.",
  date: "May 26, 2026",
  dateISO: "2026-05-26",
  updated: "December 24, 2026",
  updatedISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "What does a CAN bus attack need to get started?",
      a: "A transmitting node on the bus. That can be physical — an OBD-II port, a service connector, a tapped harness — or a compromised ECU or connected unit reached remotely, as in the published 2015 Jeep work. Once a node can transmit, injection, spoofing and denial of service follow from the protocol itself.",
    },
    {
      q: "What is a bus-off attack?",
      a: "An attack that abuses CAN's error handling to push a healthy node off the bus. The attacker causes errors in a victim's transmissions, driving its transmit error counter up until it enters bus-off and stops transmitting. Cho and Shin demonstrated it at ACM CCS 2016; CANnon (IEEE S&P 2021) achieved remote shutdown from software on an unaltered automotive MCU by abusing peripheral clock gating.",
    },
    {
      q: "Does CAN FD or CAN XL fix CAN bus security?",
      a: "Not by themselves. CAN FD's larger payload makes room for an authenticator and freshness value, which is what AUTOSAR SecOC adds. For CAN XL, CAN in Automation is developing CANsec in CiA 613-2, an optional data-link-layer security add-on with a 16-byte authentication tag per frame. Classic CAN has neither.",
    },
    {
      q: "Is an intrusion detection system enough without SecOC?",
      a: "It is the deployable option on hardware that cannot afford authentication, and periodic control traffic gives timing-based detection something to work with. It detects rather than prevents, and published attacks were designed to evade it: Palanca et al. (DIMVA 2017) never transmit a complete frame, and CANnon's authors report error patterns indistinguishable from natural errors. Treat it as a compensating control you document, not an equivalent.",
    },
  ],
};

export const body = `
<p>CAN is a 1980s in-vehicle protocol that does exactly what it was designed to do, which is move short messages between cooperating microcontrollers inside a sealed metal box, reliably, in electrical noise, with no central arbiter. It is genuinely excellent at that. Every serious attack against it exploits the same thing: the assumption that everything on the bus is on your side.</p>

<p>I have written firmware for about ten years — motor control and connected industrial gear, mostly Cortex-M class parts running an RTOS or bare metal. For the last four of those, the work has mostly been some flavour of making an existing product talk to the cloud without burning it down.</p>

<p>That last sentence is where CAN becomes a security problem rather than a wiring problem. The products I am describing were designed as closed systems. The bus was internal, the enclosure was sealed, and the threat model was electrical noise. Then someone adds a gateway so the fleet can be monitored remotely, and a bus designed on the assumption that every participant is cooperative acquires a participant that is reachable from somewhere else. Nothing about the protocol changed. Everything about the assumption did.</p>

<h2>What is CAN bus?</h2>

<p>CAN (Controller Area Network) is a two-wire serial bus that lets microcontrollers exchange short messages without a central controller. Bosch developed it for in-vehicle networks in the 1980s, and it is standardised as ISO 11898: part 1 covers the data link layer, part 2 the high-speed physical layer. It is now used in cars, industrial machinery, medical equipment and building automation.</p>

<ul>
  <li><strong>Physical layer.</strong> A differential pair, CAN_H and CAN_L, terminated with 120 &Omega; at each end of the bus. A bit is either <em>dominant</em> (driven) or <em>recessive</em> (left to the terminators). If any node drives dominant, the bus reads dominant.</li>
  <li><strong>Frames.</strong> Classic CAN carries 0&ndash;8 data bytes, with an 11-bit identifier (CAN 2.0A) or a 29-bit extended identifier (CAN 2.0B), at up to 1 Mbit/s. CAN FD raises the payload to 64 bytes and lets the data phase run faster than the arbitration phase.</li>
  <li><strong>Arbitration.</strong> Nodes start transmitting at the same time and read the bus back bit by bit. A node that sends recessive but reads dominant has lost and backs off. Because 0 is dominant, the lowest identifier wins without a single bit being corrupted.</li>
</ul>

<p>That last property is why CAN is so reliable, and the next section explains why it is also why CAN is so easy to attack.</p>

<h2>The trust model, stated plainly</h2>

<p>Four properties define the security posture, and all four are consequences of good 1986 engineering decisions:</p>

<ol>
  <li><strong>It is a broadcast bus.</strong> Every node sees every frame. There is no addressing in the routing sense and no way to send a frame to one node.</li>
  <li><strong>There is no source identity.</strong> A frame carries an identifier describing what the message <em>is</em>, not which node sent it. Nothing prevents any node from transmitting any identifier.</li>
  <li><strong>Arbitration is by identifier value.</strong> Lower identifier wins the bus. Priority is a property of the message type, and it is enforced by the physical layer.</li>
  <li><strong>Error handling is cooperative.</strong> Any node that sees a malformed frame is expected to destroy it by asserting an error frame, and every node is expected to honour that.</li>
</ol>

<p>Read those as an attacker and each one is a primitive. The identifier is not an identity, so it is forgeable. Arbitration is a priority channel you can occupy. Error signalling is a mechanism for making other nodes disable themselves.</p>

<h2>Weak point one: arbitration as a denial channel</h2>

<p>A node that continuously transmits the lowest identifier in the system wins arbitration every time and starves everything below it. No protocol violation is required — this is arbitration behaving exactly as specified.</p>

<p>The sharper version uses the error-handling rules. CAN nodes maintain transmit and receive error counters and are required to remove themselves from the bus once the transmit counter crosses its threshold. An attacker who injects error frames timed to a specific victim's transmissions drives that victim's counter up until it takes itself off the bus. The bus stays healthy and one node goes silent — which is far harder to diagnose than a flooded bus, because from every other node's perspective nothing is wrong.</p>

<p>For a control system, a silent node is not a communications fault. It is a sensor that has stopped reporting while the loop keeps running on its last value.</p>

<h2>Weak point two: the identifier is not an identity</h2>

<p>Given bus access, any node can transmit any frame. The receiver's only inputs are the identifier and the payload, both of which the sender chose. So a spoofed frame is indistinguishable from a legitimate one at the protocol level, and defences built on identifier filtering are configuration, not authentication.</p>

<p>Two things make this worse in practice. Real frames repeat at a known period, so an attacker can learn the schedule by listening and place a spoofed frame in the window where the receiver expects one. And many receivers accept the most recent value for an identifier without checking that it arrived on time or in order, which makes replay trivially effective.</p>

<h2>Weak point three: the diagnostic path</h2>

<p>The diagnostic layer above CAN is usually where the real authority lives — reprogramming, calibration, actuator tests, bypassing interlocks. It is nominally protected by a seed-and-key exchange before privileged services are granted.</p>

<p>That exchange is a recurring source of trouble, for reasons that are organisational rather than cryptographic. The algorithm is frequently a fixed transform rather than a cryptographic primitive; the key is often identical across an entire product line, because per-unit keys require provisioning infrastructure; and the algorithm reaches every tooling vendor and workshop that needs to service the product, so its blast radius is enormous. Recovering one key can unlock a fleet.</p>

<p>If you inherited a seed-and-key implementation and cannot say where its key is provisioned per unit, assume it is shared, and assume the diagnostic layer is your real attack surface rather than the control frames everyone worries about.</p>

<h2>Weak point four: segmentation that is not</h2>

<p>The standard mitigation is architectural — put the untrusted interface behind a gateway and keep the control bus separate. This is correct and worth doing. It fails in specific, repeated ways: the gateway forwards more than its documentation claims; it routes diagnostic traffic across the boundary because a workshop tool needed it to; it runs a much larger software stack than the nodes it protects, making it the most attackable device on the network; and a debug or service connector downstream of it offers direct physical access to the protected bus.</p>

<p>A segmentation claim is only as good as a frame-level test of what actually crosses. It is worth measuring rather than assuming.</p>

<h2>CAN bus hacking: the attack taxonomy</h2>

<p>The weak points above map onto a short list of attack classes that the published research keeps returning to. Each has a primary paper worth reading in full.</p>

<table>
  <thead><tr><th>Attack</th><th>What the attacker does</th><th>Protocol property abused</th></tr></thead>
  <tbody>
    <tr><td>Injection</td><td>Transmits frames that receivers act on — actuator commands, mode changes</td><td>No source identity</td></tr>
    <tr><td>Spoofing / masquerade</td><td>Silences or replaces a legitimate sender and transmits its identifiers on its schedule</td><td>No source identity, predictable periods</td></tr>
    <tr><td>Replay</td><td>Records valid frames and retransmits them later</td><td>No freshness</td></tr>
    <tr><td>Flooding DoS</td><td>Saturates the bus with high-priority identifiers</td><td>Priority by identifier value</td></tr>
    <tr><td>Bus-off / error-frame attack</td><td>Forces errors in a victim's frames until fault confinement takes it offline</td><td>Cooperative error handling</td></tr>
    <tr><td>Diagnostic abuse</td><td>Uses diagnostic services (reprogramming, routine control) after defeating seed-and-key</td><td>Weak access control above CAN</td></tr>
  </tbody>
</table>

<h3>The research, in order</h3>

<ul>
  <li><strong>Hoppe, Kiltz and Dittmann</strong>, <a href="https://www.doi.org/10.1007/978-3-540-87698-4_21"><em>Security Threats to Automotive CAN Networks — Practical Examples and Selected Short-Term Countermeasures</em></a> (SAFECOMP 2008): early simulated attacks, starting with an electric window lift driven by malicious code added to an ECU on the bus. The extended 2011 journal version adds warning-light, airbag and gateway scenarios.</li>
  <li><strong>Koscher et al.</strong>, <a href="https://ieeexplore.ieee.org/document/5504804"><em>Experimental Security Analysis of a Modern Automobile</em></a> (IEEE S&amp;P 2010): an experimental evaluation on a production car, through the OBD-II port's direct access to the internal networks, that demonstrated how fragile the underlying system structure is.</li>
  <li><strong>Checkoway et al.</strong>, <a href="https://static.usenix.org/event/sec11/tech/full_papers/Checkoway.pdf"><em>Comprehensive Experimental Analyses of Automotive Attack Surfaces</em></a> (USENIX Security 2011): the follow-up on <em>how</em> an attacker reaches those networks from outside, organised by delivery vector — indirect physical access, short-range wireless and long-range wireless.</li>
  <li><strong>Miller and Valasek</strong>, <em>Remote Exploitation of an Unaltered Passenger Vehicle</em> (2015): remote control of a Jeep through its Uconnect connected head unit, presented at Black Hat USA 2015. Fiat Chrysler responded with a voluntary recall of roughly 1.4 million US vehicles (<a href="https://www.pbs.org/newshour/nation/fiat-chrysler-announces-recall-response-hackers-gaining-control-moving-car">PBS NewsHour</a>). The connected unit, not the bus, was the boundary that failed.</li>
  <li><strong>Cho and Shin</strong>, <a href="https://rtcl.eecs.umich.edu/rtclweb/assets/publications/2016/ktcho_busoff_CCS_16.pdf"><em>Error Handling of In-vehicle Networks Makes Them Vulnerable</em></a> (ACM CCS 2016): the bus-off attack, abusing CAN error handling to push healthy ECUs off the bus, shown on a prototype and two real vehicles, with a proposed defence.</li>
  <li><strong>Palanca, Evenchick, Maggi and Zanero</strong>, <a href="https://link.springer.com/10.1007/978-3-319-60876-1_9"><em>A Stealth, Selective, Link-layer Denial-of-Service Attack Against Automotive Networks</em></a> (DIMVA 2017): a selective DoS that never transmits a complete frame, so frame-level monitoring does not see it; ICS-CERT issued alert ICS-ALERT-17-209-01.</li>
  <li><strong>Kulandaivel, Jain, Guajardo and Sekar</strong>, <a href="https://users.ece.cmu.edu/~vsekar/assets/pdf/oakland21_cannon.pdf"><em>CANnon: Reliable and Stealthy Remote Shutdown Attacks via Unaltered Automotive Microcontrollers</em></a> (IEEE S&amp;P 2021): software on an unaltered automotive MCU abuses peripheral clock gating — a power-saving feature under software control — to freeze its CAN output and insert bits at chosen times, shutting down other ECUs. The authors argue earlier attacks could not be remote, stealthy and reliable at once.</li>
</ul>

<p>The last one matters most for firmware engineers: the attack needs no custom hardware, only software control of a compromised ECU — and the mitigations the authors list (forcing transmit buffers clear, removing clock gating from the CAN peripheral) are firmware and silicon decisions.</p>

<h2>The tools</h2>

<p>On Linux, SocketCAN exposes CAN controllers as network interfaces, and <a href="https://github.com/linux-can/can-utils">can-utils</a> provides the standard command-line tools. Bring an interface up and look before you touch anything:</p>

<pre><code class="language-bash"># bring up a 500 kbit/s interface (bitrate is your bus's, not a default)
sudo ip link set can0 up type can bitrate 500000

candump -tA can0              # every frame, absolute timestamps with date
candump -l can0               # write a log file for later replay
cansniffer -c can0            # show changing bytes per identifier
canbusload can0@500000        # bus load against the configured bitrate
cansend can0 123#DEADBEEF     # send one frame (id 0x123) — on a bench bus only
canplayer -I candump.log      # replay a recorded log
isotpdump -s 7e0 -d 7e8 can0  # follow an ISO-TP (diagnostic) exchange
</code></pre>

<p>A virtual interface (<code>ip link add dev vcan0 type vcan</code>) lets you test scripts without hardware. For decoding, <a href="https://github.com/cantools/cantools">cantools</a> is a Python package that parses DBC, KCD and ARXML databases and decodes live traffic:</p>

<pre><code class="language-bash">uv tool install cantools
cantools dump vehicle.dbc                         # list messages and signals
candump can0 | cantools decode vehicle.dbc        # decode live frames
</code></pre>

<p>Do this on a bench harness or a vehicle you own. Injecting frames on a moving vehicle or someone else's equipment is dangerous and, in most jurisdictions, illegal.</p>

<h2>What actually helps</h2>

<p>You cannot add source authentication to classic CAN without changing what is on the wire. The realistic options:</p>

<ul>
  <li><strong>Authenticate the frames.</strong> Append a truncated MAC plus a freshness value so a receiver can reject forged and replayed frames. This is the approach the automotive secure-onboard-communication designs take, and it is the only one that addresses the root cause.</li>
  <li><strong>Move to CAN FD.</strong> Classic CAN gives you eight payload bytes, and spending several of them on a MAC is often impossible. CAN FD's larger payload is what makes authentication practical.</li>
  <li><strong>Monitor the bus.</strong> Frame timing on a control bus is highly regular. Off-period frames, duplicate identifiers from two sources, and error-counter excursions are all detectable, and detection is deployable on existing hardware where authentication is not.</li>
  <li><strong>Provision per-unit keys.</strong> Whatever scheme you adopt, a shared fleet key converts one compromise into all of them.</li>
</ul>

<pre><code class="language-c">// Receiver side: authenticate before the value reaches control logic.
// Truncated MAC over (id, payload, freshness); freshness must advance.
if (!mac_verify_trunc(frame.id, frame.data, frame.dlc,
                      rx_freshness, frame.mac, &key)) {
    stats.auth_fail++;
    return;                 // drop; do not update the signal
}

if (frame.freshness <= last_freshness[frame.id]) {
    stats.replay++;
    return;                 // stale or replayed
}

last_freshness[frame.id] = frame.freshness;
signal_update(frame.id, frame.data);
</code></pre>

<p>Two costs are worth stating honestly. The MAC has to be computed inside the frame period on an MCU that is already busy, which is a real budget question and not a footnote. And freshness state has to survive resets and node restarts without desynchronising the bus, which is the part that consumes the schedule. The cryptography is the easy half.</p>

<h3>AUTOSAR SecOC</h3>

<p>The standardised form of "authenticate the frames" is AUTOSAR's <a href="https://www.autosar.org/fileadmin/standards/R22-11/CP/AUTOSAR_SWS_SecureOnboardCommunication.pdf">Secure Onboard Communication (SecOC)</a> module. The sender turns an Authentic I-PDU into a Secured I-PDU by appending an Authenticator (for example a MAC) and, optionally, a Freshness Value; the Authenticator is computed over the Data Identifier, the payload and the Freshness Value whether or not the Freshness Value is transmitted. Freshness comes from an external Freshness Manager, as counters or timestamps. The receiver verifies authenticity and freshness before passing the data on. The specification's predefined profiles show how far truncation goes on classic CAN — Profile 1 is "24Bit-CMAC-8Bit-FV", Profile 2 "24Bit-CMAC-No-FV" — which is the forgery-resistance-versus-payload trade-off stated in a profile name.</p>

<h3>CAN XL and CANsec</h3>

<p>CAN XL supports data fields of 1 to 2048 bytes. Its data link layer is now in <a href="https://www.iso.org/standard/86384.html">ISO 11898-1:2024</a>; CAN in Automation lists its own CiA 610-1 as withdrawn because the content is standardised there. For security, <a href="https://www.can-cia.org/can-knowledge/can-xl">CiA describes CANsec</a> as an optional data-link-layer add-on under development in CiA 613-2: a SEC bit in the control field flags a CANsec frame, a 4-byte header carries cipher control information, a secure channel ID and a freshness value, and a 16-byte trailer carries the authentication tag. It is a security layer in the CAN family's own data link layer rather than above it — but it helps only where every node on a segment speaks CAN XL, and it is still in development, so for most products shipping now SecOC or monitoring is the present-tense answer.</p>

<h3>Intrusion detection</h3>

<p>Detection on existing hardware has its own literature. Cho and Shin's <a href="https://kabru.eecs.umich.edu/rtclweb/assets/publications/2016/sec16-final165_final.pdf"><em>Fingerprinting Electronic Control Units for Vehicle Intrusion Detection</em></a> (USENIX Security 2016) fingerprinted each ECU's clock behaviour from the intervals of its periodic messages, which also identifies which ECU sent a malicious message — a partial answer to "the identifier is not an identity" without changing the frame format.</p>

<h2>Why this is now a compliance question</h2>

<p>A CAN-based product with any network-facing interface is a product with digital elements, and the essential requirements expect protection of the integrity of transmitted data and appropriate confidentiality and access control. "The protocol does not support authentication" describes the protocol, not a conformity position. Where authentication is genuinely infeasible, the defensible answer is a documented threat model plus compensating controls — segmentation you have tested, monitoring you actually run, per-unit diagnostic keys — rather than silence.</p>

<p>For road vehicles the frame is more specific: UN R155 requires a certified cybersecurity management system, and ISO/SAE 21434 is how ECU suppliers show their engineering supports it. <a href="/posts/iso-21434-un-r155-ecu-firmware/">ISO 21434 and UN R155 for ECU firmware</a> covers what that asks of the firmware team.</p>

<h2>What to do on Monday</h2>

<ul>
  <li>Put a logger on the control bus of a shipping product for an hour. Write down the identifiers, their periods, and which nodes should be transmitting each. Most teams do not have this document.</li>
  <li>Find out whether your diagnostic key is per-unit or per-product-line. If nobody knows, it is per-product-line.</li>
  <li>Test your gateway at frame level: transmit on the untrusted side and record what appears on the protected side. Compare against what the design says should cross.</li>
  <li>For one safety-relevant signal, work out what the receiver does with a value that is plausible but stale. If the answer is "uses it," you have a freshness problem independent of any attacker.</li>
</ul>
`;
