// v3.C — fundamentals: what is Zigbee, for the firmware engineer building the device.
// Primary keyword: "what is zigbee". Secondaries: "zigbee", "zigbee install code",
// "zigbee trust center", "zigbee vs thread".
// Sources fetched 2027-01-01: Zigbee Specification 05-3474-23 (Revision 23, CSA, 2023-03-15,
// csa-iot.org PDF); csa-iot.org Zigbee solution page; CSA Matter FAQ; Silicon Labs Zigbee docs
// (Zigbee 3.0, standard security, installation code security use / format / CRC / worked
// example, end devices and polling, ZCL overview, Wi-Fi coexistence fundamentals: Wi-Fi impact
// and unmanaged coexistence); NXP JN-AN-1079 "Co-existence of IEEE 802.15.4 at 2.4 GHz";
// Zillner, "ZigBee Exploited" white paper, Black Hat USA 2015; CRC RevEng 16-bit catalogue;
// SmartThings ZCL On/Off cluster reference; Regulation (EU) 2024/2847; Delegated Regulations
// (EU) 2022/30 and 2023/2444.
// The install-code CRC C code was compiled (gcc -Wall -Wextra -std=c11) and run: it reproduces
// the RevEng check value and both Silicon Labs example CRCs. The AES-MMO derivation was checked
// with a short script against the Silicon Labs example link key.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "what-is-zigbee",
  title: "What Is Zigbee? Stack, Roles, Keys and Install Codes",
  excerpt:
    "Zigbee is a low-power 802.15.4 mesh with its own network, security and cluster layers. Roles, the ZigBeeAlliance09 key, install codes and Wi-Fi overlap.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is Zigbee the same as Thread?",
      a: "No. Both run on the IEEE 802.15.4 radio, which is why one chip can often run either, but the layers above the MAC are different. Zigbee has its own network layer, APS layer and Zigbee Cluster Library; it does not carry IP. Thread is an IPv6 mesh with no application layer of its own, which is why Matter runs on top of it. A Zigbee device and a Thread device on the same channel cannot talk to each other.",
    },
    {
      q: "Can Matter run on Zigbee?",
      a: "No. Matter runs over IP (Thread, Wi-Fi or Ethernet), and the CSA's Matter FAQ says there is no native interoperability between Matter and Zigbee devices. Zigbee products reach a Matter ecosystem through a bridge that is a Zigbee coordinator on one side and a Matter node on the other. The data models are close relatives: Matter's borrows heavily from the Zigbee Cluster Library.",
    },
    {
      q: "Is the ZigBeeAlliance09 key a vulnerability?",
      a: "It is a published constant, so anything protected only by it is protected by nothing. The Zigbee specification defines it as the default centralized-security global Trust Center link key and describes joining with it as a moment of insecurity. If a device joins with that key and the Trust Center sends the network key encrypted under it, anyone who captured the join can decrypt the network key. Use install-code-derived keys or Revision 23 dynamic link key negotiation, and make sure the joiner replaces its initial link key after joining.",
    },
    {
      q: "Do Zigbee 3.0 devices require install codes?",
      a: "Support for them is part of Zigbee 3.0, but a network is not forced to use them. Silicon Labs' Zigbee 3.0 overview describes an install-code-derived link key as one of the keys a device may join with, alongside default keys for centralized and distributed networks; the Trust Center can be configured to accept only install-code joins. When install codes are used in a Zigbee 3.0 network they are 16 bytes plus a 2-byte CRC.",
    },
    {
      q: "Which Zigbee channel should I use next to Wi-Fi?",
      a: "One that falls between the Wi-Fi channels actually in use, as far from strong Wi-Fi as possible. Against the North American Wi-Fi plan of channels 1, 6 and 11, Zigbee channels 15, 20, 25 and 26 sit in the gaps, derived from the channel tables in NXP's JN-AN-1079; channels 25 and 26 need reduced transmit power in North America, per Silicon Labs. Let the coordinator pick the quietest of those at formation rather than hard-coding one.",
    },
  ],
};

