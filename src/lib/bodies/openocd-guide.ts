// v3.B — OpenOCD guide. Primary keyword: "openocd". Secondaries: "openocd jtag", "openocd swd".
// Sources fetched 2026-12-24: OpenOCD User's Guide (openocd.org/doc/html — About, Running,
// OpenOCD Project Setup, Server Configuration, Debug Adapter Configuration, Reset Configuration,
// TAP Declaration, Config File Guidelines, General Commands, Flash Commands, Flash Programming,
// GDB and OpenOCD, FAQ); OpenOCD official GitHub mirror (tcl/interface/stlink.cfg,
// tcl/interface/cmsis-dap.cfg, tcl/board/st_nucleo_f4.cfg, tcl/target/st/stm32f4x.cfg,
// src/jtag/core.c, src/target/adi_v5_swd.c); openocd.org/pages/getting-openocd.html.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "openocd-guide",
  title: "OpenOCD Guide: Config Files, JTAG/SWD, Flashing and GDB",
  excerpt:
    "How OpenOCD's interface and target config files fit together, how to pick JTAG or SWD, flash with program, attach GDB, and read the errors it prints.",
  date: "December 24, 2026",
  dateISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "Do I need to write my own OpenOCD config file?",
      a: "Often not at first. OpenOCD ships an interface/ directory with one file per debug adapter, a target/ directory for chips and a board/ directory for whole boards. The user guide's best case is two files: openocd -f interface/ADAPTER.cfg -f board/MYBOARD.cfg. You write your own when your board is not covered, typically a board file that sources an existing target file and adds your flash and reset wiring, plus a user openocd.cfg for project-specific settings like ports.",
    },
    {
      q: "Should I use JTAG or SWD with OpenOCD?",
      a: "On Arm Cortex-M parts that support both, SWD is the usual choice: it needs fewer signal wires and does everything debugging and flash programming need. Use JTAG when you need boundary scan, when the chip is not Arm, or when several devices share one scan chain. Select it with transport select jtag or transport select swd, after the interface file and before the target file.",
    },
    {
      q: "What do ports 3333, 4444 and 6666 do?",
      a: "They are OpenOCD's default servers: 3333 is the GDB remote protocol port (the first target; additional targets take 3334 and up), 4444 is a telnet console for a human typing OpenOCD commands, and 6666 is a Tcl RPC port intended for scripts. Each can be moved or set to disabled with gdb port, telnet port and tcl port. By default OpenOCD listens on the loopback interface only.",
    },
    {
      q: "What does 'JTAG scan chain interrogation failed: all ones' mean?",
      a: "OpenOCD shifted a test pattern through the chain and got back only 1s (or, in the 'all zeroes' variant, only 0s). The comment in OpenOCD's source says all-ones tends to mean no target is answering and all-zeroes can mean a target stuck in JTAG reset. Check target power, ground, the cable orientation and pinout, and lower adapter speed before you suspect the config file.",
    },
    {
      q: "Can OpenOCD read firmware off a locked chip?",
      a: "Not through the debug port if readout protection is doing its job. OpenOCD exposes the vendor lock and unlock commands, and the user guide documents that unlocking a read-protected STM32F1 triggers a mass erase of the whole device. Recovery commands on other families, such as stellaris recover, likewise restore the part to an erased state. The firmware is gone, not dumped.",
    },
  ],
};

