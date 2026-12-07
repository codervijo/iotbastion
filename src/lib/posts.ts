export type Pillar = "Engineering" | "Teardown" | "Compliance" | "Build in Public";

export interface Post {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  dateISO: string;
  readTime: string;
  pillar: Pillar;
  body: string;
  /** Unwritten: listed and routed in dev only, absent from production builds. */
  draft?: boolean;
}

const placeholderBody = `
<p>This post is part of the iotbastion editorial calendar. The full text is being drafted — placeholder content below so the template can be reviewed.</p>

<h2>Why this matters</h2>

<p>Embedded engineers ship products under constraints that don't exist in the rest of software: ROM-fixed bootloaders, parts on five-year backorder, customers in the field for a decade. Security guidance written for cloud teams falls apart on the bench.</p>

<p>This series exists to close that gap with reproducible technical detail, not vendor talking points.</p>

<h3>What to expect</h3>

<ul>
  <li>Bench-verified procedures, not slideware</li>
  <li>Code that compiles against the toolchains people actually use</li>
  <li>Compliance mapped to the silicon, not to a checklist generator</li>
</ul>

<p>If you want the full draft when it lands, the email list at the bottom of the page is the only way I notify subscribers.</p>
`;

const secureBootBody = `
<p>Secure boot gets pitched as a single switch in the reference manual. It isn't. It's a chain — every link verifies the next one, and the chain only matters if it terminates at something you actually trust. Most embedded teams I've worked with implement the first link, get a green build, and ship.</p>

<p>That worked, professionally and legally, for about fifteen years. Under the EU Cyber Resilience Act, it won't.</p>

<h2>The chain, in order</h2>

<p>A correct secure boot does four things, in this sequence, with no gaps:</p>

<ol>
  <li>Immutable ROM verifies the first-stage bootloader against a public key fused into the silicon.</li>
  <li>First-stage bootloader verifies the second-stage / RTOS image against a key it carries — not the same key.</li>
  <li>The application image is verified before its reset vector executes.</li>
  <li>Anti-rollback counters prevent a signed-but-vulnerable older image from being re-flashed.</li>
</ol>

<p>If any link is missing, the chain isn't broken — it's absent. A signed bootloader that boots an unsigned application is a wrapper around an attack surface, not a defense.</p>

<h2>Where teams actually stop</h2>

<p>In my experience reviewing field firmware for motor-control and gateway products, the cutoff is almost always between step 2 and step 3. The reasoning sounds familiar:</p>

<blockquote>"The bootloader is signed and the bootloader will only flash signed images, so the application is implicitly trusted."</blockquote>

<p>Implicit trust is the entire problem. The application sits in the same flash region the bootloader does. Anything with JTAG, a flash programmer, or an unbounded firmware-update path writes there directly. The bootloader's signature check on incoming updates is irrelevant to a write that bypasses the bootloader.</p>

<h3>A minimal verification</h3>

<pre><code class="language-c">// In the bootloader, BEFORE jumping to app_entry()
if (!verify_signature(APP_FLASH_BASE, app_header.length,
                      app_header.signature, &app_pubkey)) {
    enter_recovery_mode();
    // do not return
}

// Anti-rollback: app version must be >= fused minimum
if (app_header.version < otp_read_min_app_version()) {
    enter_recovery_mode();
}

jump_to(app_entry);
</code></pre>

<p>Two checks. Both have to be present. Both have to be in the bootloader, not in the application. An application cannot prove its own integrity for the same reason a person cannot prove they aren't lying.</p>

<h2>The CRA reporting clock</h2>

<p>Under Article 14 of the CRA, a manufacturer has <strong>24 hours</strong> to send an early-warning notification of an actively exploited vulnerability to ENISA and the CSIRT of the member state where the manufacturer is established. Seventy-two hours for the full notification. Fourteen days to confirm whether mitigation is available.</p>

<p>A half-implemented secure boot turns one CVE into a fleet-wide reporting event. If your update channel is the only verification surface and that channel is bypassable, every device with the affected image is in scope.</p>

<h2>What to do on Monday</h2>

<ul>
  <li>Diagram your chain of trust. ROM → BL1 → BL2 → app. Mark every link with the key it uses and where that key lives.</li>
  <li>For every link without a verification step, write down the threat model that justifies skipping it. If you can't, it's a gap.</li>
  <li>Add anti-rollback. OTP fuses or a monotonic counter — pick one and burn it.</li>
  <li>Test the failure path. A debugger-attached flash write of a tampered image must drop you into recovery, not into a brick and not into the tampered image.</li>
</ul>

<p>Secure boot isn't "turn it on." It's "build the chain, test the chain, and accept that the chain is now part of your bill of materials."</p>
`;

