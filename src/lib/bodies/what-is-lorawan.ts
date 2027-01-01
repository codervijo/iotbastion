// v3.C — what LoRaWAN is, at protocol and security depth.
// Primary keyword: "lorawan meaning". Secondaries: "what is lorawan", "lora vs lorawan".
// Sources fetched 2027-01-01: LoRa Alliance TS001-1.0.4 LoRaWAN L2 1.0.4 Specification;
// LoRaWAN 1.1 Specification (LoRa Alliance, 2017); LoRa Alliance RP002-1.0.3 LoRaWAN Regional
// Parameters; Semtech SX1276/77/78/79 datasheet Rev 7 (May 2020) §4.1.1 (time-on-air
// formula, spreading-factor table); Semtech "What is LoRa" page; Regulation (EU) 2024/2847
// Annex I.
// Time-on-air figures are derived from the SX1276 formula with RP002's LoRaWAN PHY settings
// (8-symbol preamble, explicit header, CR 4/5, uplink CRC on); arithmetic checked in a script.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "what-is-lorawan",
  title: "LoRaWAN Meaning: What LoRaWAN Is and How It Works",
  excerpt:
    "LoRa vs LoRaWAN, the star-of-stars network, Class A/B/C, EU868 and US915 limits, airtime by spreading factor, and how OTAA, ABP and frame counters work.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "What is the difference between LoRa and LoRaWAN?",
      a: "LoRa is the radio modulation: a chirp-spread-spectrum physical layer developed by Semtech. LoRaWAN is the network protocol on top of it, specified by the LoRa Alliance: frame formats, device classes, join procedure, encryption, frame counters and the MAC commands a network server uses to manage devices. Two LoRa radios can talk to each other with no LoRaWAN at all; a LoRaWAN device must also follow the regional parameters for its band.",
    },
    {
      q: "Is LoRaWAN encrypted?",
      a: "Yes, with AES-128. The application payload is encrypted with the AppSKey, MAC commands on port 0 with a network key, and every frame carries a 4-byte message integrity code computed with AES-CMAC. The network server can check integrity without being able to read application data, because the application session key is separate. What LoRaWAN cannot protect is a device whose root or session keys are extracted, shared with other devices, or used with a reset frame counter.",
    },
    {
      q: "Should I use OTAA or ABP?",
      a: "OTAA. The LoRaWAN 1.0.4 specification itself notes that ABP devices keep the same session keys for their whole lifetime with no rekeying, and recommends OTAA for higher-security applications. ABP also requires frame counters to survive every reset and power loss; if they don't, the network rejects the device's frames or, worse, the same counter is reused under the same key.",
    },
    {
      q: "How far can LoRaWAN reach?",
      a: "There is no single figure; range depends on spreading factor, antenna, terrain and gateway placement. The specification frames the data rate as a trade-off between range and transmission time. As one hardware reference point, the STM32WL55 datasheet lists LoRa receive sensitivity of -148 dBm at SF12 and 10.4 kHz bandwidth, while the SX1276 datasheet shows the demodulator working at -20 dB SNR at SF12 versus -7.5 dB at SF7.",
    },
    {
      q: "How often can a LoRaWAN device send in Europe?",
      a: "On the three default EU868 channels RP002 gives a duty cycle below 1%, so each transmission must be followed by roughly 99 times its own time on air before that sub-band is used again. A 12-byte payload at SF12 takes about 1.48 s on air, which works out to about 24 uplinks per hour; at SF7 the same frame takes about 62 ms.",
    },
    {
      q: "What is the difference between LoRaWAN 1.0.x and 1.1?",
      a: "LoRaWAN 1.1 splits the single root key into NwkKey and AppKey, replaces the one network session key with FNwkSIntKey, SNwkSIntKey and NwkSEncKey, makes all frame counters 32 bits, splits the downlink counter into separate application and network counters, and adds rejoin and roaming support. A 1.1 device joining a 1.0 network falls back to the single-root-key scheme, signalled by the OptNeg bit in the Join-Accept.",
    },
  ],
};