export const body = `
<p>Zigbee is a low-power wireless mesh networking standard from the Connectivity Standards Alliance (CSA), built on the IEEE 802.15.4 radio, mostly in the 2.4 GHz band. It defines the whole stack above the radio: a network layer that forms and routes a mesh of coordinator, routers and end devices; an application support layer that carries Zigbee's security; and the Zigbee Cluster Library, the shared vocabulary of attributes and commands that lets a switch from one vendor control a light from another. Zigbee does not use IP. Security rests on 128-bit AES keys, and most real-world Zigbee weaknesses come from how those keys are delivered when a device joins.</p>

<p>This page is written for the engineer putting Zigbee into a product: what each layer does, which role to build, how the Trust Center hands out keys, why the well-known default key and install codes matter, and where Zigbee sits next to Thread and Matter.</p>

<h2>The Zigbee stack, layer by layer</h2>

<p>The current core document is the <a href="https://csa-iot.org/wp-content/uploads/2023/04/05-3474-23-csg-zigbee-specification-compressed.pdf">Zigbee Specification, Revision 23</a> (document 05-3474-23, March 2023). It places Zigbee's own layers on top of the IEEE 802.15.4 PHY and MAC:</p>

<table>
  <thead><tr><th>Layer</th><th>Defined by</th><th>Job</th></tr></thead>
  <tbody>
    <tr><td>Application objects and ZCL</td><td>Zigbee Cluster Library, device specs</td><td>Clusters, attributes and commands on endpoints</td></tr>
    <tr><td>ZDO (Zigbee Device Object)</td><td>Zigbee spec</td><td>The device's role, discovery, binding, security relationships; lives on endpoint 0</td></tr>
    <tr><td>APS (application support sub-layer)</td><td>Zigbee spec</td><td>End-to-end delivery between endpoints, link-key security, key transport</td></tr>
    <tr><td>NWK</td><td>Zigbee spec</td><td>Network formation, joining, addressing, mesh routing, network-key security</td></tr>
    <tr><td>MAC</td><td>IEEE 802.15.4</td><td>Channel access (CSMA-CA), beacons, acknowledged frames</td></tr>
    <tr><td>PHY</td><td>IEEE 802.15.4</td><td>868/915 MHz or 2.4 GHz radio</td></tr>
  </tbody>
</table>

<p>The specification says the PHY operates in two frequency ranges, 868/915 MHz and 2.4 GHz, with the 2.4 GHz PHY used virtually worldwide. NXP's application note <a href="https://www.nxp.com/docs/en/application-note/JN-AN-1079.pdf">JN-AN-1079</a> tabulates the 2.4 GHz band as 2400–2483.5 MHz, O-QPSK modulation, 16 channels, 250 kbps; the channels are numbered 11 to 26, from 2405 MHz to 2480 MHz in 5 MHz steps. The specification itself uses the 250 kbps rate when it converts octet durations to time: N × (8/250000) × 1000 milliseconds for N octets. The CSA's <a href="https://csa-iot.org/all-solutions/zigbee/">Zigbee page</a> describes AES-128 encryption and authentication, certificates and elliptic-curve cryptography as the security building blocks, and lists Zigbee 4.0 and Zigbee Direct (smartphone interaction with a Zigbee network) as current work.</p>

<h2>Coordinator, router, end device</h2>

<p>The specification's definitions are short and worth knowing exactly:</p>

<ul>
  <li><strong>Zigbee coordinator:</strong> an IEEE 802.15.4 PAN coordinator. It starts the network and chooses key network parameters. In the centralized security model the specification has a coordinator and a Trust Center form and manage the network.</li>
  <li><strong>Zigbee router:</strong> an 802.15.4 full-function device that is not the coordinator, can route messages between devices and accepts associations from children.</li>
  <li><strong>Zigbee end device:</strong> an 802.15.4 reduced- or full-function device that is neither coordinator nor router. It talks only through its parent.</li>
</ul>

<p>The network layer supports star and mesh topologies. In a mesh, the coordinator starts the network and routers extend it; the specification notes that routers in mesh networks do not emit regular 802.15.4 beacons. The design choice for your product mirrors Thread's: anything on mains power should be a router so it strengthens the mesh; a battery device should be a sleepy end device.</p>

<p>Sleepy end devices carry the timing constraints. Silicon Labs' <a href="https://docs.silabs.com/zigbee/9.0.2/zigbee-concepts-network/end-devices">end devices and polling</a> page explains them. A poll is a data request from the end device to its parent, and it serves two purposes: a keep-alive so the device is not aged out of the parent's child table, and a fetch of any messages the parent is holding. The parent holds a message for <code>EMBER_INDIRECT_TRANSMISSION_TIMEOUT</code>, 7.68 seconds by default, so a device that must receive unsolicited messages or APS acknowledgements has to poll within that window. Every end device must also poll at least once within the End Device Poll Timeout or the parent removes it. Silicon Labs recommends a short poll interval of 1 second or less while a response is expected, with fast polling lasting 3 seconds by default.</p>

<h2>Zigbee 3.0 and the Zigbee Cluster Library</h2>

<p>Before Zigbee 3.0, products were certified against separate application profiles (Home Automation, Light Link and others) that did not always interoperate. Silicon Labs' <a href="https://docs.silabs.com/zigbee/8.2.1/zigbee-fundamentals/08-zigbee-3-0">Zigbee 3.0 overview</a> says Zigbee 3.0 unites the application profiles into one common application layer. Its most important new document is the Base Device Behavior specification, which defines mandatory and optional behavior for commissioning, network security, ZDO command handling, reporting, MAC data polling and persistent data. The suite includes the sixth revision of the Zigbee Cluster Library (document 15-02017) and mandates Green Power proxy support.</p>

<p>The ZCL is where interoperability lives. Silicon Labs' <a href="https://docs.silabs.com/zigbee/9.0.1/zigbee-concepts/zcl-overview">ZCL overview</a> describes a cluster as a function expressed through attributes and commands in a client/server model: the server holds the attributes, the client reads or changes them. Each attribute has a 16-bit identifier, a data type, an access mode, a default and a mandatory/optional status. Manufacturer-specific clusters must use IDs 0xFC00–0xFFFE. In the SmartThings <a href="https://developer.smartthings.com/docs/edge-device-drivers/zigbee/generated/clusters/OnOff.html">On/Off cluster reference</a>, the On/Off cluster is 0x0006, its OnOff attribute is 0x0000, and Off, On and Toggle are commands 0x00, 0x01 and 0x02. The specification reserves endpoint 0 for the device application (the ZDO) and endpoints 241–254 for Device or CSA-agreed common functions, so application clusters go on the endpoints outside those ranges.</p>

<h2>Keys and the Trust Center</h2>

<p>Section 4.2.1.2.1 of the specification defines the key model. Unicast application traffic between two devices is secured with a 128-bit <strong>link key</strong> shared by those two devices. Broadcasts and all network-layer traffic are secured with a 128-bit <strong>network key</strong> shared by every device in the network. A device acquires the network key only by key transport; it acquires link keys by key transport or by pre-installation, for example in the factory. Network-layer frame protection uses AES with CCM*.</p>

<p>The <strong>Trust Center</strong> is the gatekeeper: in a centralized network it decides who may join and delivers the network key. Silicon Labs' <a href="https://docs.silabs.com/zigbee/8.2.2/zigbee-security/03-standard-security">standard security</a> page describes the join: the Trust Center sends the network key encrypted with the joining device's preconfigured link key. Zigbee 3.0 also allows a distributed security network with no Trust Center, where any router can admit a device using a single global link key.</p>

<table>
  <thead><tr><th>Key (spec Table 4-1)</th><th>Used for</th></tr></thead>
  <tbody>
    <tr><td>Centralized security global Trust Center link key</td><td>Joining centralized networks; the default value is ZigBeeAlliance09</td></tr>
    <tr><td>Distributed security global link key</td><td>Joining distributed networks</td></tr>
    <tr><td>Install code link key</td><td>A unique per-device Trust Center link key derived from the device's install code</td></tr>
    <tr><td>Device-specific Trust Center link key</td><td>Trust Center commands and application encryption after joining</td></tr>
    <tr><td>Application link key</td><td>Encryption between two devices, neither of them the Trust Center</td></tr>
  </tbody>
</table>

<h2>ZigBeeAlliance09, and why install codes replaced it</h2>

<p>The specification fixes the default centralized-security global Trust Center link key as the 16 bytes <code>5A 69 67 42 65 65 41 6C 6C 69 61 6E 63 65 30 39</code>, which is the ASCII string "ZigBeeAlliance09". Its own joining overview calls a join with the well-known key "a moment of insecurity that may be acceptable to the Trust Center", and offers the alternative of requiring install-code-derived keys, passed out of band to the Trust Center before joining.</p>

<p>Tobias Zillner's <a href="https://www.blackhat.com/docs/us-15/materials/us-15-Zillner-ZigBee-Exploited-The-Good-The-Bad-And-The-Ugly-wp.pdf">"ZigBee Exploited"</a> white paper (Black Hat USA 2015) showed what that moment costs. The Home Automation profile's startup attribute set listed this default key and set "Default Link Key Join" to true as a fallback; the profile required the network key to be transported under the default key when the joining device was unknown. If an attacker sniffs such a join, the paper says, the active network key is compromised and so is the confidentiality of the whole network. The Light Link profile also fell back to the default key. Because the window only opens during a join, the paper describes jamming the channel so a user re-pairs the device, then capturing the key. Its assessed home automation system could not change the network key at all, and no key rotation was seen over eleven months. Its recommendation: the default Trust Center link key should not be used, because it provides the same security as unencrypted key transport.</p>

<p>The specification has moved in three steps since:</p>

<ul>
  <li><strong>Install codes.</strong> A per-device secret printed on or shipped with the device, hashed into a unique preconfigured link key that only that device and the Trust Center know.</li>
  <li><strong>Revision 21: mandatory link key update.</strong> The joiner must replace its initial Trust Center link key with a new one after joining (the Key Assignment mechanism), whether the initial key was the well-known one or install-code-derived. This stops an attacker who later learns the initial key from using it.</li>
  <li><strong>Revision 23: dynamic link key negotiation.</strong> A key is negotiated before the device receives the network key, using ECDHE or SPEKE on Curve25519, either anonymously with a well-known passphrase or authenticated with install codes or a secret passphrase.</li>
</ul>

<h3>How an install code becomes a link key</h3>

<p>Silicon Labs' <a href="https://docs.silabs.com/zigbee/8.2.3/using-installation-codes-with-zigbee-devices/03-installation-code-format">installation code format</a> page says Zigbee 3.0 networks require 16-byte install codes with a 2-byte CRC appended, little-endian, so the user sees 18 bytes. The <a href="https://docs.silabs.com/zigbee/8.2.3/using-installation-codes-with-zigbee-devices/04-installation-code-crc">CRC page</a> describes the check: the Trust Center computes the CRC over every byte except the last two and compares; it gives the example code <code>83FE D340 7A93 9723 A5C6 39B2 6916 D505 C3B5</code>, whose CRC is 0xB5C3, stored as C3 B5.</p>

<p>The full 18 bytes are then hashed with AES-MMO, per Silicon Labs' <a href="https://docs.silabs.com/zigbee/8.2.3/using-installation-codes-with-zigbee-devices/02-security-use">security use</a> page. Annex B.4 of the specification defines this Matyas-Meyer-Oseas hash on AES-128 with a zero IV: pad the message, split into 16-byte blocks, and compute Hash<sub>j</sub> = E(Hash<sub>j−1</sub>, M<sub>j</sub>) ⊕ M<sub>j</sub>. The output is the 128-bit install code link key.</p>

<h2>Worked example: validating an install code in firmware</h2>

<p>A Trust Center or gateway that accepts install codes from a QR scan or a manufacturing database should reject a mistyped code before it tries to hash it. Silicon Labs does not name the CRC, deferring to the Base Device Behavior specification, but CRC-16/IBM-SDLC from the <a href="https://reveng.sourceforge.io/crc-catalogue/16.htm">RevEng catalogue</a> (poly 0x1021, init and xorout 0xFFFF, reflected, also called X-25) reproduces both of Silicon Labs' published examples:</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;
#include &lt;stddef.h&gt;

/* CRC-16/IBM-SDLC (X-25): poly 0x1021 (reflected: 0x8408),
   init 0xFFFF, refin/refout true, xorout 0xFFFF. */
static uint16_t crc16_x25(const uint8_t *buf, size_t len)
{
    uint16_t crc = 0xFFFFu;
    while (len--) {
        crc ^= *buf++;
        for (int k = 0; k &lt; 8; k++)
            crc = (uint16_t)((crc &gt;&gt; 1) ^ (0x8408u &amp; (0u - (crc &amp; 1u))));
    }
    return (uint16_t)(crc ^ 0xFFFFu);
}

/* An 18-byte Zigbee 3.0 install code: 16 random bytes, then the CRC
   of those 16 bytes, least significant byte first. */
static int install_code_valid(const uint8_t code[18])
{
    uint16_t crc = crc16_x25(code, 16);
    return code[16] == (uint8_t)(crc &amp; 0xFFu) &amp;&amp;
           code[17] == (uint8_t)(crc &gt;&gt; 8);
}
</code></pre>

<p>Compiled with <code>gcc -Wall -Wextra -std=c11</code> and run, it returns the catalogue check value 0x906E for "123456789", 0xB5C3 for the CRC page's example, and 0x90D4 for the 16 bytes <code>88 77 66 55 44 33 22 11 11 22 33 44 55 66 77 88</code> from Silicon Labs' <a href="https://docs.silabs.com/zigbee/8.2.3/using-installation-codes-with-zigbee-devices/07-example-installation-code-derived-link-key">worked example</a>, whose gateway command ends in <code>D4 90</code>. Flipping one bit of the first code makes validation fail. Running the specification's AES-MMO over that second example's 18 bytes gives <code>FA 80 81 CA AA 41 D5 AD E9 B5 65 87 99 26 8B 88</code> (checked with a short script), the link key Silicon Labs' example shows.</p>

<p>Conclusion: the CRC catches typing and scanning errors, nothing more. It is public and keyless, the same limit covered in <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature</a>. The secret is the 16 random bytes; if your factory process generates them from a weak source or stores them in a spreadsheet next to the serial numbers, the CRC will not notice.</p>

<h2>Failure case: channel overlap with Wi-Fi</h2>

<p>A Zigbee gateway with a Wi-Fi uplink forms its network on channel 18, a value left in from bench testing. In the field, end devices near the gateway drop messages and sleepy sensors drain their batteries. Silicon Labs' <a href="https://docs.silabs.com/btmesh/9.0.1/multiprotocol-wifi-coexistence-fundamentals/02-wi-fi-impact-on-bluetooth-and-802-15-4-radios">Wi-Fi coexistence fundamentals</a> explain why: Wi-Fi uses up to 14 overlapping 20/22 MHz channels while 802.15.4 uses 16 non-overlapping 2 MHz channels at 5 MHz spacing, and Wi-Fi energy can trip the 802.15.4 −75 dBm clear channel assessment threshold so the Zigbee radio never gets to transmit. With heavy Wi-Fi traffic, end devices exhaust retries, latency rises, and sleepy devices lose battery life.</p>

<p>Using JN-AN-1079's channel tables (802.15.4 channel k at 2405 + 5(k − 11) MHz; Wi-Fi channel edges at ±11 MHz around each Wi-Fi centre), the gaps can be derived. The criterion here is that the 802.15.4 centre frequency falls outside every Wi-Fi channel's span:</p>

<table>
  <thead><tr><th>Wi-Fi plan</th><th>Wi-Fi occupies (derived)</th><th>802.15.4 channels in the gaps (derived)</th></tr></thead>
  <tbody>
    <tr><td>1, 6, 11 (the app note's North American plan)</td><td>2401–2423, 2426–2448, 2451–2473 MHz</td><td>15 (2425), 20 (2450), 25 (2475), 26 (2480)</td></tr>
    <tr><td>1, 7, 13 (the app note's European plan)</td><td>2401–2423, 2431–2453, 2461–2483 MHz</td><td>15 (2425), 16 (2430), 21 (2455), 22 (2460)</td></tr>
  </tbody>
</table>

<p>Channel 18 (2440 MHz) sits inside Wi-Fi channel 6. The gap channels are close to Wi-Fi band edges (channels 16 and 22 are 1 MHz inside a gap), but their centres are at least 12 MHz from the nearest Wi-Fi centre, derived from the same tables. The app note cites Petrova et al.'s measurement that at least a 7 MHz offset between operating frequencies was needed for satisfactory 802.15.4 performance. Silicon Labs adds that channels 25 and 26 need reduced transmit power in North America, and its <a href="https://docs.silabs.com/zigbee/9.1.0/multiprotocol-wifi-coexistence-fundamentals/03-unmanaged-coexistence">unmanaged coexistence</a> guidance for co-located radios is to maximise frequency separation, keep Wi-Fi in 20 MHz mode, and provide 40 dB or more antenna isolation between the Wi-Fi transmitter and the 802.15.4 input in its far-away-channel test case. Conclusion: have the coordinator energy-scan and choose among the gap channels at formation, and if the gateway has its own Wi-Fi radio, control that radio's channel too.</p>

<h2>Failure case: the frame counter that went back to zero</h2>

<p>A smart plug supports factory reset by long-pressing its button. The firmware implements reset by erasing all persistent data, including the network security material. After a reset and rejoin to the same network, the plug's messages are silently dropped by its neighbours.</p>

<p>Section 4.3.4 of the specification explains it. Neighbours keep the incoming frame counter last heard from the device; a device that comes back with an outgoing NWK frame counter of zero is rejected as a replay. So a device <em>shall</em> maintain its outgoing NWK frame counter across factory resets, including over-the-air resets such as a NWK leave, and keep it per network it may rejoin. The only normal reset to zero is on a network key switch when the counter is above 0x80000000. To avoid wearing out flash, devices often save the counter ahead, jumping it forward on reboot; the specification's own arithmetic shows a 1024-step jump would need a reboot more often than every 7 seconds to wrap the 32-bit counter within a year. Conclusion: put the frame counter in a dedicated persistent record that survives factory reset, and let a separate, deliberate full-erase action remove it.</p>

<h2>Failure case: joining with the default key</h2>

<p>A sensor ships with only ZigBeeAlliance09 as its preconfigured key because install-code provisioning was left out of the factory flow. It works with every hub. It also means any hub, or anyone who records the join, gets the network key; and if the Trust Center policy allows default-key joins for this sensor it allows them for everything. This is the attack Zillner described. Conclusion: provision a random install code per unit, put it on the label or in the QR code, and configure the gateway you control to require install-code joins; support Revision 23 dynamic link key negotiation where your stack offers it.</p>

<h2>Zigbee vs Thread vs Matter</h2>

<p>The CSA's <a href="https://csa-iot.org/newsroom/matter-faq/">Matter FAQ</a> states the relationship: Thread-based devices use the same 802.15.4 radio technology as Zigbee, Matter's data model borrows heavily from the Zigbee Cluster Library, but there is no native interoperability between Matter and Zigbee devices; Zigbee devices connect to Matter through bridges.</p>

<table>
  <thead><tr><th></th><th>Zigbee</th><th>Thread</th><th>Matter</th></tr></thead>
  <tbody>
    <tr><td>What it is</td><td>Full stack: network, security, application layer</td><td>IPv6 mesh network layer</td><td>Application layer and security over IP</td></tr>
    <tr><td>Radio</td><td>IEEE 802.15.4</td><td>IEEE 802.15.4</td><td>Thread, Wi-Fi or Ethernet (BLE for commissioning)</td></tr>
    <tr><td>IP</td><td>No</td><td>Yes (IPv6, 6LoWPAN)</td><td>Yes</td></tr>
    <tr><td>Application model</td><td>Zigbee Cluster Library</td><td>None of its own</td><td>Clusters derived from ZCL</td></tr>
    <tr><td>Reaching the LAN</td><td>Gateway / coordinator</td><td>Border router</td><td>Native on IP links</td></tr>
  </tbody>
</table>

<p>In practice the radio is shared and the firmware is not. A multiprotocol chip may run Zigbee and Thread, but they are separate stacks, separate networks and separate keys. For the Matter side of that picture, see <a href="/posts/matter-over-thread/">Matter over Thread</a>.</p>

<h2>What regulators look at</h2>

<p>A Zigbee device whose data reaches the internet through a gateway is radio equipment that communicates over the internet "via any other equipment", the wording of <a href="https://eur-lex.europa.eu/eli/reg_del/2022/30/oj/eng">Delegated Regulation (EU) 2022/30</a> under the Radio Equipment Directive, which <a href="https://eur-lex.europa.eu/eli/reg_del/2023/2444/oj/eng">Delegated Regulation (EU) 2023/2444</a> made applicable from 1 August 2025. The harmonised route is <a href="/posts/en-18031-red-cybersecurity-firmware/">EN 18031</a>. From 11 December 2027 the <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Cyber Resilience Act</a> adds its Annex I requirements; see <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">the CRA overview for embedded engineers</a>.</p>

<p>Several Annex I Part I points land directly on the issues above. Point (2)(b) requires a secure by default configuration, which a default-key-join fallback is hard to square with. Point (2)(d) requires protection from unauthorised access by appropriate control mechanisms, which is what a Trust Center policy requiring install codes provides. Point (2)(e) requires protecting the confidentiality of transmitted data, which fails the moment the network key is sniffed at join. And point (2)(c) requires that vulnerabilities can be addressed through security updates, and a leaked network key is a vulnerability the Trust Center must be able to fix by rotating it; Silicon Labs describes broadcast and per-device unicast network key updates and recommends periodic rotation before frame counters run out. Where your stack offers certificate-based or Curve25519 key establishment, the curve and key-storage choices are the ones covered in <a href="/posts/elliptic-curve-cryptography-embedded/">elliptic curve cryptography on embedded devices</a>.</p>

<h2>Checklist for a Zigbee product</h2>

<ul>
  <li>Build routers for mains-powered SKUs and sleepy end devices for battery SKUs; set the long poll below both the End Device Poll Timeout and, if the device must receive messages, the 7.68 s indirect transmission timeout.</li>
  <li>Generate a random 16-byte install code per unit, print it with its CRC, and require install-code joins on any Trust Center you ship.</li>
  <li>Make sure the joiner performs the Revision 21 Trust Center link key update, and enable Revision 23 dynamic link key negotiation if the stack supports it.</li>
  <li>Persist the outgoing NWK frame counter outside the data that factory reset erases.</li>
  <li>Let the coordinator choose a channel by energy scan among channels clear of the local Wi-Fi plan; never ship a bench channel.</li>
  <li>Implement network key rotation on the Trust Center, and test that every device follows a key switch.</li>
  <li>Store network and link keys where a debug port or flash dump cannot read them.</li>
</ul>
`;