const readingJtagBody = `
<p>The board is on the bench, it enumerates nothing, and the debugger reports the target as unavailable. You set the readout protection yourself, three sprints ago, because a checklist told you to. Now you need to know what the firmware did before it stopped, and the one interface designed to tell you is the interface you disabled.</p>

<p>This is a recoverable situation more often than people assume, but only if you triage in the right order. Every invasive step you take closes doors behind you.</p>

<h2>Know which lock you actually set</h2>

<p>"Locked out" covers at least four different states, and they have different exits. Before touching anything, establish which one you are in:</p>

<ol>
  <li><strong>Soft readout protection.</strong> A flag in option bytes or a config word. Debug is refused, but a full chip erase clears the flag and restores access. You lose flash contents, not the part.</li>
  <li><strong>Debug authentication.</strong> Debug is gated behind a challenge-response against a key. If you hold the key, you are not locked out at all — you are missing a step in your tooling.</li>
  <li><strong>Fused permanent disable.</strong> An OTP fuse or one-time-writable word that removes the debug port from the die's behaviour. No erase recovers this. The part is a production part forever.</li>
  <li><strong>Firmware-level lockout.</strong> The port works, but your application reconfigures the pins, disables the debug clock domain, or sleeps before the debugger can attach. This one masquerades as the others and is the most common.</li>
</ol>

<p>Case 4 is worth ruling out first because it costs nothing. If the part supports connect-under-reset, use it: the debugger asserts reset, attaches during the window before your code reconfigures anything, and halts at the reset vector. A large share of "bricked, debug dead" boards are live parts whose firmware simply wins the race.</p>

<h2>What still leaks when the port is genuinely gone</h2>

<p>A debug port is not the only thing on the die that talks. In rough order of cost:</p>

<h3>The boot ROM</h3>

<p>Most modern MCUs ship an immutable boot ROM that predates your code and is not affected by your readout settings. It typically exposes a serial download or recovery mode, entered by strapping a pin or holding a pattern at reset. It will not hand you flash contents on a protected part — that is the point of the protection — but it will answer, and its responses are informative. A boot ROM that responds tells you the silicon is alive, the clock tree is viable, and the power rails are good. That eliminates half the plausible causes of a dead board.</p>

<p>Boot ROMs also emit version banners and structured error codes. Those codes distinguish "image signature invalid" from "flash uninitialised" from "device locked" — three very different diagnoses that look identical from the debugger's side.</p>

<h3>Whatever you left printing</h3>

<p>Any UART, RTT, or trace output your firmware wrote before the failure is still being written, and reading it does not require debug access. This is the single strongest argument for keeping a boot-time log that prints before the application configures anything: peripheral init results, the reset cause register, and the image version. A three-line banner at the top of main costs nothing in production and is the difference between a diagnosis and a guess.</p>

<p>The reset cause register in particular is worth its silicon. Watchdog, brown-out, software reset and pin reset produce completely different investigations, and the register survives the reset that it describes.</p>

<h3>The behaviour of the part itself</h3>

<p>Current draw over time is a coarse but real signal. A part stuck in a tight fault handler, a part in deep sleep, and a part that never left reset have visibly different consumption profiles on a bench supply with a current readout. You are not doing side-channel analysis here, you are checking whether the thing is executing at all.</p>

<h2>What does not work, and wastes a day</h2>

<ul>
  <li><strong>Trying other debug transports on the same locked port.</strong> If SWD is refused by the protection logic, JTAG on the same pins is refused by the same logic. They are two protocols into one debug access port.</li>
  <li><strong>Reflashing over a protected part and expecting a merge.</strong> On most parts, a write attempt against active readout protection triggers a mass erase. That is the designed behaviour, not a bug, and it destroys the evidence you were trying to read.</li>
  <li><strong>Boundary scan as a firmware-debug tool.</strong> Boundary scan tests interconnect. It will find your cracked BGA ball. It will not tell you what the application was doing.</li>
</ul>

<blockquote class="fill-me"><strong>‹FILL›</strong> — One concrete brick from your own bench: which part, which lock state you were actually in, what you tried in what order, and what finally told you the answer. Two or three paragraphs. This is the section a reader cannot get anywhere else, and the reason the post exists.</blockquote>

<h2>Design so you never come back here</h2>

<p>The locked-out situation is a design problem that presents as a debugging problem. Four things prevent it:</p>

<ul>
  <li><strong>Separate development and production provisioning.</strong> Dev parts get debug open and unsigned images. Production parts get locked and signed. If one firmware build and one provisioning script serve both, you will eventually lock a board you needed open.</li>
  <li><strong>Prefer debug authentication over debug disable.</strong> Challenge-response debug gives you an auditable way back in that an attacker without the key does not have. It satisfies the same threat model as a blown fuse and leaves you a door. Where the part supports it, this is close to a free win.</li>
  <li><strong>Keep a recovery path that does not depend on the application.</strong> A boot ROM recovery mode you have actually tested, with the strapping documented and the pin brought to a pad or test point you can reach with a probe.</li>
  <li><strong>Log before you lock.</strong> The boot banner described above, unconditionally, in production.</li>
</ul>

<h2>The compliance angle, briefly</h2>

<p>Debug lockdown is not optional under a regime that expects you to ship a product without exploitable debug interfaces. But the CRA also expects you to handle vulnerabilities on a clock, which means you must be able to diagnose your own fielded firmware quickly. A permanently fused debug port plus no logging is compliant with the first obligation and actively hostile to the second. Debug authentication plus a boot log satisfies both, and that tension is worth raising before someone writes "blow all debug fuses" into a hardening checklist.</p>

<h2>What to do on Monday</h2>

<ul>
  <li>Take a production-configured board and deliberately try to attach. Write down what the failure looks like, so that when it happens for real you recognise which of the four states you are in.</li>
  <li>Test your boot ROM recovery path once, now, and document the strapping in the board file rather than in someone's memory.</li>
  <li>Add the three-line boot banner if it is not there: reset cause, image version, peripheral init result.</li>
  <li>Check whether your part supports debug authentication. If it does and you are using permanent disable instead, you gave up recoverability for nothing.</li>
</ul>
`;