export const body = `
<p><strong>LoRaWAN is a low-power wide-area network protocol: it defines how battery-powered devices send small, infrequent messages over the LoRa radio to gateways, and how a central network server authenticates, de-duplicates and manages those messages.</strong> LoRa is the physical layer, a spread-spectrum modulation from Semtech; LoRaWAN is the MAC and network layer above it, specified by the LoRa Alliance. A LoRaWAN link carries tens to a few hundred bytes per message at a few hundred bits to a few kilobits per second, is encrypted and integrity-protected with AES-128, and trades data rate for range through the spreading factor.</p>

<p>The rest of this page covers the split between LoRa and LoRaWAN, the network architecture, device classes, regional limits, how time on air grows with spreading factor (with worked numbers), the security model in 1.0.x and 1.1, and three mistakes that break it.</p>

<h2>LoRa vs LoRaWAN</h2>

<p>Semtech describes <a href="https://www.semtech.com/lora/what-is-lora">LoRa</a> as "a spread spectrum modulation technique derived from chirp spread spectrum (CSS) technology", and draws the line itself: "LoRa is the silicon developed by Semtech, and LoRaWAN is a standard for interoperability." The radio parameters live in the PHY. The <a href="https://cdn.sparkfun.com/assets/7/7/3/2/2/SX1276_Datasheet.pdf">SX1276 datasheet</a> (Rev 7) gives spreading factors 6 to 12, where the spreading factor is the number of chips per symbol as a power of two (SF7 = 128 chips, SF12 = 4096), and bandwidths from 7.8 kHz to 500 kHz. Each step up in SF roughly doubles symbol time and lets the demodulator work 2.5 dB deeper into the noise: the datasheet's table runs from −7.5 dB SNR at SF7 to −20 dB at SF12. Different spreading factors are orthogonal, so signals at different SFs can share a channel.</p>

<p>LoRaWAN fixes how those knobs are used. The LoRa Alliance's <a href="https://lora-alliance.org/wp-content/uploads/2021/05/RP002-1.0.3-FINAL-1.pdf">RP002 Regional Parameters</a> require an 8-symbol preamble, sync word 0x34 for public networks, explicit header mode, coding rate 4/5, a payload CRC on uplinks but not downlinks, and inverted IQ on downlinks. On top of that, the <a href="https://lora-alliance.org/wp-content/uploads/2021/11/LoRaWAN-Link-Layer-Specification-v1.0.4.pdf">LoRaWAN L2 1.0.4 specification (TS001-1.0.4)</a> defines the frame: a 1-byte MAC header, a frame header of at least 7 bytes (4-byte DevAddr, 1-byte FCtrl, 2-byte FCnt, up to 15 bytes of MAC commands in FOpts), an optional 1-byte FPort, the encrypted FRMPayload, and a 4-byte MIC. So a LoRaWAN uplink carries at least 13 bytes of overhead on top of the application payload.</p>

<h2>Architecture: star of stars</h2>

<p>TS001-1.0.4 describes LoRaWAN networks as "typically laid out in a star-of-stars topology in which gateways relay transmissions between end-devices and a central Network Server". The pieces:</p>

<ul>
  <li><strong>End devices</strong> make single-hop radio transmissions that any gateway in range may receive. There is no association with a particular gateway.</li>
  <li><strong>Gateways</strong> relay frames to the network server over "standard IP connections". The keys that verify and decrypt those frames sit in the servers behind them.</li>
  <li><strong>Network server</strong>: checks the MIC and frame counter, discards repeated transmissions of the same frame, and controls each device's data rate and power through MAC commands. The spec requires it to "drop the application payload of the retransmitted frames and only forward a single instance to the appropriate Application Server".</li>
  <li><strong>Join server</strong>: identified by the device's JoinEUI, it "is able to assist in the processing of the Join procedure and the derivation of session keys" from the device's root key.</li>
  <li><strong>Application server</strong>: receives and decrypts application payloads with the AppSKey. Because that key is separate from the network session key, the spec notes this "allows federated Network Servers in which application data cannot be read by the network provider".</li>
</ul>

<h2>Device classes A, B and C</h2>

<p>Every LoRaWAN device must implement Class A; B and C are optional additions, and "in all cases, end-devices remain compatible with Class A".</p>

<ul>
  <li><strong>Class A</strong>: each uplink is followed by two short receive windows. RP002 sets the defaults <code>RECEIVE_DELAY1</code> = 1 s and <code>RECEIVE_DELAY2</code> = 2 s. The server can only reach the device in those windows, so a downlink waits for the next uplink. It is the lowest-power mode.</li>
  <li><strong>Class B</strong>: adds receive "ping slots" at scheduled times, synchronised by beacons the gateways transmit, so the server knows when the device is listening.</li>
  <li><strong>Class C</strong>: the receiver is open almost continuously, closed only while transmitting. The spec describes it as using more power than Class A or B but giving "the lowest latency for communication between servers and end-devices".</li>
</ul>

<h2>Regional parameters: EU868 and US915</h2>

<p>LoRaWAN runs in unlicensed sub-GHz bands, so each region has its own channel plan and limits, set out in RP002. Two matter most:</p>

<p><strong>EU863-870.</strong> Three default 125 kHz channels at 868.1, 868.3 and 868.5 MHz, which every device must implement and every gateway must listen on, with a duty cycle of "&lt; 1%". RP002 notes that ETSI allows either duty-cycle limits or listen-before-talk, and "the current LoRaWAN specification exclusively uses duty-cycled limited transmissions". Data rates DR0 to DR5 are SF12 down to SF7 at 125 kHz (indicative 250 to 5470 bit/s), and the maximum application payload without FOpts is 51 bytes at DR0 to DR2, 115 at DR3, and 222 at DR4 and DR5.</p>

<p><strong>US902-928.</strong> 64 uplink channels at 125 kHz (902.3 MHz to 914.9 MHz in 200 kHz steps), 8 uplink channels at 500 kHz and 8 downlink channels at 500 kHz. The binding constraint in RP002's US plan is dwell time: the FCC frequency-hopping rules impose "a maximum dwell time of 400ms on uplinks" for channels narrower than 500 kHz. The slowest US uplink data rate is DR0 = SF10 / 125 kHz, and its maximum application payload is only 11 bytes. The worked example below shows why.</p>

<h2>Time on air and the spreading-factor trade-off</h2>

<p>The SX1276 datasheet (§4.1.1.7) gives the packet duration as preamble plus payload:</p>

<pre><code>T_sym      = 2^SF / BW
T_preamble = (n_preamble + 4.25) * T_sym
n_payload  = 8 + max( ceil( (8*PL - 4*SF + 28 + 16*CRC - 20*IH)
                             / (4*(SF - 2*DE)) ) * (CR + 4), 0 )
T_packet   = T_preamble + n_payload * T_sym</code></pre>

<p>PL is the PHY payload in bytes, CRC = 1 when the payload CRC is on, IH = 1 for implicit header, CR = 1 for coding rate 4/5, and DE = 1 when low-data-rate optimisation is on, which the datasheet says "is mandated when the symbol duration exceeds 16ms". For a LoRaWAN uplink, RP002 fixes n_preamble = 8, CRC = 1, IH = 0 and CR = 1.</p>

<p>Take a 12-byte application payload with no MAC commands: 1 (MHDR) + 7 (FHDR) + 1 (FPort) + 12 + 4 (MIC) = 25 bytes of PHY payload. The figures below are derived from the formula, not measured:</p>

<table>
  <thead>
    <tr><th>Setting</th><th>T_sym</th><th>DE</th><th>Preamble</th><th>Payload symbols</th><th>Time on air</th></tr>
  </thead>
  <tbody>
    <tr><td>SF7 / 125 kHz (EU868 DR5)</td><td>1.024 ms</td><td>0</td><td>12.544 ms</td><td>48</td><td>61.7 ms</td></tr>
    <tr><td>SF10 / 125 kHz (US915 DR0)</td><td>8.192 ms</td><td>0</td><td>100.352 ms</td><td>38</td><td>411.6 ms</td></tr>
    <tr><td>SF12 / 125 kHz (EU868 DR0)</td><td>32.768 ms</td><td>1</td><td>401.408 ms</td><td>33</td><td>1482.8 ms</td></tr>
  </tbody>
</table>

<p>The same 12 bytes take 24 times longer on air at SF12 than at SF7. That is the cost of range: more airtime per message means more energy per message, more channel occupancy, and, in Europe, fewer messages per hour.</p>

<h2>The security model</h2>

<h3>Activation: OTAA vs ABP</h3>

<p>In <strong>over-the-air activation (OTAA)</strong> the device is provisioned with a DevEUI, a JoinEUI and a root key. In 1.0.4 that is a single AES-128 <code>AppKey</code>, which the spec describes as "an AES-128 root key specific to the end-device". The device sends a Join-Request containing JoinEUI, DevEUI and a 2-byte <code>DevNonce</code>, authenticated with <code>aes128_cmac(AppKey, MHDR | JoinEUI | DevEUI | DevNonce)</code> truncated to 4 bytes. DevNonce is a counter that "SHALL never be reused for a given JoinEUI" and must persist across power cycles; the join server ignores Join-Requests whose DevNonce has not advanced. The Join-Accept returns a 3-byte <code>JoinNonce</code>, NetID and DevAddr, and both sides derive fresh session keys:</p>

<pre><code>NwkSKey = aes128_encrypt(AppKey, 0x01 | JoinNonce | NetID | DevNonce | pad16)
AppSKey = aes128_encrypt(AppKey, 0x02 | JoinNonce | NetID | DevNonce | pad16)</code></pre>

<p>In <strong>activation by personalisation (ABP)</strong> the DevAddr, NwkSKey and AppSKey are written into the device at manufacture and there is no join. The spec requires every ABP device to have "a unique set of NwkSKey and AppSKey values" that cannot be derived from public information such as the DevAddr or DevEUI. It also notes that ABP devices "use the same session keys throughout their lifetime (i.e., no rekeying is possible). Therefore, it is recommended that OTAA end-devices be used for higher security applications."</p>

<h3>Encryption, integrity and frame counters</h3>

<p>FRMPayload is encrypted with AES-128 in a counter-style construction: for each 16-byte block i, the device encrypts a block containing the direction bit, DevAddr, the 32-bit frame counter and i, and XORs the result with the payload. The key is NwkSKey for FPort 0 (MAC commands) and AppSKey for ports 1 to 255. The MIC is then the first 4 bytes of <code>aes128_cmac(NwkSKey, B0 | msg)</code> over the whole frame, where B0 also contains DevAddr and the frame counter. (The <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature page</a> covers why a keyed MAC, unlike the radio's CRC, resists deliberate tampering.)</p>

<p>Frame counters are 32 bits, with only the low 16 bits sent in the FCnt field. The receiver accepts a frame only if the counter has advanced and the MIC verifies, which is what stops a recorded frame being replayed. OTAA resets the counters to 0 on every successful join, with new keys. ABP devices "SHALL NOT reset the frame counters during the end-device's lifetime", must keep them across battery replacement, and the spec states the reason: counter values must be used only once per key with the CCM* mode it builds on, so "re-initialization of an ABP end-device frame counters is forbidden".</p>

<h3>What LoRaWAN 1.1 changes</h3>

<p>The <a href="https://lora-alliance.org/wp-content/uploads/2020/11/lorawantm_specification_-v1.1.pdf">LoRaWAN 1.1 specification</a> splits the root key into <code>NwkKey</code> and <code>AppKey</code>. NwkKey derives three network session keys: <code>FNwkSIntKey</code> and <code>SNwkSIntKey</code>, which each compute half of the uplink MIC so a roaming forwarding network can check only its half, and <code>NwkSEncKey</code>, which encrypts MAC commands. AppKey derives only <code>AppSKey</code>, so the NwkKey "may be surrendered to the network operator to manage the JOIN procedure without enabling the operator to eavesdrop on the application payload data". Its change log also lists: all counters 32 bits, the downlink counter split into AFCntDown and NFCntDown, "FCnt shall never be reused with the same session keys", and "ABP device must never reset frame counters". A 1.1 device joining a 1.0 network server falls back to the single-key scheme when the Join-Accept's OptNeg bit is zero.</p>

<h2>Worked examples</h2>

<h3>1. Why US915 DR0 allows only 11 bytes</h3>

<p>From the table above, a 12-byte application payload at SF10 / 125 kHz is a 25-byte PHY payload and takes 411.6 ms, over the FCC's 400 ms dwell limit. Drop one byte: PL = 24 gives ceil((192 − 40 + 28 + 16) / 40) = ceil(4.9) = 5, so 8 + 5 × 5 = 33 payload symbols, 270.3 ms, plus the 100.4 ms preamble = 370.7 ms. That fits. RP002's US915 table sets DR0 to M = 19 bytes of MAC payload and N = 11 bytes of application payload, which is exactly the 24-byte PHY payload that stays under 400 ms. A US device that cannot reach the network at DR1 or faster can send only 11 application bytes per uplink. Payload formats for the US should be designed around that, not around EU868's 51 bytes at DR0.</p>

<h3>2. Failure case: an EU868 device that ignores duty cycle at SF12</h3>

<p>A 1% duty cycle means that after a transmission of duration T, that sub-band must be silent for 99 T. At SF12, the 1.4828 s uplink above requires about 146.8 s of silence, so at most 3600 / (1.4828 × 100) ≈ 24 uplinks per hour if the device only uses the 1% default channels (derived). Firmware that schedules a reading every 60 seconds works on the bench at SF7 (61.7 ms per frame) and fails in the field when ADR drops the device to SF12 because it is far from a gateway. The stack either delays frames until the sub-band is free, so the queue grows without bound, or, if duty-cycle enforcement has been disabled "for testing", the device transmits illegally and its airtime crowds out other devices in the cell.</p>

<p>ADR is the mechanism behind this. TS001-1.0.4 says the network server uses it to put devices on "the fastest data rate and minimum TX power possible". If a device stops hearing downlinks, it sets ADRACKReq after <code>ADR_ACK_LIMIT</code> uplinks (64 by default in RP002) and, if nothing arrives within <code>ADR_ACK_DELAY</code> (32) more, raises its power and steps its data rate down. The application's reporting interval has to be valid at the slowest data rate the device might fall back to.</p>

<h3>3. Failure case: ABP with a frame counter in RAM, and keys shared across a batch</h3>

<p>A sensor is provisioned by ABP, and the firmware keeps FCntUp in RAM. After a battery change it restarts at 0. The network server has already accepted frame counters in the thousands, so it discards every new frame as a replay: the device looks dead. The tempting fix is to turn off frame-counter checking for that device in the network server, which also switches off replay protection.</p>

<p>The deeper problem is cryptographic. Because the payload keystream is derived from (key, DevAddr, direction, FCnt, block index), two frames sent with the same ABP key and the same counter are encrypted with the same keystream. XOR the two ciphertexts and the keystream cancels, leaving the XOR of the two plaintexts. For sensor readings with a predictable format that is often enough to recover both. Now suppose the same NwkSKey and AppSKey were flashed into every device in the batch because it was easier in production. One device opened with a debugger (see <a href="/posts/reading-jtag-output-locked-out/">JTAG and debug access on locked parts</a>) yields keys that forge and decrypt traffic for all of them. That breaks the spec's requirement that "compromising the keys of one end-device SHALL NOT compromise the security of the communications of other end-devices".</p>

<p>The fix: use OTAA so each join produces fresh session keys; give each device a unique root key injected at manufacture; persist DevNonce (and, for any remaining ABP devices, frame counters) in non-volatile memory with wear-aware writes; and keep replay checking on in the network server.</p>

<h2>Practical guidance</h2>

<ul>
  <li><strong>Design payloads for the slowest data rate.</strong> 11 bytes in US915 DR0, 51 bytes in EU868 DR0 to DR2. Send binary, not JSON.</li>
  <li><strong>Budget airtime at SF12, not SF7.</strong> Compute time on air with the formula above for your worst-case data rate and check the reporting interval against the duty cycle and the network's fair-use policy.</li>
  <li><strong>Leave ADR on for stationary devices.</strong> The spec says it should be enabled "whenever possible" to increase battery life and network capacity; mobile devices may do better managing their own data rate.</li>
  <li><strong>Prefer OTAA, and keep root keys device-unique.</strong> The 1.1 spec names secure elements and HSMs as options for storing and using NwkKey and AppKey. At minimum, keep keys out of the firmware image and protect the MCU's debug port; on an STM32WL that means readout protection, as covered in <a href="/posts/stm32-vs-esp32/">STM32 vs ESP32</a>.</li>
  <li><strong>Persist DevNonce.</strong> A device that resets DevNonce after power loss is ignored by the join server until the counter passes its last value.</li>
  <li><strong>Threat-model the backend as well as the radio.</strong> Gateways, network server, join server and application server each hold different keys; a <a href="/posts/stride-threat-model-embedded/">STRIDE pass</a> over that data flow shows which compromise exposes what.</li>
</ul>

<p>For EU products, LoRaWAN's own cryptography is only part of the obligation. The Cyber Resilience Act's <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Annex I</a> requires products to "ensure protection from unauthorised access by appropriate control mechanisms" and to protect the integrity of data and commands "against any manipulation or modification not authorised by the user". Shared batch keys and disabled replay checks fail both. See the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA guide for embedded engineers</a> and, for radio equipment, the <a href="/posts/en-18031-red-cybersecurity-firmware/">EN 18031 guide</a>.</p>
`;