export const body = `
<p>OpenOCD (Open On-Chip Debugger) is a free program that runs on your PC, drives a USB debug adapter, and talks JTAG or SWD to the chip on your board. It lets you halt the CPU, read and write memory and registers, program flash, and act as a GDB server so <code>arm-none-eabi-gdb</code> (or any GDB built for your target) can debug the firmware. You start it with an interface config file for the adapter and a target or board config file for the chip: <code>openocd -f interface/stlink.cfg -f board/st_nucleo_f4.cfg</code>. Once it is running, GDB connects on port 3333 and a telnet console listens on port 4444.</p>

<p>Everything specific on this page — commands, flags, default ports, error strings — comes from the <a href="https://openocd.org/doc/html/index.html">OpenOCD User's Guide</a> (the copy fetched documents release 0.12.0+dev) or from the config scripts and C source in the <a href="https://github.com/openocd-org/openocd">official GitHub mirror</a> of the OpenOCD repository, linked where each fact is used. If you need the physical side first — which header pin is which — see the <a href="/posts/jtag-swd-connector-pinout-reference/">JTAG and SWD connector pinout reference</a>.</p>

<h2>What OpenOCD actually is</h2>

<p>The <a href="https://openocd.org/doc/html/About.html">About chapter</a> describes the project as providing "debugging, in-system programming and boundary-scan testing for embedded target devices", with the help of a debug adapter: a small hardware module that produces the electrical signalling the host PC cannot. That split matters. OpenOCD is software; the adapter (an ST-LINK, a J-Link, a CMSIS-DAP probe, an FTDI-based dongle) is hardware; and the protocol between adapter and chip is the <em>transport</em> — JTAG, SWD, or a vendor one such as ST's SWIM.</p>

<p>OpenOCD sits in the middle and exposes three front doors once it starts, which the <a href="https://openocd.org/doc/html/Server-Configuration.html">Server Configuration chapter</a> lists with their defaults:</p>

<table>
  <thead>
    <tr><th>Port</th><th>Command to change it</th><th>What it is for</th></tr>
  </thead>
  <tbody>
    <tr><td>3333</td><td><code>gdb port</code></td><td>GDB remote protocol. The first target uses the base port, the second target port + 1, and so on.</td></tr>
    <tr><td>4444</td><td><code>telnet port</code></td><td>"Interaction with one human through Tcl commands" — type <code>halt</code>, <code>mdw</code>, <code>flash info 0</code> here.</td></tr>
    <tr><td>6666</td><td><code>tcl port</code></td><td>A simplified RPC connection, "intended as a machine interface" for scripts.</td></tr>
  </tbody>
</table>

<p>Any of them can be set to <code>disabled</code>, and the guide says you may want to do that "for reasons including security". The <a href="https://openocd.org/doc/html/General-Commands.html"><code>bindto</code> command</a> controls which interface they listen on; by default OpenOCD listens on the loopback interface only, and the guide suggests <code>bindto 0.0.0.0</code> only "if your network environment is safe". Nothing in the server chapter describes authentication on these ports, so treat them as open: anyone who can reach the telnet port can type the same commands you can, flash erase included.</p>

<h2>The config file model</h2>

<p>Most of the confusion with OpenOCD is about config files, so it is worth being exact. The <a href="https://openocd.org/doc/html/OpenOCD-Project-Setup.html">Project Setup chapter</a> says the OpenOCD scripts directory has three main kinds of reusable file, each in its own subdirectory:</p>

<ul>
  <li><strong><code>interface/</code></strong> — one per debug adapter. It names the adapter driver and its USB IDs.</li>
  <li><strong><code>target/</code></strong> — one per chip: its TAPs or debug access port, CPU targets and flash banks.</li>
  <li><strong><code>board/</code></strong> — one per board. It usually sources an interface file and a target file, then adds the board's reset wiring and any external flash.</li>
</ul>

<p>On top of those you keep a <strong>user config file</strong> — <code>openocd.cfg</code> in your project directory — for things that belong to your setup rather than the hardware. The guide's examples are TCP port choices and debugging aids such as vector catch. If you run <code>openocd</code> with no <code>-f</code> or <code>-c</code> options, it reads <code>openocd.cfg</code> from the current directory (<a href="https://openocd.org/doc/html/Running.html">Running chapter</a>).</p>

<h3>-f, -c and the search path</h3>

<p>From <code>openocd --help</code>, as printed in the Running chapter:</p>

<table>
  <thead>
    <tr><th>Option</th><th>Meaning</th></tr>
  </thead>
  <tbody>
    <tr><td><code>-f</code>, <code>--file</code></td><td>Use configuration file &lt;name&gt;. Repeatable; files are processed in order.</td></tr>
    <tr><td><code>-c</code>, <code>--command</code></td><td>Run a command, exactly as if it appeared in a config file.</td></tr>
    <tr><td><code>-s</code>, <code>--search</code></td><td>Add a directory to search for config files and scripts.</td></tr>
    <tr><td><code>-d</code>, <code>-d&lt;n&gt;</code></td><td>Set debug level; plain <code>-d</code> sets level 3. The default is 2 (info, warnings, errors).</td></tr>
    <tr><td><code>-l</code>, <code>--log_output</code></td><td>Redirect log output to a file.</td></tr>
  </tbody>
</table>

<p>A name like <code>interface/stlink.cfg</code> is resolved against a search path that starts with the current directory, then <code>-s</code> directories, <code>$OPENOCD_SCRIPTS</code>, per-user locations such as <code>$HOME/.config/openocd</code> and <code>$HOME/.openocd</code>, and finally the site and OpenOCD-supplied script libraries. The first match wins — so a stray <code>target/foo.cfg</code> in your working directory silently shadows the shipped one. Inside a config file the same lookup is spelled <code>source [find interface/stlink.cfg]</code>. One more trap from the same chapter: don't use script names or paths containing <code>#</code>, because that character begins a Tcl comment.</p>

<h3>What a real board file looks like</h3>

<p>This is the complete <a href="https://github.com/openocd-org/openocd/blob/master/tcl/board/st_nucleo_f4.cfg"><code>board/st_nucleo_f4.cfg</code></a> from the OpenOCD repository, minus its comment header. It is a good model for writing your own:</p>

<pre><code class="language-tcl">source [find interface/stlink.cfg]

transport select swd

source [find target/st/stm32f4x.cfg]

reset_config srst_only</code></pre>

<p>Four lines, in a deliberate order: adapter, transport, chip, then the board's reset wiring. The <a href="https://github.com/openocd-org/openocd/blob/master/tcl/target/st/stm32f4x.cfg">target file it sources</a> is where the chip knowledge lives. Among other things it:</p>

<ul>
  <li>declares the debug port with <code>swj_newdap ... -expected-id $_CPUTAPID</code>, using <code>0x4ba00477</code> when the transport is JTAG and <code>0x2ba01477</code> when it is SWD;</li>
  <li>adds a second JTAG TAP for boundary scan (<code>jtag newtap $_CHIPNAME bs -irlen 5</code>) only <code>if {[using_jtag]}</code>;</li>
  <li>declares the internal flash bank with the <code>stm32f2x</code> driver and a working area in SRAM at <code>0x20000000</code>;</li>
  <li>sets <code>adapter speed 2000</code> with the comment "F_CPU after reset is 16 MHz";</li>
  <li>on <code>examine-end</code>, sets bits in DBGMCU registers at <code>0xE0042004</code> and <code>0xE0042008</code> so debug keeps working in low-power modes and the watchdogs stop counting while the core is halted.</li>
</ul>

<p>That last item is the kind of detail the <a href="https://openocd.org/doc/html/OpenOCD-Project-Setup.html">Project Setup chapter</a> warns about under "Target Software Changes": a watchdog that keeps counting while the debugger has the CPU halted will reset the chip in the middle of your session, and an idle loop that executes WFI can gate the clock that the debug logic needs. The shipped target file handles both for this chip family. A target file you write for a new part has to do the same.</p>

<h2>OpenOCD with JTAG vs SWD</h2>

<p>The <a href="https://openocd.org/doc/html/Debug-Adapter-Configuration.html#Transport-Configuration">Transport Configuration section</a> describes the two main transports this way:</p>

<ul>
  <li><strong>JTAG</strong> is "the original transport supported by OpenOCD, and most of the OpenOCD commands support it". It exposes a chain of one or more TAPs, each of which must be declared, and it "supports both debugging and boundary scan testing".</li>
  <li><strong>SWD</strong> is "an ARM-specific transport which exposes one Debug Access Point". It uses fewer signal wires, "is debug-oriented, and does not support boundary scan testing". Newer SW-DP v2 / SWJ-DP v2 devices support multi-drop, where several devices share one SWD connection — but only the <code>cmsis_dap</code> (CMSIS-DAP v2), <code>ftdi</code> and bitbang-based drivers support it.</li>
</ul>

<p>The decision in practice:</p>

<table>
  <thead>
    <tr><th>Situation</th><th>Use</th><th>Why</th></tr>
  </thead>
  <tbody>
    <tr><td>Arm Cortex-M, debugging and flashing</td><td>SWD</td><td>Fewer signal wires than JTAG; debugging and flash programming are both supported.</td></tr>
    <tr><td>Board-level test of solder joints and nets</td><td>JTAG</td><td>Boundary scan exists only on JTAG.</td></tr>
    <tr><td>Non-Arm core</td><td>JTAG</td><td>SWD is Arm-specific.</td></tr>
    <tr><td>Several chips daisy-chained on one header</td><td>JTAG (or SWD multi-drop if the parts and adapter support it)</td><td>JTAG chains TAPs; SWD multi-drop needs SW-DP v2 and a capable driver.</td></tr>
  </tbody>
</table>

<p>You pick with <code>transport select jtag</code> or <code>transport select swd</code>. The guide notes that with no argument, <code>transport select</code> auto-selects the first transport the adapter supports if none is chosen yet. <code>transport list</code> shows what your build of OpenOCD supports, and <code>adapter list</code> prints each compiled-in driver with its transports — the guide's example output is <code>ftdi { jtag swd }</code>. The <a href="https://github.com/openocd-org/openocd/blob/master/tcl/interface/stlink.cfg">shipped <code>stlink.cfg</code></a> leaves all three of its <code>transport select</code> lines (jtag, swd, swim) commented out, which is why the board file above sets it explicitly.</p>

<h3>Clock speed</h3>

<p><code>adapter speed</code> takes kilohertz: <code>adapter speed 3000</code> is 3 MHz. The <a href="https://openocd.org/doc/html/Debug-Adapter-Configuration.html#JTAG-Speed">JTAG Speed section</a> says the speed actually used "won't be faster than the speed specified", that the limit can be lowered by PCB routing or wiring to an external adapter, and that legacy ARM7, ARM9 and ARM11 cores accept a JTAG clock of at most one sixth of the CPU clock. Modern ADIv5+ debug logic "is always self-clocked", so the debug clock can be much higher than the CPU clock. <code>adapter speed 0</code> selects adaptive clocking (RTCK) where the core, board and adapter all support it; the <code>jtag_rclk 3000</code> helper tries RTCK and falls back to 3 MHz.</p>

<p>The <a href="https://openocd.org/doc/html/FAQ.html">FAQ</a> gives the reason to start slow: some chips come out of reset on a slow clock (its example is an Atmel AT91SAM starting at 32 kHz) and you may need a JTAG clock as low as 1–4 kHz to debug the startup sequence. When nothing works, lowering the speed is the cheapest experiment you can run.</p>

<h2>Flashing with OpenOCD</h2>

<p>The simplest route is the <code>program</code> helper. Its signature in the <a href="https://openocd.org/doc/html/Flash-Commands.html">Flash Commands chapter</a> is:</p>

<pre><code>program filename [preverify] [verify] [reset] [exit] [offset]</code></pre>

<p>The <a href="https://openocd.org/doc/html/Flash-Programming.html">Flash Programming chapter</a> spells out what it does in order: run <code>init</code>; run <code>reset init</code> to reset and halt the target and execute its reset-init scripts; call <code>flash write_image</code> to erase and write the file; if <code>preverify</code> is given, verify first and flash only if that fails; run <code>verify_image</code> if <code>verify</code> is given; <code>reset run</code> if <code>reset</code> is given; shut OpenOCD down if <code>exit</code> is given. The guide's own examples:</p>

<pre><code class="language-bash"># ELF, Intel HEX or S19 carry their own load addresses
openocd -f board/stm32f3discovery.cfg \\
  -c "program filename.elf verify reset exit"

# a raw .bin has no addresses, so pass the flash base
openocd -f board/stm32f3discovery.cfg \\
  -c "program filename.bin exit 0x08000000"</code></pre>

<p>The second example is where people lose an afternoon. A <code>.bin</code> is just bytes; without the offset OpenOCD has no way to know it belongs at the start of internal flash. Prefer the ELF from your build whenever you can.</p>

<p>For finer control, the lower-level commands from the <a href="https://openocd.org/doc/html/Flash-Commands.html">Flash Commands</a> and <a href="https://openocd.org/doc/html/General-Commands.html">General Commands</a> chapters are available from the telnet console or <code>-c</code>:</p>

<ul>
  <li><code>flash banks</code> and <code>flash info &lt;num&gt;</code> — what flash OpenOCD knows about.</li>
  <li><code>flash write_image [erase] [unlock] filename [offset] [type]</code> — write only the loadable sections; <code>erase</code> erases the affected sectors first, <code>unlock</code> unlocks the banks before erase and program.</li>
  <li><code>flash verify_bank &lt;num&gt; filename [offset]</code> — compare flash against a binary and fail on mismatch.</li>
  <li><code>flash read_bank &lt;num&gt; filename [offset [length]]</code> — read a flash bank out to a binary file.</li>
  <li><code>dump_image filename address size</code> — dump any target memory range to a file.</li>
  <li><code>reset run</code>, <code>reset halt</code>, <code>reset init</code> — "init" halts the target and executes the reset-init script.</li>
</ul>

<p>Note what <code>flash read_bank</code> and <code>dump_image</code> mean from the other side: on an unprotected part, anyone with a probe and these two commands has your firmware image, ready for <a href="/posts/binwalk-firmware-extraction/">binwalk</a> or a disassembler.</p>

<h2>Connecting GDB to OpenOCD</h2>

<p>OpenOCD "complies with the remote gdbserver protocol" (<a href="https://openocd.org/doc/html/GDB-and-OpenOCD.html">GDB and OpenOCD chapter</a>). Use the GDB from your cross toolchain, not the host's. The guide's sample session for a Cortex-M3 program:</p>

<pre><code>$ arm-none-eabi-gdb example.elf
(gdb) target extended-remote localhost:3333
(gdb) monitor reset halt
(gdb) load
(gdb) continue</code></pre>

<p>Points the chapter makes that are easy to miss:</p>

<ul>
  <li><strong>Prefer <code>extended-remote</code>.</strong> It is "a super-set of the remote protocol and should be the preferred choice". <code>tar ext :3333</code> is the abbreviated form.</li>
  <li><strong><code>monitor</code> passes commands to OpenOCD.</strong> <code>monitor help</code> lists them; <code>monitor reset halt</code> above is OpenOCD's <code>reset halt</code>.</li>
  <li><strong><code>load</code> programs flash</strong> when OpenOCD has a valid flash configuration, because OpenOCD sends GDB the target memory map by default (<code>gdb memory_map disable</code> turns that off). <code>info mem</code> in GDB shows the map.</li>
  <li><strong>Tell GDB the breakpoint limits.</strong> OpenOCD prints a line such as <code>hardware has 6 breakpoints, 4 watchpoints</code> at start-up; pass those with <code>set remote hardware-breakpoint-limit 6</code> and <code>set remote hardware-watchpoint-limit 4</code>, ideally in a <code>.gdbinit</code>.</li>
  <li><strong>Pipe mode</strong> lets GDB start and stop OpenOCD itself: <code>target extended-remote | openocd -c "gdb port pipe; log_output openocd.log"</code>. The log redirect keeps debug output from flooding the pipe, and the Server Configuration chapter recommends raising GDB's <code>set remotetimeout</code>, because too short a timeout can fail initialisation with <code>Unknown remote qXfer reply: OK</code>.</li>
</ul>

<h2>Reading OpenOCD's start-up and its errors</h2>

<p>The Running chapter shows what success looks like:</p>

<pre><code>Info : JTAG tap: lm3s.cpu tap/device found: 0x3ba00477
       (mfg: 0x23b, part: 0xba00, ver: 0x3)</code></pre>

<p>"Seeing that 'tap/device found' message, and no warnings, means the JTAG communication is working." The IDCODE is the 32-bit value the TAP returned; OpenOCD splits it into manufacturer, part and version fields. When it doesn't work, the message tells you which layer failed. The strings below are taken from the guide or from OpenOCD's C source.</p>

<table>
  <thead>
    <tr><th>Message</th><th>Where it comes from</th><th>What it means</th></tr>
  </thead>
  <tbody>
    <tr><td><code>JTAG scan chain interrogation failed: all ones</code></td><td><a href="https://github.com/openocd-org/openocd/blob/master/src/jtag/core.c">src/jtag/core.c</a></td><td>Nothing came back but 1s. The source comment: "all-ones tends to mean no target". Followed by "Check JTAG interface, timings, target power, etc."</td></tr>
    <tr><td><code>... failed: all zeroes</code></td><td>same</td><td>Only 0s. Per the same comment, "all-zeroes can mean a target stuck in JTAG reset" — look at nTRST and the reset wiring.</td></tr>
    <tr><td><code>IR capture error; saw 0x.. not 0x..</code></td><td>src/jtag/core.c</td><td>The instruction register did not capture the expected value. The two LSBs must be <code>01</code> per the JTAG spec; the source notes some TAPs (it names i.MX parts) violate this and need <code>-ircapture</code>/<code>-irmask</code> adjusted. A wrong <code>-irlen</code> also produces this.</td></tr>
    <tr><td><code>Tap: ... Expected id: 0x12345678, Got: 0x3f0f0f0f</code></td><td><a href="https://openocd.org/doc/html/Config-File-Guidelines.html">Config File Guidelines</a></td><td>JTAG works, but the chip is not the one the config declares. Wrong target file, a different silicon revision, or a TAP order mistake.</td></tr>
    <tr><td><code>Error connecting DP: cannot read IDR</code></td><td><a href="https://github.com/openocd-org/openocd/blob/master/src/target/adi_v5_swd.c">src/target/adi_v5_swd.c</a></td><td>The SWD equivalent of "nothing answered": the debug port's identification register could not be read. Wiring, power, speed, or firmware that has disabled or repurposed the SWD pins.</td></tr>
    <tr><td><code>'srst_nogate' reset_config option is required</code></td><td>src/target/adi_v5_swd.c</td><td>You asked to connect under reset (<code>connect_assert_srst</code>) without declaring that JTAG/SWD still works while SRST is asserted.</td></tr>
    <tr><td><code>srst resets test logic, too</code></td><td><a href="https://openocd.org/doc/html/FAQ.html">FAQ</a></td><td>A warning, not a fault: your config says SRST also resets the TAP (<code>srst_pulls_trst</code>), so you can't halt the core right out of reset.</td></tr>
  </tbody>
</table>

<h3>Worked example: a board that stops answering after the first flash</h3>

<p>A common pattern: OpenOCD connects fine to a blank chip, you flash your firmware, and from then on every attempt ends in <code>Error connecting DP: cannot read IDR</code>. The debug hardware has not broken. The <a href="https://openocd.org/doc/html/OpenOCD-Project-Setup.html">Project Setup chapter</a> lists the usual causes: applications "that reconfigure pins used for JTAG access as they start will also block debugger access", and low-power states entered with WFI stop the clock the debug logic needs. Your firmware runs within microseconds of reset and closes the door before OpenOCD knocks.</p>

<p>The fix is to catch the chip before the firmware runs. The <a href="https://openocd.org/doc/html/Reset-Configuration.html">Reset Configuration chapter</a> documents <code>connect_assert_srst</code>: SRST is asserted before any target connection, it requires <code>srst_nogate</code>, only some targets support it (STM32 and STR9 are the guide's examples), and it is "useful if you are unable to connect to your target due to incorrect options byte config or illegal program execution". With the reset line wired to the debug header:</p>

<pre><code class="language-bash">openocd -f interface/stlink.cfg \\
  -c "transport select swd" \\
  -f target/st/stm32f4x.cfg \\
  -c "reset_config srst_only srst_nogate connect_assert_srst"</code></pre>

<p>The conclusion to take away: if you can connect only while holding reset, the problem is your firmware's pin or power configuration, and the long-term fix is in the firmware (the guide suggests "a short delay loop the first thing after reset"), not in OpenOCD.</p>

<h3>Worked example: an unknown scan chain</h3>

<p>When you have a JTAG header but no target file, the <a href="https://openocd.org/doc/html/TAP-Declaration.html">TAP Declaration chapter</a> describes autoprobing: start OpenOCD with only the interface configured and a slow clock, and it interrogates the chain and prints what it finds. The guide's example output for a three-TAP board:</p>

<pre><code>AUTO auto0.tap - use "jtag newtap auto0 tap -expected-id 0x2b900f0f ..."
AUTO auto1.tap - use "jtag newtap auto1 tap -expected-id 0x07926001 ..."
AUTO auto2.tap - use "jtag newtap auto2 tap -expected-id 0x0b73b02f ..."
AUTO auto0.tap - use "... -irlen 4"
AUTO auto1.tap - use "... -irlen 4"
AUTO auto2.tap - use "... -irlen 6"</code></pre>

<p>That gives you the IDCODE of every TAP and, where OpenOCD can determine it, the instruction register length — the guide warns JTAG "does not provide a reliable way" to discover IR length, so check a datasheet or BSDL file when it can't. TAPs must then be declared in hardware order; the <a href="https://openocd.org/doc/html/FAQ.html">FAQ</a> works through an STM32 whose TDI pin feeds the boundary-scan TAP, which feeds the Cortex-M3 TAP, which drives TDO. <code>scan_chain</code> displays the order OpenOCD believes in.</p>

<h2>The security angle: what OpenOCD can and can't do to a locked part</h2>

<p>OpenOCD is the same tool for a developer and for someone holding your product. Two things follow.</p>

<p><strong>Every unlocked debug port is a firmware dump.</strong> On a part shipped with debug access open, <code>flash read_bank</code> or <code>dump_image</code> reads the whole image out, and <code>mww</code> writes memory. If your threat model includes physical access, the debug port has to be closed on production units, and closing it means the chip's own protection mechanism, not an unpopulated header — pads and test points are easy to find, as the <a href="/posts/jtag-swd-connector-pinout-reference/">connector reference</a> shows.</p>

<p><strong>OpenOCD drives the vendor's lock; it doesn't bypass it.</strong> The <a href="https://openocd.org/doc/html/Flash-Commands.html">Flash Commands chapter</a> documents per-family protection commands, and their wording is instructive:</p>

<ul>
  <li><code>stm32f1x lock num</code> "locks the entire stm32 device against reading". <code>stm32f1x unlock num</code> "will cause a mass erase of the entire stm32 device if previously locked".</li>
  <li><code>stm32l4x option_read 0 0x20</code> reads <code>FLASH_OPTR</code>, which the guide says "contains the RDP option byte, Watchdog configuration, BOR level etc."; <code>stm32l4x lock</code> / <code>unlock</code> need <code>stm32l4x option_load</code> to apply immediately.</li>
  <li><code>stellaris recover</code> restores flash and its non-volatile registers to factory-erased defaults and is "the only way to remove flash protection or re-enable debugging if that capability has been disabled".</li>
  <li><code>nrf5 mass_erase</code> erases code memory and the user information configuration registers.</li>
</ul>

<p>In each documented case, getting debug access back costs the firmware. That is the property you want on a shipped product, and also the trap for your own lab units: lock a board you still need to debug and the only documented route back is an erase. Which lock level you set, what still leaks once the port is closed, and how to plan for field returns is covered in <a href="/posts/reading-jtag-output-locked-out/">what to do when JTAG has locked you out</a>. Debug lock is only half the job; it protects the image at rest, while <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot</a> stops a modified image from running. </p>

<h2>Practical checklist</h2>

<ol>
  <li><strong>Prove the adapter first.</strong> <code>lsusb</code> should show it (the Project Setup chapter's own sanity check). On Linux, install the udev rules file shipped in OpenOCD's <code>contrib</code> directory so you don't need root.</li>
  <li><strong>Reuse shipped files.</strong> Look in <code>board/</code>, then <code>target/</code>, before writing anything. If you do write one, follow the adapter, transport, target, reset order of <code>st_nucleo_f4.cfg</code>.</li>
  <li><strong>Start slow.</strong> Drop <code>adapter speed</code> to a few hundred kHz until <code>tap/device found</code> or the SWD equivalent appears, then raise it.</li>
  <li><strong>Read the first error, not the last.</strong> Scan-chain and DP errors tell you which layer failed; later errors are usually consequences.</li>
  <li><strong>Use the ELF.</strong> <code>program app.elf verify reset exit</code> avoids the missing-offset mistake and verifies what was written.</li>
  <li><strong>Keep the ports local.</strong> Leave <code>bindto</code> at its loopback default and set <code>telnet port disabled</code> and <code>tcl port disabled</code> on shared or CI machines that only need GDB.</li>
  <li><strong>Decide the production debug policy early.</strong> Which protection level ships, how field returns are analysed, and who can unlock — before the first production run, not after.</li>
</ol>

<h2>Where this fits</h2>

<p>OpenOCD is one end of the debug story; the other end is the decision to close the port. Under the EU Cyber Resilience Act, an open debug interface on a shipped product is exactly the kind of exposed interface a product risk assessment has to address — the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA guide for embedded engineers</a> covers what the regulation asks of hardware like this. For the protocol underneath OpenOCD's JTAG support, start with <a href="/posts/reading-jtag-output-locked-out/">what JTAG is and how lockout works</a>; for the serial console that usually sits next to the debug header, see <a href="/posts/uart-explained/">UART explained</a>.</p>
`;