const craBody = `
<p>There are two dates in the Cyber Resilience Act and most teams have only internalised the second one. Full conformity — the essential requirements, the conformity assessment, the CE marking on products with digital elements — applies from <strong>11 December 2027</strong>. That is the date in the slide deck.</p>

<p>The date that already changed your week is <strong>11 September 2026</strong>. The reporting obligations under Article 14 went live that day, and they are in force now. Reporting does not require a conformity assessment, a notified body, or a redesign. It requires you to notice an actively exploited vulnerability in your own product and tell two authorities about it within one day. Almost nobody is staffed for that, and it landed fifteen months ahead of the regime everyone is planning for.</p>

<h2>What Article 14 asks of you</h2>

<p>The reporting duty has three clocks, and they run concurrently from the moment you become aware, not from the moment you finish investigating:</p>

<ol>
  <li><strong>24 hours</strong> — an early warning notification of an actively exploited vulnerability, to ENISA and to the CSIRT designated as coordinator for the member state where you are established.</li>
  <li><strong>72 hours</strong> — a fuller vulnerability notification, including corrective or mitigating measures available.</li>
  <li><strong>14 days</strong> — a final report, once a corrective measure exists.</li>
</ol>

<p>Severe incidents having an impact on the security of the product run a parallel set of clocks: the same 24-hour early warning and 72-hour notification, but a final report due within <strong>one month</strong> of the 72-hour notification rather than 14 days.</p>

<p>Both clocks start when you become aware, and notifications go to ENISA and the coordinating CSIRT through the Single Reporting Platform.</p>

<h2>Why 24 hours is a process problem, not a paperwork problem</h2>

<p>Twenty-four hours is shorter than most embedded escalation paths. Consider what has to happen inside that window: a report arrives somewhere, someone recognises it as an actively exploited vulnerability rather than a support ticket, someone confirms the affected product and versions, and someone with authority files a notification to two separate bodies.</p>

<p>For a typical hardware company the failure mode is not the filing. It is that the report lands in a shared inbox on a Friday, and the person who can distinguish "customer misconfigured the device" from "someone is exploiting our update channel in the field" is an engineer who does not read that inbox.</p>

<p>So the deliverable here is not a document. It is:</p>

<ul>
  <li>A published intake route that a security researcher can find without knowing anyone at your company.</li>
  <li>A named person on call for triage, with a named backup, who can tell a bug from an attack.</li>
  <li>A pre-agreed decision rule for what counts as actively exploited, written before you are under the clock.</li>
  <li>A filled-in notification template and a tested login to the reporting platform. Discovering that nobody has credentials at hour 20 is an avoidable way to miss the deadline.</li>
</ul>

<h2>The requirements that make reporting survivable</h2>

<p>Annex I splits into two parts, and engineers tend to read only the first. Part I is product properties — the things you design in. Part II is vulnerability handling, and it is what determines whether you can meet a 24-hour clock at all:</p>

<ul>
  <li><strong>Know what is in the product.</strong> Identify and document vulnerabilities and components, <em>&ldquo;including by drawing up a software bill of materials in a commonly used and machine-readable format covering at the very least the top-level dependencies of the products&rdquo;</em> (Annex I, Part II, point 1).</li>
  <li><strong>Have a coordinated vulnerability disclosure policy.</strong> The intake route above, in writing, published.</li>
  <li><strong>Ship security updates.</strong> Without delay and, where technically feasible, free of charge and separable from functional updates.</li>
  <li><strong>Test and review regularly.</strong> Not once at certification.</li>
</ul>

<p>The SBOM requirement is the load-bearing one for reporting speed. When a CVE lands against a compression library, the question is "are we affected, in which SKUs, at which firmware versions." Without a component inventory that answer takes days. With one it takes minutes. The 24-hour clock is the reason the SBOM obligation exists, and treating the SBOM as an audit artifact rather than an operational index is the most common way teams satisfy the letter and miss the point.</p>

<h2>What bites firmware specifically</h2>

<p>Three provisions land harder on embedded products than on software:</p>

<p><strong>The support period.</strong> Article 13(8) puts it plainly: the support period shall be at least five years, and where the product is expected to be in use for less than five years, the support period corresponds to that expected use time. For a device with a ten-year field life, whose main MCU goes end-of-life in year three and whose radio module vendor stops publishing patches in year four, this is a supply-chain commitment masquerading as a security requirement. Your support obligation does not expire when your vendor's does.</p>

<p><strong>Updateability.</strong> Nothing in the text says "you must implement OTA." But an obligation to ship security updates without delay, across a support period measured in years, is very difficult to meet on a product that requires a technician and a cable. Devices designed without a field update path are the ones where this regime is genuinely expensive.</p>

<p><strong>Immutable boot code.</strong> If a vulnerability is in ROM or in a region your own secure boot will not let you rewrite, your corrective measure may be mitigation rather than a fix — and you still have to report it, explain it, and live with it for the support period. Worth knowing before you fuse anything.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — How this actually landed in your organisation: who first raised the CRA internally, whether it came from engineering or from sales losing an EU deal, and what the first concrete change was. One or two paragraphs. Readers are trying to calibrate whether their own company's reaction is normal.</blockquote>

<h2>What to do on Monday</h2>

<ul>
  <li>Write down, in one page, who gets paged when a vulnerability report arrives, and who files if that person is on holiday. This is the highest-value hour available to you before September.</li>
  <li>Publish a disclosure route — a security address and a policy page. It takes a morning and it is a prerequisite for everything else.</li>
  <li>Pick one shipping product and try to answer "what third-party code is in this image, at what version." However long it takes is your reporting latency today.</li>
  <li>For each shipping SKU, write the support-period end date next to the vendor-support end date for its critical parts. Where the first is later than the second, you have found the real work.</li>
</ul>
`;

