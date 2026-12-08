// v2.B — JTAG cluster: connector / pinout reference.
// Primary keyword: "jtag connector". Secondaries: "jtag pinout", "jtag cable".
// Every pin table below is transcribed from a primary source linked next to it
// (Arm, TI, SEGGER, Tag-Connect, Espressif), as fetched 2026-12-07.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "jtag-swd-connector-pinout-reference",
  title: "JTAG Connector and Pinout Reference: Arm, Cortex, TI, SWD",
  excerpt:
    "Pin-by-pin tables for the Arm 20-pin, Cortex 10/20-pin and TI 14/20-pin JTAG connectors, taken from Arm and TI docs, plus how to find an unlabeled debug header.",
  date: "December 7, 2026",
  dateISO: "2026-12-07",
  pillar: "Engineering",
};

export const body = `
<p>There is no single JTAG connector. IEEE 1149.1 defines the signals, not the header, so every silicon and tool vendor picked its own. In practice four layouts cover most boards you will meet: the <strong>Arm 20-pin</strong> (0.1-inch IDC), the <strong>Arm Cortex Debug 10-pin</strong> and <strong>Cortex Debug+ETM 20-pin</strong> (both 0.05-inch), and <strong>TI's 14-pin and compact 20-pin</strong>. SWD uses the same Arm headers: SWDIO sits on the TMS pin, SWCLK on TCK, and SWO on TDO.</p>

<p>The tables below are copied from the vendors' own documents, with the source linked beside each one. If you need to know what JTAG is, or what to do when the port refuses to talk, that lives in <a href="/posts/reading-jtag-output-locked-out/">the post on reading JTAG when you've locked yourself out</a>. This page covers the physical side: which pin is which, how to find the header on a board nobody labeled, and what goes wrong in the cable between probe and target.</p>

<h2>Which JTAG connector is on your board?</h2>

<p>Count the pins and measure the pitch before anything else. Those two facts narrow it to one or two candidates:</p>

<table>
  <thead>
    <tr><th>Header</th><th>Pins</th><th>Pitch (pin × row)</th><th>Key</th><th>Carries</th></tr>
  </thead>
  <tbody>
    <tr><td>Arm 20-pin (legacy IDC)</td><td>2 × 10</td><td>0.10" × 0.10" (2.54 mm)</td><td>not listed as a pin</td><td>JTAG, SWD, SWO</td></tr>
    <tr><td>Arm Cortex Debug 10-pin</td><td>2 × 5</td><td>0.05" × 0.05" (1.27 mm)</td><td>pin 7</td><td>JTAG, SWD, SWO</td></tr>
    <tr><td>Arm Cortex Debug+ETM 20-pin</td><td>2 × 10</td><td>0.05" × 0.05" (1.27 mm)</td><td>pin 7</td><td>JTAG, SWD, SWO, 4-bit trace</td></tr>
    <tr><td>TI 14-pin</td><td>2 × 7</td><td>0.10" × 0.10" (2.54 mm)</td><td>pin 6</td><td>JTAG, EMU0/1</td></tr>
    <tr><td>TI compact 20-pin (cTI)</td><td>2 × 10</td><td>0.05" × 0.10" (1.27 × 2.54 mm)</td><td>pin 6</td><td>JTAG, SWD, SWO, EMU0–4</td></tr>
  </tbody>
</table>

<p>Pitch, pin count and key positions are from TI's <a href="https://software-dl.ti.com/ccs/esd/documents/xdsdebugprobes/emu_jtag_connectors.html">JTAG Connectors and Pinout</a> page. Arm's <a href="https://documentation-service.arm.com/static/5fce6c49e167456a35b36af1">Cortex-M Debug Connectors</a> note gives the same layouts. The two 0.05-inch 20-pin headers are not the same thing: the Arm one has 0.05-inch row spacing and the TI cTI has 0.10-inch, so a cable for one does not physically fit the other.</p>

<h2>Arm 20-pin JTAG pinout (0.1-inch IDC)</h2>

<p>This is the old 2 × 10 box header. SEGGER puts it on every J-Link model except the EDU mini. Odd pins sit in one row and even pins in the other, so each row of this table is one row of pins across the header.</p>

<table>
  <thead>
    <tr><th>Pin</th><th>Signal</th><th>Pin</th><th>Signal</th></tr>
  </thead>
  <tbody>
    <tr><td>1</td><td>VTRef</td><td>2</td><td>VSupply</td></tr>
    <tr><td>3</td><td>nTRST</td><td>4</td><td>GND</td></tr>
    <tr><td>5</td><td>TDI</td><td>6</td><td>GND</td></tr>
    <tr><td>7</td><td>SWDIO / TMS</td><td>8</td><td>GND</td></tr>
    <tr><td>9</td><td>SWDCLK / TCK</td><td>10</td><td>GND</td></tr>
    <tr><td>11</td><td>RTCK</td><td>12</td><td>GND</td></tr>
    <tr><td>13</td><td>SWO / TDO</td><td>14</td><td>GND</td></tr>
    <tr><td>15</td><td>nRESET</td><td>16</td><td>GND</td></tr>
    <tr><td>17</td><td>NC / DBGRQ</td><td>18</td><td>GND</td></tr>
    <tr><td>19</td><td>NC / DBGACK</td><td>20</td><td>GND</td></tr>
  </tbody>
</table>

<p>Source: <a href="https://software-dl.ti.com/ccs/esd/documents/xdsdebugprobes/emu_jtag_connectors.html">TI, JTAG Connectors and Pinout</a> ("ARM 20-Pin" column), cross-checked against the legacy-connector diagram in <a href="https://documentation-service.arm.com/static/5fce6c49e167456a35b36af1">Arm's Cortex-M Debug Connectors</a> note, which labels pin 1 VCC and pin 2 "VCC (optional)".</p>

<p>Three pins cause most of the trouble on this header:</p>

<ul>
  <li><strong>Pin 1, VTRef.</strong> This is an input to the probe, not a supply. SEGGER's <a href="https://kb.segger.com/20-pin_J-Link_Connector">20-pin J-Link connector</a> page says the probe uses it to check that the target has power, to set the threshold for its input comparators, and to set its output logic levels. It should come from the target's Vdd with no series resistor. If the probe reports 0 V target voltage, check this pin before anything else.</li>
  <li><strong>Pin 3, nTRST, and pin 15, nRESET.</strong> These are two different resets. nTRST resets only the JTAG test logic. nRESET resets the system. SEGGER advises keeping TRST separate from the CPU reset. nRESET is the one the debugger needs for connect-under-reset.</li>
  <li><strong>Pin 11, RTCK.</strong> This is the return clock for adaptive clocking on cores that sync JTAG to an internal clock. SEGGER's guidance is to connect it to RTCK if the target has one and to GND otherwise. TI's connector FAQ notes that ARM9 and ARM11 devices require adaptive clocking.</li>
</ul>

<h2>Arm Cortex Debug 10-pin pinout (0.05-inch)</h2>

<p>Arm's note recommends this header for new Cortex-M designs. It is based on the Samtec FTSH-105 micro header, and it carries JTAG or SWD with SWO.</p>

<table>
  <thead>
    <tr><th>Pin</th><th>Signal</th><th>Pin</th><th>Signal</th></tr>
  </thead>
  <tbody>
    <tr><td>1</td><td>VTRef</td><td>2</td><td>SWDIO / TMS</td></tr>
    <tr><td>3</td><td>GND</td><td>4</td><td>SWDCLK / TCK</td></tr>
    <tr><td>5</td><td>GND</td><td>6</td><td>SWO / TDO</td></tr>
    <tr><td>7</td><td>KEY</td><td>8</td><td>NC / TDI</td></tr>
    <tr><td>9</td><td>GNDDetect</td><td>10</td><td>nRESET</td></tr>
  </tbody>
</table>

<p>Source: <a href="https://documentation-service.arm.com/static/5fce6c49e167456a35b36af1">Arm, Cortex-M Debug Connectors</a> (pin 1 labeled VCC there) and <a href="https://software-dl.ti.com/ccs/esd/documents/xdsdebugprobes/emu_jtag_connectors.html">TI, JTAG Connectors and Pinout</a> ("ARM 10-Pin" column). Arm's note describes itself as general information, not a specification. It points to appendix C of the CoreSight Components Technical Reference Manual for the formal definition, including what GNDDetect does.</p>

<p>The 10-pin header has no nTRST and no RTCK. TDI shares pin 8 with "NC" because it is only used in JTAG mode. In SWD mode it is unused, so an SWD-only target leaves it open. Pin 7 is the key position, and Arm's drawing shows no pin there. A keyed cable uses that gap to stop it going on backwards, and a generic header with all ten pins fitted loses that protection.</p>

<h2>Arm Cortex Debug+ETM 20-pin pinout (0.05-inch)</h2>

<p>This is the same idea with a 4-bit trace port added. Its first ten pins carry the same signals as the 10-pin header, pin for pin, with trace clock and data on the second half.</p>

<table>
  <thead>
    <tr><th>Pin</th><th>Signal</th><th>Pin</th><th>Signal</th></tr>
  </thead>
  <tbody>
    <tr><td>1</td><td>VTRef</td><td>2</td><td>SWDIO / TMS</td></tr>
    <tr><td>3</td><td>GND</td><td>4</td><td>SWDCLK / TCK</td></tr>
    <tr><td>5</td><td>GND</td><td>6</td><td>SWO / TDO / EXTa / TRACECTL</td></tr>
    <tr><td>7</td><td>KEY</td><td>8</td><td>NC / EXTb / TDI</td></tr>
    <tr><td>9</td><td>GNDDetect</td><td>10</td><td>nRESET</td></tr>
    <tr><td>11</td><td>GND / TgtPwr+Cap</td><td>12</td><td>TRACECLK</td></tr>
    <tr><td>13</td><td>GND / TgtPwr+Cap</td><td>14</td><td>TRACEDATA[0]</td></tr>
    <tr><td>15</td><td>GND</td><td>16</td><td>TRACEDATA[1]</td></tr>
    <tr><td>17</td><td>GND</td><td>18</td><td>TRACEDATA[2]</td></tr>
    <tr><td>19</td><td>GND</td><td>20</td><td>TRACEDATA[3]</td></tr>
  </tbody>
</table>

<p>Source: <a href="https://documentation-service.arm.com/static/5fce6c49e167456a35b36af1">Arm, Cortex-M Debug Connectors</a> and <a href="https://software-dl.ti.com/ccs/esd/documents/xdsdebugprobes/emu_jtag_connectors.html">TI, JTAG Connectors and Pinout</a> ("ARM 20-Pin Cortex Debug + ETM" column).</p>

<h2>TI 14-pin JTAG pinout (0.1-inch)</h2>

<p>TI lists this as the alternate header for C2000, C5000 and C6000 DSPs. It looks like a short Arm IDC header, but the assignments are completely different: pin 1 is TMS here and VTRef on Arm. Plugging an Arm cable straight onto it puts the probe's reference input on a data line.</p>

<table>
  <thead>
    <tr><th>Pin</th><th>Signal</th><th>Pin</th><th>Signal</th></tr>
  </thead>
  <tbody>
    <tr><td>1</td><td>TMS</td><td>2</td><td>nTRST</td></tr>
    <tr><td>3</td><td>TDI</td><td>4</td><td>TDIS</td></tr>
    <tr><td>5</td><td>VTRef</td><td>6</td><td>KEY</td></tr>
    <tr><td>7</td><td>TDO</td><td>8</td><td>GND</td></tr>
    <tr><td>9</td><td>RTCK</td><td>10</td><td>GND</td></tr>
    <tr><td>11</td><td>TCK</td><td>12</td><td>GND</td></tr>
    <tr><td>13</td><td>EMU0</td><td>14</td><td>EMU1</td></tr>
  </tbody>
</table>

<p>Source: <a href="https://software-dl.ti.com/ccs/esd/documents/xdsdebugprobes/emu_jtag_connectors.html">TI, JTAG Connectors and Pinout</a> ("TI 14-Pin" column). For the electrical requirements behind these pins, TI points to <a href="https://www.ti.com/lit/ug/spru641/spru641.pdf">SPRU641, Designing for JTAG Emulation</a>. EMU0 and EMU1 are TI-specific. TI uses them for cross-core triggering and, on selected devices, for wait-in-reset and for carrying instrumentation and trace data. For C2000, C5000 and C6000 parts, TI warns that an Arm header loses features because it has no EMU0/1 pins.</p>

<h2>TI compact 20-pin (cTI) pinout</h2>

<p>This is TI's compact 20-pin header: 0.05-inch pin pitch on 0.10-inch rows, with pin 6 keyed. Compared with the 14-pin header it adds nRESET and the EMU2–EMU4 pins, which TI reserves for high-speed instrumentation and trace data.</p>

<table>
  <thead>
    <tr><th>Pin</th><th>Signal</th><th>Pin</th><th>Signal</th></tr>
  </thead>
  <tbody>
    <tr><td>1</td><td>SWDIO / TMS</td><td>2</td><td>nTRST</td></tr>
    <tr><td>3</td><td>TDI</td><td>4</td><td>TDIS</td></tr>
    <tr><td>5</td><td>VTRef</td><td>6</td><td>KEY</td></tr>
    <tr><td>7</td><td>SWO / TDO</td><td>8</td><td>GND</td></tr>
    <tr><td>9</td><td>RTCK</td><td>10</td><td>GND</td></tr>
    <tr><td>11</td><td>SWCLK / TCK</td><td>12</td><td>GND</td></tr>
    <tr><td>13</td><td>EMU0</td><td>14</td><td>EMU1</td></tr>
    <tr><td>15</td><td>nRESET</td><td>16</td><td>GND</td></tr>
    <tr><td>17</td><td>EMU2</td><td>18</td><td>EMU3</td></tr>
    <tr><td>19</td><td>EMU4</td><td>20</td><td>GND</td></tr>
  </tbody>
</table>

<p>Source: <a href="https://software-dl.ti.com/ccs/esd/documents/xdsdebugprobes/emu_jtag_connectors.html">TI, JTAG Connectors and Pinout</a> ("Compact TI 20-Pin (cTI)" column). Pins 1–14 follow the TI 14-pin assignment. TI lists the 60-pin TI and MIPI trace connectors in its <a href="https://www.ti.com/lit/ug/spru655i/spru655i.pdf">Emulation and Trace Headers TRM</a>; they are not reproduced here.</p>

<h2>Tag-Connect: when there is no header at all</h2>

<p>Many production boards have no debug header, only a pattern of bare pads and a few holes. Often that is a Tag-Connect footprint. A spring-pin cable presses onto the pads and the alignment holes hold it in place. Nothing is soldered on, so the debug port costs nothing in the BOM and is easy to miss on a teardown.</p>

<p>The 6-pad TC2030 footprint carries SWD and SWO. Tag-Connect's TC2030-CTX cable maps it to a standard 10-pin Cortex Debug socket:</p>

<table>
  <thead>
    <tr><th>TC2030 pad</th><th>Signal</th></tr>
  </thead>
  <tbody>
    <tr><td>1</td><td>VCC</td></tr>
    <tr><td>2</td><td>SWDIO / TMS</td></tr>
    <tr><td>3</td><td>nRESET</td></tr>
    <tr><td>4</td><td>SWCLK / TCK</td></tr>
    <tr><td>5</td><td>GND (also connected to GNDDetect)</td></tr>
    <tr><td>6</td><td>SWO / TDO</td></tr>
  </tbody>
</table>

<p>Source: <a href="https://www.tag-connect.com/wp-content/uploads/bsk-pdf-manager/TC2030-CTX_1.pdf">Tag-Connect TC2030-CTX datasheet</a>. Its table of the 10-pin Cortex side labels pin 7 "NC / RTCK", where Arm and TI label pin 7 KEY. That is one more reason not to trust any single drawing for an unusual pin.</p>

<p>The 10-pad TC2050 footprint is two rows of five pads at 0.05-inch pitch, with three non-plated alignment holes. The <a href="https://www.tag-connect.com/wp-content/uploads/bsk-pdf-manager/TC2050-IDC-NL_Datasheet_8.pdf">TC2050-IDC-NL datasheet</a> shows the cable ending in a 2 × 5 0.1-inch IDC socket. Which signals sit on which pad therefore depends on the probe or adapter at the far end, not on the footprint. The same datasheet tells board designers to keep solder paste off the contact pads. A footprint with solder bumps on it was probably pasted by mistake.</p>

<h2>Finding an unlabeled debug header on a device under test</h2>

<p>On your own boards the schematic answers this. On a device you are assessing, such as a supplier's module, a competitor's product or a field return with no documentation, you work it out from the copper. Do this only on hardware you own or are authorized to test.</p>

<h3>1. Look for the shapes in the table above</h3>

<p>Look for a 2 × 5 or 2 × 10 grid at 0.05 inch, a 2 × 7 or 2 × 10 at 0.1 inch, or six or ten pads in a tight cluster with alignment holes. Depopulated headers are common: the footprint is there and the connector was left off at assembly. Silkscreen sometimes still says "JTAG", "SWD", "DBG" or just "J1" with a pin-1 marker.</p>

<h3>2. Continuity to ground, board unpowered</h3>

<p>Each layout has its own ground pattern, which you can read straight off the tables:</p>

<ul>
  <li><strong>Arm 20-pin:</strong> every even pin from 4 to 20 is GND, and pin 2 is not.</li>
  <li><strong>Cortex 10-pin:</strong> pins 3, 5 and 9 (GNDDetect) go to ground. The key position at 7 is often an empty hole or pad.</li>
  <li><strong>TI 14-pin:</strong> pins 8, 10 and 12 are GND, and position 6 is the key.</li>
</ul>

<p>Use the meter's continuity or diode mode against a known ground, such as a mounting hole or USB shield. A matching pattern identifies the header and its orientation together.</p>

<h3>3. Voltages, board powered</h3>

<p>On a working target, the VTRef pin sits at the I/O rail. The reset line normally idles high. Debug inputs often have pull-ups on the board; SEGGER, for example, recommends a pull-up on TMS. A pin at the rail that is not VTRef is a good candidate for TMS, TDI or nRESET. A pin that floats or sits low is a candidate for TDO or TCK. Treat these as hints, not proof.</p>

<h3>4. Trace back from the SoC</h3>

<p>If the pads don't match a standard layout, start at the chip. Get the datasheet, find the debug pins, and follow the traces or vias out. ESP32 is a good example of why this works: its JTAG signals are fixed GPIOs, so on an ESP32 board you look for GPIO12–15 running to pads.</p>

<table>
  <thead>
    <tr><th>ESP32 pin</th><th>JTAG signal</th></tr>
  </thead>
  <tbody>
    <tr><td>MTDO / GPIO15</td><td>TDO</td></tr>
    <tr><td>MTDI / GPIO12</td><td>TDI</td></tr>
    <tr><td>MTCK / GPIO13</td><td>TCK</td></tr>
    <tr><td>MTMS / GPIO14</td><td>TMS</td></tr>
  </tbody>
</table>

<p>Source: <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-guides/jtag-debugging/configure-other-jtag.html">Espressif, ESP-IDF: Configure Other JTAG Interfaces</a> (original ESP32; other ESP32 variants use different pins, so check the page for your chip).</p>

<h3>5. Let a pin-finder brute-force the rest</h3>

<p>When you have a row of candidate pads and no datasheet, tools such as the open-hardware JTAGulator, or OpenOCD-based scanning scripts, try each permutation of pins and watch for a valid IDCODE or SWD response. Set the tool's output voltage to match the VTRef you measured in step 3 before you connect anything.</p>

<blockquote class="fill-me"><strong>‹FILL›</strong> — One real header hunt from your own bench: the device (or class of device), what the pads looked like, which of the steps above identified it, and what the probe saw on first connect. Two short paragraphs. Real details only, no invented part numbers or readings.</blockquote>

<p>Finding the port is half the job. If it answers but refuses access, you have hit readout protection or debug authentication, and <a href="/posts/reading-jtag-output-locked-out/">the locked-out triage post</a> covers what to do next. If you are on the design side, an exposed and unlocked debug port on a production unit is the finding to fix first. The <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot post</a> covers where debug lockdown fits in the chain of trust.</p>

<h2>JTAG cable and adapter pitfalls</h2>

<p>Most "JTAG doesn't work" problems turn out to be in the cable, not the chip.</p>

<ul>
  <li><strong>Pitch converters.</strong> Probes with a 0.1-inch 20-pin output need an adapter to reach a 0.05-inch Cortex header. Arm's connector note says such adapters exist, and that J-Link and J-Trace ship with several. Check that the adapter maps pin 1 to pin 1 and does not just mirror the layout.</li>
  <li><strong>Pin 2 on the Arm 20-pin.</strong> SEGGER notes that J-Link leaves pin 2 unconnected. Some targets put VCC on pin 2 instead of pin 1. Those targets won't work with a J-Link unless pins 1 and 2 are bridged on the target side.</li>
  <li><strong>Pin 19 can be a power output.</strong> Arm and TI list pin 19 of the 20-pin header as NC / DBGACK. On J-Link it is a switchable 5 V target supply, rated by SEGGER at up to 300 mA. Know whether it is enabled before plugging into a board you didn't design.</li>
  <li><strong>"GND" pins on the probe side are not always ground.</strong> On some J-Link models pins 14, 16, 18 and 20 are reserved, and SEGGER says not to assume they are grounded inside the probe. The target should still ground them.</li>
  <li><strong>Arm cable on a TI header.</strong> The layouts disagree from pin 1 onward, so they need an adapter. TI publishes a <a href="https://software-dl.ti.com/ccs/esd/documents/xdsdebugprobes/emu_jtag_adapters.html">JTAG Adapters</a> page for exactly this.</li>
  <li><strong>Unstable at speed.</strong> If the chain scan works but memory reads fail at random, lower TCK before you suspect the silicon. On cores with RTCK, use adaptive clocking.</li>
</ul>

<blockquote class="fill-me"><strong>‹FILL›</strong> — Your actual cable kit: which adapters and flying-lead sets you keep with the probe, and the one cable mistake that has cost you the most time. One or two sentences each, no prices.</blockquote>

<h2>Common questions</h2>

<h3>Is there a standard JTAG connector?</h3>

<p>No. IEEE 1149.1 defines the signals and the TAP, not the header. As <a href="https://www.allaboutcircuits.com/technical-articles/jtag-connectors-and-interfaces/">All About Circuits</a> puts it, the "JTAG connector" is usually just a standard male header. The Arm and TI layouts above are de facto standards because the probes follow them.</p>

<h3>What is the minimum set of pins I need?</h3>

<p>For JTAG you need TCK, TMS, TDI, TDO, GND and VTRef. SEGGER notes the probe still works without nTRST, with some limits. For SWD you need SWDIO, SWCLK, GND and VTRef. nRESET is optional for both but worth wiring, because connect-under-reset depends on it. SWO is optional and only used for trace output.</p>

<h3>Are SWD and JTAG connectors different?</h3>

<p>Not on Arm boards. The 10-pin and 20-pin Cortex headers and the Arm 20-pin header all carry both, with SWDIO on the TMS pin and SWCLK on TCK. The probe picks the protocol. The Tag-Connect TC2030 is an SWD-only layout because it has no pad for TDI.</p>

<h3>How do I find pin 1?</h3>

<p>Look for a silkscreen dot or triangle, a square copper pad, or the key position, then count from the key using the tables above. On ribbon cables the striped or red wire usually marks pin 1. Confirm with the ground-continuity pattern before applying power.</p>

<h3>My probe reports target voltage 0 V but the board is powered. Why?</h3>

<p>VTRef isn't reaching the probe. Either the cable is on the wrong pins, or the target puts its supply on a different pin, such as pin 2 instead of pin 1 on an Arm 20-pin header. The probe uses VTRef to set its I/O levels, so it won't drive the port until it sees a voltage there.</p>
`;
