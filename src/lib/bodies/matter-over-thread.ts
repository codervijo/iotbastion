// v3.C — fundamentals: Matter over Thread, for the firmware engineer building the device.
// Primary keyword: "matter over thread". Secondaries: "matter thread", "thread border router",
// "matter commissioning", "matter device attestation".
// Sources fetched 2027-01-01: openthread.io Thread primer (node roles and types, IPv6 addressing,
// network discovery) and border router guide; Silicon Labs OpenThread docs (Thread technology
// overview, routing and network connectivity, security, sleepy end devices); RFC 4944 §4;
// threadgroup.org Thread overview; CSA Matter FAQ (csa-iot.org); Silicon Labs Matter docs (data
// model, security, device attestation, ICD guide); connectedhomeip docs (chip-tool guide, OTA
// provider guide) and data_model/clusters/OnOff.xml; Google Home Developers Matter attestation
// primer; nRF Connect SDK Matter commissioning and Matter OTA pages; Regulation (EU) 2024/2847;
// Delegated Regulations (EU) 2022/30 and 2023/2444.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "matter-over-thread",
  title: "Matter over Thread: How the Stack Works in Firmware",
  excerpt:
    "Matter is the application layer, Thread is the 802.15.4 IPv6 mesh underneath. Roles, border routers, BLE commissioning, DAC/PAI/PAA, CASE/PASE and OTA.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Does a Matter over Thread device need a border router?",
      a: "To be controlled from anything that is not on the Thread mesh, yes. OpenThread's border router guide states that a Thread network requires a border router to connect to other networks; it provides bidirectional IP connectivity to Wi-Fi or Ethernet and bridges service discovery between mDNS on the LAN and SRP on Thread. Commissioning can start over BLE without one, but the operational discovery and CASE steps that follow happen over IP, so they fail if no border router links the phone or hub to the mesh.",
    },
    {
      q: "Can a Matter device join a Zigbee network, since both use 802.15.4?",
      a: "No. Thread and Zigbee share the IEEE 802.15.4 radio, but the network layers above it are different and do not interoperate. The CSA's Matter FAQ says there is no native interoperability between Matter and Zigbee devices; Zigbee devices reach a Matter ecosystem through a bridge. Matter's data model does borrow heavily from the Zigbee Cluster Library, which is why cluster IDs such as On/Off (0x0006) look familiar.",
    },
    {
      q: "What is the difference between the DAC and the NOC?",
      a: "The Device Attestation Certificate is installed in the factory, is unique per device, never changes, and proves to a commissioner that the device is a certified product from a given vendor. The Node Operational Certificate is issued by the commissioner during commissioning and identifies the node inside one fabric; a device on three ecosystems holds three NOCs. The attestation step of commissioning checks the first; every CASE session afterwards uses the second.",
    },
    {
      q: "Why does my sleepy Matter device respond slowly to commands?",
      a: "Because its radio is off between polls. A sleepy end device only receives traffic when it wakes and polls its parent, so a command can wait up to one slow-poll interval before it is delivered. Silicon Labs' ICD guide gives a Short Idle Time example with a 5,000 ms slow poll and a 500 ms fast poll; shorten the slow poll for latency, lengthen it for battery, and switch to fast polling while an exchange is in progress.",
    },
    {
      q: "Is Matter OTA enough to meet the Cyber Resilience Act update requirements?",
      a: "It covers the transport, not the whole obligation. Matter standardises how an OTA Requestor finds an OTA Provider and downloads an image over BDX. The CRA's Annex I also requires that updates are distributed securely, that vulnerabilities are remediated without delay and that the product protects the integrity of programs; in practice that means a signed image verified by a secure bootloader, plus the vulnerability handling process behind the release.",
    },
  ],
};