const sbomBody = `
<p>Ask a backend team for a software bill of materials and you get a clean answer in about four seconds, because a package manager already knows. Every dependency was declared, resolved, versioned and locked by a tool whose entire job is knowing what is installed.</p>

<p>Firmware has no such tool, because firmware has no such moment. An image is not installed, it is linked. What ends up in flash arrived through half a dozen mechanisms, most of which leave no record, and a list generated from the one mechanism that does keep records will describe a small fraction of what you shipped.</p>

<h2>What is actually in the image</h2>

<p>Walk a typical connected-product image and count the origins:</p>

<ul>
  <li><strong>An RTOS</strong>, very likely a fork — vendor-patched, or locally patched for a scheduling bug three years ago.</li>
  <li><strong>The silicon vendor's HAL and board-support package</strong>, vendored into your tree as source, with no version anywhere except a comment in a header.</li>
  <li><strong>Radio and connectivity stacks</strong>, often precompiled binary blobs under NDA, shipped as a .a with a filename that encodes a version the vendor does not publish notes for.</li>
  <li><strong>A crypto library</strong>, configured down with a dozen build flags, which means the CVE that applies to the upstream project may or may not apply to your build.</li>
  <li><strong>Toolchain runtime</strong> — libgcc, a C library such as newlib or picolibc — linked in, third-party, and almost never listed.</li>
  <li><strong>ROM code</strong> you did not write, cannot patch, and are nonetheless shipping.</li>
  <li><strong>Bootloader</strong>, possibly a different project with a different licence and its own dependency set.</li>
</ul>

<p>A dependency-manager-style list captures, at best, the middleware you fetched with a package tool. Everything vendored, every blob and the entire toolchain runtime are invisible to it. That is the gap an auditor walks into.</p>

<h3>The blob problem</h3>

<p>A binary you cannot inspect still has to appear in the inventory, and you will not get a component version from it by scanning. The honest entry records what you actually know: the supplier, the filename and build identifier as delivered, a cryptographic hash of the exact artifact you linked, and the date and channel you received it on. A hash is not a version, but it is verifiable and it is true, which puts it well ahead of a guessed version string.</p>

<p>This also gives you something operationally useful. When the vendor eventually publishes an advisory, the question "did we ship the affected build" becomes a hash comparison rather than an archaeology project.</p>

<h2>What the regulation actually requires</h2>

<p>Annex I Part II of the CRA asks for an SBOM in a commonly used, machine-readable format, covering <em>at the very least</em> the top-level dependencies of the product.</p>

<p>Two things follow, and they pull in opposite directions. First, the bar is lower than the SBOM discourse implies — top-level dependencies, machine-readable, that is the floor. Second, "at the very least" is doing real work in that sentence, and a top-level-only SBOM will not answer the question the reporting clock asks you. Vulnerabilities do not respect dependency depth. The compression library that becomes your emergency is three levels down, statically linked, and not top-level anything.</p>

<p>So there are two documents in play and it is worth being deliberate about which you are building: the compliance artifact, which satisfies the text, and the operational inventory, which lets you answer an exposure question in minutes. Build the second and the first falls out of it. Build only the first and you will build the second anyway, in an emergency, at three in the morning.</p>

<h2>Format: prefer CycloneDX here</h2>

<p>SPDX and CycloneDX are both accepted machine-readable formats and both are fine choices for software. For firmware, CycloneDX has two features that matter enough to decide it:</p>

<ul>
  <li><strong>Component types beyond "library"</strong> — it can distinguish firmware, device, and file-level components, which is how embedded images are actually shaped.</li>
  <li><strong>Pedigree</strong> — a first-class way to say "this is upstream version X, with these patches applied." Given that a patched vendor fork is the normal case in embedded, a format that cannot express it will force you to lie by omission.</li>
</ul>

<pre><code class="language-json">{
  "type": "library",
  "name": "some-rtos",
  "version": "10.4.3",
  "purl": "pkg:generic/some-rtos@10.4.3",
  "hashes": [
    { "alg": "SHA-256", "content": "9f2b...c41a" }
  ],
  "pedigree": {
    "patches": [
      {
        "type": "backport",
        "diff": { "url": "https://internal/patches/tcp-window-fix.diff" },
        "resolves": [
          { "type": "security", "id": "CVE-0000-00000" }
        ]
      }
    ]
  }
}
</code></pre>

<p>That fragment says something a flat list cannot: the component is a fork, here is what was changed, and here is which issue the change addresses. An auditor asking "you list an affected version, why are you not affected" has their answer in the document instead of in a meeting.</p>

<h2>Generate it from the build, not from a scan</h2>

<p>The reliable source of truth for what is in an image is the thing that produced the image. A post-hoc binary scan is a heuristic; your linker has the facts.</p>

<p>In practice that means the SBOM is a build artifact, emitted by the same CI job that emits the image, from the map file and the dependency manifests, with blob hashes computed at link time. Three properties make it trustworthy: it is regenerated on every build so it cannot drift, it is versioned alongside the image so you can retrieve the inventory for any firmware that ever shipped, and it fails the build when a component appears with no recorded origin. That last rule is the one that keeps the document honest a year later.</p>

<p>The archive matters as much as the generation. You will be asked about an image you shipped eighteen months ago, on a support period measured in years. An SBOM that only describes main is not an inventory, it is a snapshot.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Your own toolchain reality: which build system you generate from, what your worst undocumented component actually was, and how long the first honest inventory of a shipping image took you. Two paragraphs. The concrete number is what makes the argument land, because every reader is quietly guessing at their own.</blockquote>

<h2>What to do on Monday</h2>

<ul>
  <li>Take one shipping image and list every third-party artifact in it, by hand, including the toolchain runtime and any blob. Note where the version came from. Entries where the answer is "a comment in a header" are your risk.</li>
  <li>Hash every binary blob you link and commit the hashes. Do this even before you pick a format — it is the part you cannot reconstruct later.</li>
  <li>Emit a CycloneDX document from CI next to the image, and archive both under the same version tag.</li>
  <li>Add a build rule that fails on a component with no recorded supplier and no hash.</li>
</ul>
`;

