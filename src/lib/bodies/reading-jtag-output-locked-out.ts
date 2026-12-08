import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "reading-jtag-output-locked-out",
  title: "JTAG Explained: Reading Debug Output When You're Locked Out",
  excerpt:
    "What JTAG is (TAP, TCK/TMS/TDI/TDO, boundary scan vs debug, JTAG vs SWD) and what still leaks when readout protection has locked you out.",
  date: "April 28, 2026",
  dateISO: "2026-04-28",
  pillar: "Engineering",
};

export const body = `
<p>The board is on the bench, it enumerates nothing, and the debugger reports the target as unavailable. You set the readout protection yourself, three sprints ago, because a checklist told you to. Now you need to know what the firmware did before it stopped, and the one interface designed to tell you is the interface you disabled.</p>

<p>This is a recoverable situation more often than people assume, but only if you triage in the right order. Every invasive step you take closes doors behind you. Triage depends on knowing what the port actually is, so that comes first.</p>

<h2>What JTAG is</h2>

<p>JTAG is the common name for IEEE 1149.1, the <a href="https://standards.ieee.org/ieee/1149.1/4484/">Standard for Test Access Port and Boundary-Scan Architecture</a>. The name comes from the Joint Test Action Group that drafted it, and it became an IEEE standard in 1990. It defines a small synchronous serial port on the chip, the Test Access Port (TAP), and a state machine behind it. It was built to test solder joints on boards too dense to probe. The same port is now how most debuggers halt a CPU, read memory and program flash. When someone says "the JTAG interface", they usually mean the TAP plus whatever vendor debug logic sits behind it.</p>

<h3>The signals</h3>

<ul>
  <li><strong>TCK</strong> (test clock). All TAP activity is synchronous to it.</li>
  <li><strong>TMS</strong> (test mode select). Its value at each TCK edge steers the TAP state machine.</li>
  <li><strong>TDI</strong> (test data in). Data is shifted into whichever register is currently selected.</li>
  <li><strong>TDO</strong> (test data out). This is the far end of that register, driven after the falling edge of TCK.</li>
  <li><strong>TRST</strong> (usually nTRST, active low). This optional asynchronous reset for the test logic can be left off because TMS can do the same job. Hold TMS high for five TCK cycles and the TAP ends up in Test-Logic-Reset from any state.</li>
</ul>

<p>That is four wires, or five with TRST, plus ground and a reference voltage for the probe. Which header they end up on is a separate question, covered in the <a href="/posts/jtag-swd-connector-pinout-reference/">JTAG and SWD connector pinout reference</a>.</p>

<h3>The state machine</h3>

<p>The TAP controller is a 16-state machine clocked by TCK and steered only by TMS. It has two mirrored branches. One captures, shifts and updates the instruction register (IR). The other does the same for whichever data register (DR) the current instruction selected. Every operation follows the same pattern. The probe walks to Shift-IR and clocks in an instruction, walks to Shift-DR and clocks data through the selected register, then passes through Update so the result takes effect. A probe "talking JTAG" is toggling TMS to move through this graph and shifting bits through TDI and TDO.</p>

<p>The standard makes a small set of instructions mandatory. BYPASS uses an all-ones opcode and connects a one-bit register so a device can be skipped. SAMPLE, PRELOAD and EXTEST operate on the boundary-scan register. IDCODE is optional but close to universal. It selects a 32-bit register whose first bit shifted out is always 1, and the rest encodes manufacturer, part number and version. That is how a probe identifies a part before it knows anything else about it. Devices daisy-chain: TDO of one feeds TDI of the next, with TCK and TMS shared. That is how a probe can report three devices in the chain on a board with one connector.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Paste real chain-scan output from one of your own boards (OpenOCD or your probe's tool): the detected IDCODEs and IR lengths, with the board and parts named. Real output only. One or two sentences on what it told you.</blockquote>

<h3>Boundary scan versus debug access</h3>

<p>Two very different things share these four wires. <strong>Boundary scan</strong> is what 1149.1 itself specifies. Each I/O pin has a cell that can sample or drive the pin independently of the core. The part's BSDL (Boundary Scan Description Language) file describes those cells. With it, a tester can drive one chip's pins and read them on another, which finds opens and shorts on a populated board. Boundary scan never touches the CPU.</p>

<p><strong>Debug access</strong> is not defined by 1149.1. It uses the TAP only as a transport. Vendors add private instructions that select their own data registers. On Arm parts that is the JTAG-DP described in the <a href="https://developer.arm.com/documentation/ihi0031/latest/">Arm Debug Interface Architecture Specification (ADIv5)</a>, with access ports behind it that read memory and control the core. Readout protection and debug authentication act on this debug path, which is why the rest of this post is about it.</p>

<h3>JTAG versus SWD</h3>

<p>Serial Wire Debug (SWD) is Arm's two-pin alternative. It uses SWCLK and a bidirectional SWDIO, and ADIv5 defines it, not IEEE 1149.1. SWD only carries Arm debug traffic, so it reaches the debug port and never a boundary-scan register. Parts that support both protocols usually implement an SWJ-DP. On an SWJ-DP, TMS doubles as SWDIO and TCK as SWCLK, and the probe switches the port from JTAG to SWD by sending a defined select sequence on that pin. Original SWD is point-to-point, and SWD protocol version 2 (ADIv5.2) adds multi-drop. For debugging a single Cortex-M, SWD is the usual choice because it needs two signal pins instead of four or five. For boundary-scan testing or a mixed-vendor chain, you need JTAG. The two-wire "compact JTAG" (cJTAG, IEEE 1149.7) is a reduced-pin form of JTAG itself and is not SWD.</p>

<p>The point that matters for the rest of this post is that JTAG-DP and SW-DP are two front ends to the same debug port. Whatever locks one usually locks both.</p>

<h3>JTAG programmer or JTAG debugger: what probe you need</h3>

<p>These are usually the same hardware. A JTAG adapter or probe sits between a USB host and the target and turns host commands into TCK/TMS/TDI/TDO (or SWCLK/SWDIO) edges. "Programmer" describes the job of writing flash or configuring a device. "Debugger" describes the job of halting, stepping and reading memory, usually under GDB or an IDE. On a microcontroller, programming over JTAG or SWD normally goes through the debug path: the tool halts the core and drives the flash controller, often by loading a small flash algorithm into RAM. That is why a locked debug port blocks both jobs. FPGAs and CPLDs differ. They are configured through JTAG instructions defined on top of the TAP, either vendor-specific or following <a href="https://standards.ieee.org/ieee/1532/3366/">IEEE 1532</a> for in-system configuration, with no CPU debug port involved.</p>

<p>Probes fall into two broad camps. Vendor probes ship with the vendor's tools and usually implement that vendor's part-specific flows. Open designs such as Arm's <a href="https://arm-software.github.io/CMSIS_5/DAP/html/index.html">CMSIS-DAP</a> work with open host software like <a href="https://openocd.org/">OpenOCD</a> and pyOCD. For locked-out work, the brand matters less than three checks:</p>

<ul>
  <li><strong>Reset control.</strong> Connect-under-reset needs the probe to drive the target's reset line, so nRESET has to be wired to the debug header.</li>
  <li><strong>Your part's unlock flow.</strong> Confirm that your host tool implements the mass-erase, option-byte or debug-authentication sequence for your exact part. Generic tooling does not always do so.</li>
  <li><strong>Voltage reference.</strong> The probe has to match the target's I/O voltage through the reference pin rather than drive its own level into the part.</li>
</ul>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Which probe(s) you actually keep on the bench for this kind of recovery work, and the one reason you reach for each. One or two sentences, no prices.</blockquote>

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