export const body = `
<p>Matter over Thread means a device that speaks the Matter application protocol and reaches the network over Thread, a low-power IPv6 mesh built on the IEEE 802.15.4 radio. Matter defines what the device is and how it is controlled: a data model of endpoints and clusters, commissioning, device attestation certificates, encrypted sessions and OTA updates. Thread carries those messages as IPv6 packets across a mesh of routers and end devices, and a Thread border router connects that mesh to the Wi-Fi or Ethernet network where phones and hubs live. Bluetooth LE is used only to commission the device the first time.</p>

<p>For firmware that split matters more than any marketing diagram: the Matter SDK and the Thread stack are separate components with separate configuration, separate failure modes and separate credentials. This page walks the stack from the radio up, then through commissioning, the two certificate chains, sleepy-device timing, OTA, and what each of them gives you as evidence for EU regulation.</p>

<h2>Where Thread ends and Matter begins</h2>

<p>The CSA's <a href="https://csa-iot.org/newsroom/matter-faq/">Matter FAQ</a> describes Matter as using Bluetooth LE for device setup and Wi-Fi, Thread and Ethernet for connecting devices. Matter itself is transport-agnostic above IP; Thread is one of the IP links it runs on. A Matter over Thread device carries both stacks:</p>

<table>
  <thead><tr><th>Layer</th><th>What runs there</th><th>Owned by</th></tr></thead>
  <tbody>
    <tr><td>Application</td><td>Data model (nodes, endpoints, clusters), interaction model, commissioning, OTA</td><td>Matter SDK</td></tr>
    <tr><td>Session security</td><td>PASE, CASE, AES-CCM message encryption</td><td>Matter SDK</td></tr>
    <tr><td>Transport / network</td><td>UDP over IPv6</td><td>IP stack (OpenThread provides the Thread interface)</td></tr>
    <tr><td>Adaptation</td><td>6LoWPAN header compression and fragmentation</td><td>Thread stack</td></tr>
    <tr><td>Mesh</td><td>MLE, routing, leader, parent/child</td><td>Thread stack</td></tr>
    <tr><td>MAC / PHY</td><td>IEEE 802.15.4, 2.4 GHz, 250 kbps; MAC-layer encryption with the Thread network key</td><td>Radio driver and Thread stack</td></tr>
  </tbody>
</table>

<p>Silicon Labs' <a href="https://docs.silabs.com/openthread/2.7.3/thread-fundamentals/02-thread-technology-overview">Thread technology overview</a> describes the underlying IEEE 802.15.4-2006 MAC and PHY as operating at 250 kbps in the 2.4 GHz band. That radio is small. <a href="https://www.rfc-editor.org/rfc/rfc4944">RFC 4944</a> §4 starts from a 127-octet maximum PHY packet, subtracts up to 25 octets of MAC framing to leave 102, and notes that AES-CCM-128 link-layer security can take a further 21 octets, leaving 81 octets for everything above. IPv6 requires a 1280-octet MTU, so RFC 4944 requires a fragmentation and reassembly layer below IP. That is why a Matter message that looks small at the application layer can still become several radio frames, and why a lost fragment costs the whole packet.</p>

<p>Two keys protect a Matter over Thread message on its way across the mesh. The Thread network key protects every 802.15.4 frame hop by hop; Silicon Labs' <a href="https://docs.silabs.com/openthread/2.7.1/thread-fundamentals/09-security">Thread security page</a> calls it a network-wide key used at the MAC layer and warns that compromise of any individual node could reveal it. The Matter session key then encrypts the payload end to end between the two Matter nodes. A device that leaks the Thread key lets an attacker join the mesh; it does not by itself let them read or forge Matter commands.</p>

<h2>Thread device roles, and what your firmware actually builds</h2>

<p>Thread roles are decided at run time by the mesh, but the device <em>type</em> you compile decides which roles are possible. The vocabulary differs by source: Silicon Labs' documentation says router and REED; the current <a href="https://openthread.io/guides/thread-primer/node-roles-and-types">OpenThread primer</a> says Mesh Extender and standby Extender-Capable Device for the same ideas.</p>

<table>
  <thead><tr><th>Role</th><th>Radio</th><th>Forwards for others</th><th>Notes</th></tr></thead>
  <tbody>
    <tr><td>Leader</td><td>Always on</td><td>Yes</td><td>A router that manages router IDs and decides which REEDs become routers; if it leaves, another router takes over. One per partition.</td></tr>
    <tr><td>Router (Mesh Extender)</td><td>Always on</td><td>Yes</td><td>Routes traffic and provides joining and security services to children; can downgrade to REED.</td></tr>
    <tr><td>REED (standby ECD)</td><td>Always on</td><td>No, until promoted</td><td>A full Thread device acting as an end device that the mesh can promote to router.</td></tr>
    <tr><td>FED / MED</td><td>Always on</td><td>No</td><td>End devices that never become routers; a MED does not need to poll its parent.</td></tr>
    <tr><td>SED</td><td>Off between polls</td><td>No</td><td>Wakes on occasion to poll its parent for queued messages.</td></tr>
    <tr><td>SSED</td><td>Scheduled windows</td><td>No</td><td>Uses IEEE 802.15.4-2015 Coordinated Sampled Listening so the parent sends during agreed windows.</td></tr>
    <tr><td>Border router</td><td>Always on</td><td>Yes</td><td>Links the Thread mesh to Wi-Fi or Ethernet; the OpenThread primer says any device can be one, and a network can have several.</td></tr>
  </tbody>
</table>

<p>The OpenThread primer gives the limits: one leader per partition, 32 routers, and 511 end devices per router. Thread aims to keep between 16 and 23 routers, and an extender-capable end device promotes itself when the network has fewer than 16. Silicon Labs' <a href="https://docs.silabs.com/openthread/2.7.1/thread-fundamentals/05-routing-and-network-connectivity">routing page</a> explains the 32 limit: it is how much routing data fits in one 802.15.4 packet. Routing on the mesh is distance vector; routing to a child uses the high bits of the child's address, which identify its parent.</p>

<p>The practical build decision is full Thread device (FTD) versus minimal Thread device (MTD). A mains-powered plug or bulb should be an FTD so it can route and strengthen the mesh. A coin-cell sensor is an MTD built as a SED or SSED; it can never route, so it depends entirely on having a parent in range.</p>

<h2>The border router is part of your system, not the user's problem</h2>

<p>OpenThread's <a href="https://openthread.io/guides/border-router">border router guide</a> lists what a Thread border router does: bidirectional IP connectivity between Thread and Wi-Fi/Ethernet, bidirectional DNS-based service discovery using mDNS on the Wi-Fi/Ethernet link and SRP on the Thread network, merging Thread partitions over IP links, external commissioning, and NAT64 for IPv4 reach. It also states the dependency plainly: a Thread network requires a border router to connect to other networks.</p>

<p>For a Matter device this is load-bearing. A phone commissions the device over BLE, but from the operational discovery step onward the commissioner finds and talks to the device over IP. If no border router links the phone's network to the Thread mesh, or the device was given credentials for a different Thread network than the border router serves, the device joins a mesh nobody can reach. The Thread network itself is identified by a 2-byte PAN ID, an 8-byte extended PAN ID and a network name, per the <a href="https://openthread.io/guides/thread-primer/network-discovery">network discovery primer</a>, and a device only gets onto it after receiving those credentials through commissioning.</p>

<h2>The Matter data model: nodes, endpoints, clusters</h2>

<p>Silicon Labs' <a href="https://docs.silabs.com/matter/2.3.2/matter-fundamentals-data-model">Matter data model guide</a> lays out the hierarchy. A node is the top-level element. It has numbered endpoints starting from 0; endpoint 0 is reserved for utility clusters that handle discovery, addressing, diagnostics and software updates. Each other endpoint carries a feature set built from clusters, and a device type is a defined collection of clusters on endpoints.</p>

<p>A cluster groups attributes (current state, configuration, capability), commands (actions) and events (records of past state transitions). The server side of a cluster is stateful and holds the attributes; the client side is stateless and reads, writes or invokes. A light exposes an On/Off server; a switch holds the On/Off client.</p>

<p>The CSA FAQ says Matter's data model borrows heavily from the Zigbee Cluster Library, and the IDs show it. In connectedhomeip's <a href="https://pigweed.googlesource.com/third_party/github/project-chip/connectedhomeip/+/29ea7553b436d34b87c4d8d6094e699eb1a6ffe3/data_model/clusters/OnOff.xml">OnOff.xml</a> the On/Off cluster is 0x0006, its OnOff attribute is 0x0000, and the Off, On and Toggle commands are 0x00, 0x01 and 0x02, the same values Zigbee uses (see <a href="/posts/what-is-zigbee/">what Zigbee is</a> for the ZCL side). What differs is everything underneath: Matter carries those interactions over IPv6 with its own session security, not over Zigbee's network and APS layers.</p>

<h2>Commissioning over BLE, step by step</h2>

<p>The nRF Connect SDK's <a href="https://nrfconnectdocs.nordicsemi.com/addons/ncs-matter/latest/matter/overview/commissioning.html">Matter commissioning overview</a> lists the sequence. BLE is the discovery method used especially when the node is being added to its first fabric; the onboarding payload in the QR code or manual pairing code carries a 12-bit discriminator and the setup passcode.</p>

<ol>
  <li><strong>Discovery.</strong> The device advertises over BLE; the commissioner filters on the discriminator.</li>
  <li><strong>PASE.</strong> Passcode-Authenticated Session Establishment. Silicon Labs' <a href="https://docs.silabs.com/matter/2.3.2/matter-fundamentals-security/">Matter security page</a> says it is based on SPAKE2+ and derives the session key from the passcode, which serves as both proof of possession and shared secret.</li>
  <li><strong>Arm the fail-safe.</strong> A timer bounds the whole process; if commissioning does not complete, the device rolls back.</li>
  <li><strong>Preliminary configuration.</strong> The commissioner reads the Basic Information cluster and sets regulatory information and UTC time.</li>
  <li><strong>Device attestation.</strong> The commissioner checks the DAC chain and the Certification Declaration, with a fresh nonce to prevent replay.</li>
  <li><strong>Operational credentials.</strong> The commissioner installs a Node Operational Certificate and operational ID, with a new access control list.</li>
  <li><strong>Network commissioning.</strong> The commissioner provisions the Thread operational credentials (the dataset) and asks the device to join.</li>
  <li><strong>Operational discovery.</strong> The commissioner finds the node on the operational network using DNS-SD, which on Thread means SRP through the border router.</li>
  <li><strong>CASE.</strong> Certificate-Authenticated Session Establishment using the operational certificates.</li>
  <li><strong>Disarm the fail-safe.</strong> The device drops its configuration backup; commissioning is complete.</li>
</ol>

<p>The connectedhomeip <a href="https://project-chip.github.io/connectedhomeip-doc/development_controllers/chip-tool/chip_tool_guide.html">chip-tool guide</a> shows the same flow from a Linux controller. You read the active dataset from the border router with <code>sudo ot-ctl dataset active -x</code> and pass it to:</p>

<pre><code>./chip-tool pairing ble-thread &lt;node_id&gt; hex:&lt;operational_dataset&gt; &lt;pin_code&gt; &lt;discriminator&gt;</code></pre>

<p>The guide's example device boot log uses passcode 20202021 and discriminator 3840 (0xF00). "Secure Session to Device Established" in the controller log means PASE succeeded; failures after that line are attestation, network or discovery problems, not BLE problems. Once commissioned, <code>./chip-tool onoff toggle &lt;node_id&gt; &lt;endpoint_id&gt;</code> exercises the On/Off cluster over CASE.</p>

<h2>Two certificate chains: attestation and operational</h2>

<p>Matter devices carry two separate sets of credentials, and confusing them is the most common design mistake in provisioning plans. Silicon Labs' security page notes that the node operational credentials are distinct from the device attestation credentials.</p>

<table>
  <thead><tr><th></th><th>Attestation chain</th><th>Operational chain</th></tr></thead>
  <tbody>
    <tr><td>Certificates</td><td>DAC → PAI → PAA (root, self-signed)</td><td>NOC → optional intermediate CA → trusted root CA</td></tr>
    <tr><td>Answers</td><td>Is this a genuine, certified product from vendor X?</td><td>Is this node a member of this fabric?</td></tr>
    <tr><td>Installed</td><td>In the factory; DACs are immutable</td><td>By the commissioner, during commissioning</td></tr>
    <tr><td>How many</td><td>One DAC per device</td><td>One NOC per fabric the device joins</td></tr>
    <tr><td>Trusted via</td><td>PAAs in the CSA Distributed Compliance Ledger</td><td>The fabric's root CA, chosen by the ecosystem</td></tr>
    <tr><td>Used by</td><td>The attestation step of commissioning</td><td>CASE sessions for all operational traffic</td></tr>
  </tbody>
</table>

<p>Google's <a href="https://developers.home.google.com/matter/primer/attestation">attestation primer</a> describes the chain: the DAC is unique per device and tied to its attestation key pair, carrying the vendor ID and product ID in its subject; it is validated against the PAI, which a vendor may issue per product, per product group or for all products; the PAA is the self-signed root, trusted only if it is in the Distributed Compliance Ledger. The commissioner validates the chain including revocation checks on the PAI and PAA, checks that the DAC's VID matches the PAI's, verifies the attestation signature, checks the nonce, and verifies the Certification Declaration, which proves the product passed certification.</p>

<p>Silicon Labs' <a href="https://docs.silabs.com/matter/2.3.2/matter-device-attestation">device attestation page</a> gives the firmware obligations: every device needs a unique DAC installed in the factory; the DAC public key must match the device's private key; the key pair should be generated in a secured environment and the private key never exposed; the certificates should live in read-only non-volatile memory with write access restricted; and the VIDs and PIDs on the CD, PAI and DAC must match. The PAA is not stored on the device.</p>

<p>The cryptography under both chains is fixed by the specification. Silicon Labs lists SHA-256 for hashing, HMAC-SHA-256 for message authentication, NIST P-256 for public-key operations and AES-CCM with 128-bit keys for message encryption. If your MCU has a P-256 accelerator and key storage, the DAC private key belongs there; the trade-offs are covered in <a href="/posts/elliptic-curve-cryptography-embedded/">elliptic curve cryptography on embedded devices</a>.</p>

<h2>Sleepy end devices: poll interval is latency</h2>

<p>A battery-powered Matter over Thread device is almost always a SED. Silicon Labs' <a href="https://docs.silabs.com/openthread/3.1.1/openthread-sleepy-devices/02-sleepy-end-devices-seds">SED guide</a> describes the mechanics: the device sleeps, wakes periodically and sends a data poll to its parent; if the parent has data queued, the frame-pending bit in the acknowledgement tells the device to keep its receiver on. A shorter poll period means better latency at the cost of higher power consumption. OpenThread exposes <code>otLinkSetPollPeriod()</code> and configuration macros such as <code>OPENTHREAD_CONFIG_MAC_MINIMUM_POLL_PERIOD</code>, and the guide warns that changing them may affect certifiability.</p>

<p>Matter models sleepy behaviour as an Intermittently Connected Device (ICD). Silicon Labs' <a href="https://siliconlabs.github.io/matter/latest/general/MATTER_ICD.html">ICD guide</a> describes the ICD Management cluster's idle mode interval (the longest the device stays idle), active mode interval (the minimum time it stays active) and active mode threshold (how long it stays active after network activity). It splits ICDs into Short Idle Time, whose slow poll must be 15 seconds or less, and Long Idle Time, which needs a registered client and the Check-In protocol because a client cannot simply send and expect delivery. Its example OpenThread settings are a 5,000 ms slow poll and 500 ms fast poll for SIT, and a 3,600,000 ms (60 minute) slow poll with a 1,000 ms fast poll for LIT.</p>

<p>The arithmetic that follows is direct: a command that arrives at the parent just after the device polled waits until the next poll. With the SIT example, that is up to 5 seconds; with the LIT example, up to an hour. That is why an ICD switches to fast polling while an exchange is in progress, and why subscription intervals are aligned to the idle interval rather than set independently.</p>

<h2>OTA updates in Matter</h2>

<p>Matter standardises the update transport. The nRF Connect SDK <a href="https://nrfconnectdocs.nordicsemi.com/ncs/2.2.0/nrf/ug_matter_overview_dfu.html">Matter OTA page</a> describes the roles: the OTA Requestor is the device being updated (server for the OTA Software Update Requestor cluster, client for the Provider cluster); the OTA Provider, typically a hub, holds the image. The Requestor polls the Provider periodically for new images. The image moves over Matter's own Bulk Data Exchange (BDX) protocol, which the page describes as based on TFTP, addressed with a URI of the form <code>bdx://&lt;node-id&gt;/&lt;file-name&gt;</code>.</p>

<p>Every Matter OTA image carries a standard header: FileIdentifier (uint32), TotalSize (uint64), HeaderSize (uint32), a TLV-encoded header, then the payload. The Provider uses the header to validate the image before sending it; the new image must have a newer software version than the running one; and applying it requires approval, either by the Requestor or delegated to the Provider. On nRF Connect builds the downloaded payload is written to external flash and applied by rebooting into MCUboot.</p>

<p>The header is not a signature. It tells the Provider what the file claims to be; it does not stop a modified payload from being installed. Authenticity comes from the bootloader verifying a signature over the image before it runs, which is where <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot</a> and its key handling come in. The connectedhomeip <a href="https://project-chip.github.io/connectedhomeip-doc/guides/updating-matter-device-guide.html">OTA provider guide</a> also shows a detail that catches first integrations: the Provider's AccessControl cluster must be written so the device is allowed to request updates from it.</p>

<h2>Worked examples</h2>

<h3>Commissioning a Thread light from a Linux controller</h3>

<p>A development light board advertises over BLE with the example passcode and discriminator from the chip-tool guide. The controller reads the active dataset from an OpenThread border router on the same LAN, runs <code>pairing ble-thread</code>, and logs "Secure Session to Device Established". The board then receives its NOC and the dataset, attaches to the mesh as a child (as an FTD it may later be promoted to router), registers its service through SRP, and the controller completes CASE. <code>onoff toggle</code> on endpoint 1 now changes the light. Conclusion: BLE is only the first few steps; every later step depends on the Thread dataset and the border router.</p>

<h3>Failure case: the border router that was not there</h3>

<p>Same board, but the test bench has no border router on the controller's LAN, or the dataset was copied from a different border router than the one serving this bench. PASE succeeds over BLE and the log shows the secure session; attestation and NOC installation succeed too, because they run over the PASE session. The device then joins a Thread network using the dataset it was given. Operational discovery fails: the controller is looking for the node via DNS-SD on its LAN, and no border router is bridging SRP registrations from that mesh into mDNS. The fail-safe expires and the device rolls back. The symptom looks like "commissioning times out after pairing", and the fix is on the network side: one border router, serving the dataset you provisioned, on the controller's network.</p>

<h3>Failure case: the sensor that ignores commands</h3>

<p>A battery contact sensor ships as a LIT ICD to maximise battery life, with a slow poll in the tens of minutes. A user tries to change a setting from the app and sees timeouts. Nothing is broken: a LIT device is not reachable on demand, and the controller must wait for the device to check in. If the product needs on-demand configuration, the device has to be a SIT ICD with a slow poll of 15 seconds or less. Decide this in the product spec, because it changes the battery budget, not just a constant.</p>

<h3>Failure case: attestation rejected at the factory line</h3>

<p>A pilot batch fails commissioning with production controllers while engineering samples worked. The samples used test attestation material; the production controllers only trust PAAs in the Distributed Compliance Ledger. Alternatively, the PAI was issued for one PID and the firmware reports another, and the VID/PID cross-check between the DAC, PAI, CD and Basic Information cluster fails. Either way the fix is in manufacturing, not firmware logic: per-device DACs from a real PAI, and a build that reports the PID the certificates were issued for.</p>

<h2>What Matter over Thread gives you as compliance evidence</h2>

<p>A Matter over Thread device is radio equipment that can reach the internet via a border router, which puts it in scope of <a href="https://eur-lex.europa.eu/eli/reg_del/2022/30/oj/eng">Delegated Regulation (EU) 2022/30</a> under the Radio Equipment Directive; <a href="https://eur-lex.europa.eu/eli/reg_del/2023/2444/oj/eng">Delegated Regulation (EU) 2023/2444</a> moved its application date to 1 August 2025. The harmonised standard route is covered in <a href="/posts/en-18031-red-cybersecurity-firmware/">EN 18031 for RED cybersecurity</a>. The <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Cyber Resilience Act</a> (Regulation (EU) 2024/2847) applies from 11 December 2027, with reporting obligations under Article 14 from 11 September 2026; the overview is in <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">what every embedded engineer should know about the CRA</a>.</p>

<p>Matter's mechanisms map onto several Annex I requirements, but each covers only part of one:</p>

<table>
  <thead><tr><th>Annex I requirement</th><th>Matter / Thread mechanism</th><th>What you still have to show</th></tr></thead>
  <tbody>
    <tr><td>Part I (2)(c): vulnerabilities can be addressed through security updates</td><td>Standard OTA Requestor/Provider over BDX</td><td>That you ship updates, and the device accepts only authentic ones</td></tr>
    <tr><td>Part I (2)(d): protection from unauthorised access</td><td>PASE with passcode, attestation, NOC per fabric, ACLs</td><td>Unique passcodes per device; debug ports closed in production</td></tr>
    <tr><td>Part I (2)(e) and (f): confidentiality and integrity of data</td><td>AES-CCM session encryption, Thread MAC-layer encryption</td><td>Protection of keys at rest, including the DAC private key</td></tr>
    <tr><td>Part I (2)(f): integrity of programs</td><td>OTA image header and version check</td><td>A signature verified by a secure bootloader; the header is not one</td></tr>
    <tr><td>Part II (7): securely distribute updates</td><td>Authenticated CASE session to the Provider</td><td>Signing key custody and the release process</td></tr>
  </tbody>
</table>

<h2>Checklist for a Matter over Thread device</h2>

<ul>
  <li>Decide FTD or MTD per SKU: mains-powered products should route; battery products should be SED or SSED with an ICD mode chosen in the spec.</li>
  <li>Generate the DAC key pair in a secured environment, store the DAC and PAI read-only, and keep the private key in hardware key storage if the part has it.</li>
  <li>Make the setup passcode unique per device and keep the QR code and manual code consistent with it.</li>
  <li>Test commissioning against a production-trust controller, not only against test PAAs.</li>
  <li>Keep a border router on every test bench and record which dataset each bench uses.</li>
  <li>Treat the OTA image header as metadata: sign images, verify in the bootloader, and keep a rollback slot.</li>
  <li>Budget poll intervals against battery and latency together, and do not change OpenThread poll macros without checking certification impact.</li>
</ul>
`;