const canBusBody = `
<p>CAN is a 1980s in-vehicle protocol that does exactly what it was designed to do, which is move short messages between cooperating microcontrollers inside a sealed metal box, reliably, in electrical noise, with no central arbiter. It is genuinely excellent at that. Every serious attack against it exploits the same thing: the assumption that everything on the bus is on your side.</p>

<p>I have written firmware for about ten years — motor control and connected industrial gear, mostly Cortex-M class parts running an RTOS or bare metal. For the last four of those, the work has mostly been some flavour of making an existing product talk to the cloud without burning it down.</p>

<p>That last sentence is where CAN becomes a security problem rather than a wiring problem. The products I am describing were designed as closed systems. The bus was internal, the enclosure was sealed, and the threat model was electrical noise. Then someone adds a gateway so the fleet can be monitored remotely, and a bus designed on the assumption that every participant is cooperative acquires a participant that is reachable from somewhere else. Nothing about the protocol changed. Everything about the assumption did.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — The two paragraphs above are drawn from what you already state publicly on /about (motor control and connected industrial gear, Cortex-M class, RTOS or bare metal, about ten years, last four spent adding connectivity to existing products) — check they are right, then add the part only you have: the bus topologies you actually shipped, and one incident where CAN's trust model caused a real problem on the bench or in the field. One or two paragraphs. The analysis below is generic without it.</blockquote>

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

<blockquote class="fill-me"><strong>‹FILL›</strong> — Your view on what is actually deployable on a constrained part: where the MAC cost landed in your timing budget, or why you concluded monitoring was the pragmatic answer instead. One or two paragraphs, concrete about the part and the loop rate.</blockquote>

<h2>Why this is now a compliance question</h2>

<p>A CAN-based product with any network-facing interface is a product with digital elements, and the essential requirements expect protection of the integrity of transmitted data and appropriate confidentiality and access control. "The protocol does not support authentication" describes the protocol, not a conformity position. Where authentication is genuinely infeasible, the defensible answer is a documented threat model plus compensating controls — segmentation you have tested, monitoring you actually run, per-unit diagnostic keys — rather than silence.</p>

<h2>What to do on Monday</h2>

<ul>
  <li>Put a logger on the control bus of a shipping product for an hour. Write down the identifiers, their periods, and which nodes should be transmitting each. Most teams do not have this document.</li>
  <li>Find out whether your diagnostic key is per-unit or per-product-line. If nobody knows, it is per-product-line.</li>
  <li>Test your gateway at frame level: transmit on the untrusted side and record what appears on the protected side. Compare against what the design says should cross.</li>
  <li>For one safety-relevant signal, work out what the receiver does with a value that is plausible but stale. If the answer is "uses it," you have a freshness problem independent of any attacker.</li>
</ul>
`;

// Reading time is DERIVED from the body, never hand-written. The previous
// hardcoded values had drifted into fiction (a 541-word post advertised as
// "12 min read"), and any hand-maintained figure drifts again the moment a
// body is edited. WORDS_PER_MINUTE is a stated convention, not a measurement.
const WORDS_PER_MINUTE = 200;

function readingTime(body: string): string {
  const words = body
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return `${Math.max(1, Math.round(words / WORDS_PER_MINUTE))} min read`;
}

const rawPosts: Omit<Post, "readTime">[] = [
  {
    slug: "secure-boot-isnt-just-turn-it-on",
    title: 'Secure Boot Isn\'t "Just Turn It On" — What Embedded Engineers Actually Miss',
    excerpt:
      "Secure boot is a chain of trust, not a checkbox. Most embedded teams implement the first link (ROM verifies the bootloader) and stop. Under the EU Cyber Resilience Act, a half-implemented secure boot won't just be a security problem — it'll be a compliance problem with a 24-hour reporting clock.",
    date: "April 14, 2026",
    dateISO: "2026-04-14",
    pillar: "Engineering",
    body: secureBootBody,
  },
  {
    slug: "reading-jtag-output-locked-out",
    title: "Reading JTAG Output When You've Locked Yourself Out",
    excerpt:
      "Fuses blown, debug disabled, and a brick on the bench. A walkthrough of the side-channels that still leak useful state — and the ones that don't.",
    date: "April 28, 2026",
    dateISO: "2026-04-28",
    pillar: "Engineering",
    body: readingJtagBody,
  },
  {
    slug: "eu-cra-what-every-embedded-engineer-should-know",
    title:
      "EU Cyber Resilience Act: What Every Embedded Engineer Should Know Now That Article 14 Reporting Is Live",
    excerpt:
      "Article 14 reporting went live on 11 September 2026; full conformity follows on 11 December 2027. The working engineer's read of what is in force now, what the three clocks actually demand, and what to have on the bench.",
    date: "May 5, 2026",
    dateISO: "2026-05-05",
    pillar: "Compliance",
    body: craBody,
  },
  {
    slug: "sbom-for-embedded-firmware",
    title: "SBOM for Embedded Firmware: Why Your Python-Generated List Won't Pass a CRA Audit",
    excerpt:
      "A pip-freeze-style SBOM ignores half of what's in a firmware image: vendor blobs, ROM patches, RTOS forks, board-support packages. What an auditor will actually expect.",
    date: "May 12, 2026",
    dateISO: "2026-05-12",
    pillar: "Compliance",
    body: sbomBody,
  },
  {
    slug: "teardown-badbox-2-botnet",
    title: "Teardown: How the BadBox 2.0 Botnet Reached 10M Devices Through Pre-Installed Malware",
    excerpt:
      "A walk through the supply-chain path that put the same payload on a million unrelated Android TV boxes — and what the embedded equivalent looks like in your own factory line.",
    date: "May 19, 2026",
    dateISO: "2026-05-19",
    pillar: "Teardown",
    body: placeholderBody,
    draft: true,
  },
  {
    slug: "can-bus-security-weak-points",
    title: "CAN Bus Security: What 10 Years of Motor Control Taught Me About the Protocol's Weak Points",
    excerpt:
      "CAN was designed for trust between cooperating MCUs in a sealed enclosure. Every modern attack against it exploits the same assumption. Notes from a decade on the bench.",
    date: "May 26, 2026",
    dateISO: "2026-05-26",
    pillar: "Engineering",
    body: canBusBody,
  },
];

export const posts: Post[] = rawPosts
  .filter((p) => !(p.draft && import.meta.env.PROD))
  .map((p) => ({
  ...p,
  readTime: readingTime(p.body),
}));

export function getPost(slug: string): Post | undefined {
  return posts.find((p) => p.slug === slug);
}

export function getAdjacentPosts(slug: string) {
  const i = posts.findIndex((p) => p.slug === slug);
  return {
    prev: i > 0 ? posts[i - 1] : undefined,
    next: i >= 0 && i < posts.length - 1 ? posts[i + 1] : undefined,
  };
}
