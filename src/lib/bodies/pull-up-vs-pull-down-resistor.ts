// v3.C — fundamentals: pull-up vs pull-down resistors.
// Primary keyword: "pull up pull down resistor". Secondaries: "pull down resistor",
// "pull-up vs pull-down resistor", "pull-up resistor arduino".
// Sources fetched 2027-01-01: ST STM32F411xC/xE datasheet DS10314 Rev 8 (Table 53 I/O
// static characteristics); Microchip ATmega48A/PA/88A/PA/168A/PA/328/P datasheet
// DS40002061A (Table 30-1 common DC characteristics, I/O ports chapter); Raspberry Pi
// RP2040 Datasheet (GPIO electrical characteristics); Espressif ESP32 Series Datasheet
// v5.3 (§3 Boot Configurations, Tables 3-1 to 3-3); ST AN2606 Rev 71 (Table 2 bootloader
// activation patterns, §38 STM32F411xx, §4.1); ST AN2586 Rev 8 (§4 Boot configuration);
// Arduino docs-content "Digital Pins" and "InputPullupSerial"; Arduino reference pinMode().
// All currents, voltages and times below are derived from those datasheet values with
// I = V/R and the RC charging equation; the cable capacitance in the failure example is
// an assumed illustrative value, labelled as such.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "pull-up-vs-pull-down-resistor",
  title: "Pull-Up vs Pull-Down Resistors: Sizing and Boot Pins",
  excerpt:
    "Pull-up vs pull-down resistors from the datasheets: internal values on STM32, ATmega328P and RP2040, sizing for leakage, current, rise time and boot pins.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "What value pull-up resistor should I use?",
      a: "For a push-button or switch on a short wire, 10 kΩ is the value Arduino's documentation recommends and it is a sound default. Go lower (4.7 kΩ or so) when the wire is long or noisy and you need faster edges; go higher when current matters, as long as leakage current times the resistance stays well below the gap between the supply and the input-high threshold. I2C pull-ups are sized differently, from bus capacitance and rise-time limits.",
    },
    {
      q: "Is the internal pull-up good enough?",
      a: "For a button on the same board, usually yes. Internal pull-ups are weak: 30 to 50 kΩ on the STM32F411, 20 to 50 kΩ on the ATmega328P and 50 to 80 kΩ on the RP2040. That makes the input slow to rise and easy to disturb on a long cable, so fit an external resistor there, and never rely on an internal pull to set a boot pin on a board where other circuitry is also connected to it.",
    },
    {
      q: "Why does my button read LOW when it is pressed?",
      a: "Because it is wired with a pull-up. With INPUT_PULLUP the pin is held HIGH by the internal resistor while the switch is open, and pressing the switch connects the pin to ground, so it reads LOW. Arduino's documentation describes this as inverting the behaviour of INPUT mode. Test for LOW in code, or name the signal active-low.",
    },
    {
      q: "Pull-up or pull-down: which should I choose?",
      a: "Choose the state the input should read when nothing is driving it. A pull-up to the supply with a switch to ground is the common arrangement because some MCUs, such as the ATmega328P, only specify internal pull-ups. Use a pull-down when the idle state must be low, such as a MOSFET gate that must stay off or a boot pin that must read 0.",
    },
    {
      q: "Does a pull-up resistor waste power?",
      a: "Only while the pin is held at the opposite rail. With the switch open, the only current is the input leakage, around 1 µA at most on the parts above. With the switch pressed, current is V/R: 3.3 V across 40 kΩ is about 83 µA, and 5 V across 10 kΩ is 500 µA. For a button pressed occasionally that is negligible; for an input held low for hours on a battery product it is not.",
    },
    {
      q: "Why does my ESP32 fail to boot when something is connected to GPIO0 or GPIO12?",
      a: "Those are strapping pins. The ESP32 latches GPIO0, GPIO2, MTDI (GPIO12), MTDO (GPIO15) and GPIO5 at reset. GPIO0 and GPIO2 both low selects download boot instead of booting from flash, and MTDI high switches the flash supply pin to the internal 1.8 V LDO. A circuit that pulls either pin the wrong way at reset changes how the chip starts.",
    },
  ],
};

export const body = `
<p><strong>A pull-up resistor connects an input to the supply so it reads HIGH when nothing else drives it; a pull-down resistor connects it to ground so it reads LOW.</strong> Without one, a CMOS input connected to an open switch is floating and reads random values. The resistor is large enough that a switch or an output can override it with little current, typically 10 kΩ externally or 20 to 80 kΩ for the internal pull-ups built into microcontrollers, and small enough to hold the pin firmly at its idle level against leakage and noise.</p>

<p>The rest of this page covers why floating inputs misbehave, the pull-up and pull-down arrangements, the internal resistor values from three datasheets, how to size an external resistor from leakage, current and rise time, where open-drain and MOSFET gates fit in, and the case where getting a pull resistor wrong changes what the chip boots: strapping and boot-mode pins.</p>

<h2>Why a floating input misbehaves</h2>

<p>A CMOS input draws almost no current. Arduino's <a href="https://docs.arduino.cc/learn/microcontrollers/digital-pins/">Digital Pins</a> documentation describes an ATmega input as "equivalent to a series resistor of 100 MΩ in front of the pin". That is what makes an input easy to drive, and it is also the problem: with nothing connected, or with a wire connected to a switch that is open, there is nothing to set the voltage. The same page warns that such pins "will report seemingly random changes in pin state, picking up electrical noise from the environment, or capacitively coupling the state of a nearby pin."</p>

<p>A floating pin can also sit at a voltage between the input-low and input-high thresholds, where neither logic level is guaranteed. If the pin drives an interrupt, random edges become spurious interrupts; the <a href="/posts/interrupt-service-routine/">interrupt service routine page</a> covers what that does to a system that assumed edges were rare.</p>

<h2>Pull-up vs pull-down resistor</h2>

<table>
  <thead>
    <tr><th></th><th>Pull-up</th><th>Pull-down</th></tr>
  </thead>
  <tbody>
    <tr><td>Resistor goes to</td><td>Supply (VDD)</td><td>Ground</td></tr>
    <tr><td>Switch goes to</td><td>Ground</td><td>Supply</td></tr>
    <tr><td>Idle (switch open) reads</td><td>HIGH</td><td>LOW</td></tr>
    <tr><td>Active (switch closed) reads</td><td>LOW (active-low)</td><td>HIGH (active-high)</td></tr>
    <tr><td>Typical use</td><td>Buttons to ground, open-drain buses, active-low resets and chip selects</td><td>Inputs that must idle low: MOSFET gates, enable pins, boot pins that must read 0</td></tr>
  </tbody>
</table>

<p>Electrically the two are mirror images. The choice is about which state the input must be in when nothing is driving it: at power-up before firmware runs, when a cable is unplugged, or when the driving chip is itself in reset.</p>

<h2>Internal pull-up values from the datasheets</h2>

<p>Most microcontroller GPIOs have switchable internal resistors. They are weak and have wide tolerances, and the datasheet figure is the one to design with:</p>

<table>
  <thead>
    <tr><th>Part</th><th>Internal pull-up</th><th>Internal pull-down</th><th>Input leakage</th><th>Source</th></tr>
  </thead>
  <tbody>
    <tr><td>STM32F411</td><td>30 / 40 / 50 kΩ (min / typ / max)</td><td>30 / 40 / 50 kΩ</td><td>±1 µA max</td><td><a href="https://www.st.com/resource/en/datasheet/stm32f411ce.pdf">DS10314</a> Table 53</td></tr>
    <tr><td>ATmega328P</td><td>20 to 50 kΩ</td><td>Not specified</td><td>1 µA</td><td><a href="https://ww1.microchip.com/downloads/en/DeviceDoc/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061A.pdf">DS40002061A</a> Table 30-1</td></tr>
    <tr><td>RP2040</td><td>50 to 80 kΩ</td><td>50 to 80 kΩ</td><td>1 µA</td><td><a href="https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf">RP2040 Datasheet</a>, GPIO electrical characteristics</td></tr>
  </tbody>
</table>

<p>Some details from the same tables that matter in practice:</p>

<ul>
  <li>On the STM32F411 the pull-ups are "a true resistance in series with a switchable PMOS", with the PMOS contributing roughly 10% of the total, and PA10 (OTG_FS_ID) has a much stronger 7 to 14 kΩ pull. The datasheet also notes that to tolerate a voltage above VDD + 0.3 V on a 5 V-tolerant pin, "the internal pull-up/pull-down resistors must be disabled."</li>
  <li>On the ATmega328P, the I/O ports chapter says writing PORTxn to 1 while the pin is an input activates the pull-up, and the PUD bit in MCUCR "disables the pull-up function for all pins in all ports when set". The datasheet table lists a pull-up resistor (RPU) and no I/O pull-down.</li>
  <li>The RP2040 datasheet gives VIH at IOVDD = 3.3 V as 2 V minimum and VIL as 0.8 V maximum, which are the thresholds the sizing below is checked against.</li>
</ul>

<h2>How to size a pull-up or pull-down resistor</h2>

<p>Three constraints bound the value. The low end is set by current, the high end by leakage and speed.</p>

<h3>1. Leakage times R must not move the pin past a threshold</h3>

<p>With the switch open, the input's leakage current flows through the pull-up and drops a voltage across it. The pin must still sit above VIH. On the STM32F411 at VDD = 3.3 V, VIH is 0.7 × VDD = 2.31 V and leakage is at most 1 µA, so the drop allowed is 3.3 − 2.31 = 0.99 V, and leakage alone would permit up to 0.99 V / 1 µA = 990 kΩ (derived). The internal resistor at its 50 kΩ maximum drops 1 µA × 50 kΩ = 50 mV, which is nothing. Leakage is rarely the binding constraint for a single input; it becomes one when several inputs, a cable's insulation leakage, or a dirty board share the node.</p>

<h3>2. Current while the switch is closed: I = V / R</h3>

<p>When the switch pulls the pin to the opposite rail, the full supply appears across the resistor. Derived from the datasheet ranges:</p>

<table>
  <thead>
    <tr><th>Case</th><th>Resistance</th><th>Supply</th><th>Current while pressed</th></tr>
  </thead>
  <tbody>
    <tr><td>STM32F411 internal</td><td>30 to 50 kΩ (40 typ)</td><td>3.3 V</td><td>66 to 110 µA (82.5 µA typ)</td></tr>
    <tr><td>RP2040 internal</td><td>50 to 80 kΩ</td><td>3.3 V</td><td>41 to 66 µA</td></tr>
    <tr><td>ATmega328P internal</td><td>20 to 50 kΩ</td><td>5 V</td><td>100 to 250 µA</td></tr>
    <tr><td>External 10 kΩ</td><td>10 kΩ</td><td>5 V</td><td>500 µA</td></tr>
    <tr><td>External 10 kΩ</td><td>10 kΩ</td><td>3.3 V</td><td>330 µA</td></tr>
  </tbody>
</table>

<p>For a button pressed for a fraction of a second these numbers do not matter. For a switch or sensor output that holds the line low for long periods on a coin-cell product, the pull-up current is a standing load, and a larger resistor or an input that is only powered while it is being sampled is worth the trouble.</p>

<h3>3. Rise time: the resistor charges the pin capacitance</h3>

<p>When the switch opens, the pull-up charges everything on the node: the pin's own capacitance, the PCB trace, and any cable. The voltage rises as V(t) = VDD × (1 − e<sup>−t/RC</sup>), so the time to cross a threshold VIH is t = RC × ln(VDD / (VDD − VIH)). For the STM32F411's VIH of 0.7 × VDD, that is t = RC × ln(1 / 0.3) ≈ 1.20 × RC (derived).</p>

<p>The STM32F411 datasheet gives the I/O pin capacitance C<sub>IO</sub> as 5 pF typical. With the 40 kΩ typical internal pull-up and nothing else on the pin, RC = 200 ns and the pin crosses VIH about 241 ns after the switch opens (derived). That is fast enough for a button. The numbers change once a cable is attached, which is the first failure case below.</p>

<p>Arduino's documentation puts the common answer in one line: "A 10 kΩ resistor is a good value for a pull-up or pull-down resistor." It sits comfortably inside all three constraints for a button on a short wire.</p>

<h2>Worked example 1: a button on an STM32 with the internal pull-up</h2>

<p>A push-button connects PA0 to ground; the pin is configured as an input with its internal pull-up, VDD = 3.3 V. From the datasheet figures and the formulas above:</p>

<ul>
  <li>Idle: the pin sits within 50 mV of 3.3 V even at the 50 kΩ worst case and 1 µA leakage, against a VIH of 2.31 V. It reads 1.</li>
  <li>Pressed: the pin is at ground and 66 to 110 µA flows through the pull-up. It reads 0.</li>
  <li>Released: the pin crosses 2.31 V about 241 ns later with 5 pF of pin capacitance and the typical 40 kΩ.</li>
</ul>

<p>Conclusion: the internal pull-up is adequate and no external part is needed. What the pull-up does not do is debounce the switch; contact bounce is a separate problem, handled in firmware or with an RC filter.</p>

<h2>Worked example 2: Arduino INPUT_PULLUP and inverted button logic</h2>

<p>Arduino exposes the ATmega pull-up through <code>pinMode()</code>. The <a href="https://docs.arduino.cc/language-reference/en/functions/digital-io/pinMode/">pinMode reference</a> says it is "possible to enable the internal pullup resistors with the mode INPUT_PULLUP" and that "the INPUT mode explicitly disables the internal pullups." Wired with the other side of the switch to ground, the logic inverts:</p>

<pre><code>void setup() {
  pinMode(2, INPUT_PULLUP);   // internal pull-up on pin 2; switch to GND
  pinMode(13, OUTPUT);
}

void loop() {
  bool pressed = (digitalRead(2) == LOW);   // LOW means pressed
  digitalWrite(13, pressed ? HIGH : LOW);
}</code></pre>

<p>This is the <a href="https://docs.arduino.cc/built-in-examples/digital/InputPullupSerial/">InputPullupSerial</a> arrangement: the pin reads HIGH with the button open, and LOW when the button completes the connection to ground. The Digital Pins page adds three details worth knowing:</p>

<ul>
  <li>The value is "guaranteed to be between 20 kΩ and 50 kΩ" on most AVR-based boards and 50 to 150 kΩ on the Arduino Due, so "consult the datasheet of the microcontroller on your board".</li>
  <li>On AVR, the pull-up and OUTPUT HIGH share the same PORT register bit, so a pin left in INPUT_PULLUP will drive HIGH if it is switched to OUTPUT.</li>
  <li>Pin 13 is a poor input with the pull-up: the on-board LED and its resistor pull it down to around 1.7 V, so it always reads LOW. Use INPUT with an external pull-down there.</li>
</ul>

<p>Pressing the button with INPUT_PULLUP on a 5 V ATmega328P board draws 100 to 250 µA (derived from the 20 to 50 kΩ range); an external 10 kΩ pull-up instead draws 500 µA. Boards with other microcontrollers, covered in <a href="/posts/esp32-vs-arduino/">ESP32 vs Arduino</a>, have different internal values and different pins that must not be pulled at reset.</p>

<h2>Failure case: a weak pull-up on a long cable</h2>

<p>The same STM32 button is moved to a front panel on a cable. As an illustrative assumption, say the cable adds 100 pF to the node, giving 105 pF total. Derived from the rise-time formula:</p>

<table>
  <thead>
    <tr><th>Pull-up</th><th>RC</th><th>Time to reach VIH (2.31 V)</th></tr>
  </thead>
  <tbody>
    <tr><td>40 kΩ internal, 5 pF (no cable)</td><td>0.2 µs</td><td>0.24 µs</td></tr>
    <tr><td>40 kΩ internal, 105 pF</td><td>4.2 µs</td><td>5.1 µs</td></tr>
    <tr><td>10 kΩ external, 105 pF</td><td>1.05 µs</td><td>1.26 µs</td></tr>
    <tr><td>4.7 kΩ external, 105 pF</td><td>0.49 µs</td><td>0.59 µs</td></tr>
  </tbody>
</table>

<p>A 5 µs edge is not in itself a problem for a button. The problem is what a slow edge and a high-impedance node do together. For microseconds the pin sits between VIL (0.99 V) and VIH (2.31 V), and any noise coupled onto the cable during that window can produce several transitions where there should be one. The STM32F411's input hysteresis is 10% of VDD (at least 200 mV), about 0.33 V at 3.3 V, which rejects small disturbances but not a large coupled spike. While idle, a 40 kΩ node is also far easier to disturb than a 4.7 kΩ one: the same injected current moves it about 8.5 times further (40 / 4.7, derived).</p>

<p>The fix is to stiffen the node: an external pull-up in the 4.7 to 10 kΩ range at the MCU end, optionally a series resistor and small capacitor to form a filter, and firmware debounce. If the input triggers an interrupt, the extra edges become extra interrupts, so the edge rate matters to the <a href="/posts/interrupt-service-routine/">ISR</a> design as well as to the reading.</p>

<h2>Open-drain outputs and I2C</h2>

<p>An open-drain (or open-collector) output can only pull a line low. To get a high level, something else has to pull it up, and that resistor is not optional. I2C is built this way: every device only ever pulls SDA and SCL low, so both lines need pull-ups, and their value is set by bus capacitance and the rise-time limit of the speed mode rather than by the button rules above. The sizing, with worked numbers from NXP UM10204, is on the <a href="/posts/spi-vs-i2c/">SPI vs I2C page</a>. The same rule applies to any wired-OR line such as a shared interrupt request or an active-low reset driven by several supervisors.</p>

<h2>Pull-down on a MOSFET gate</h2>

<p>A MOSFET gate is a capacitor with almost no leakage. If the GPIO driving it is high-impedance, during reset, before firmware configures it, or while the MCU is unpowered, the gate floats and the MOSFET may switch the load on. A pull-down from gate to source holds it off in every state where the pin is not actively driving. <a href="/posts/mosfet-as-a-switch/">Using a MOSFET as a switch</a> covers the gate pull-down value, the series gate resistor, and which MCU pins are pulled up at reset and therefore unsafe for loads.</p>

<h2>Boot strapping pins: where a pull resistor picks the boot mode</h2>

<p>Some pins are sampled at reset to choose how the chip starts. Their pull resistors are configuration, not just noise protection.</p>

<h3>ESP32 strapping pins</h3>

<p>The <a href="https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf">ESP32 Series Datasheet</a> (v5.3, §3) lists five strapping pins and their defaults, which are set by the pins' internal weak pull-ups and pull-downs when nothing external is connected:</p>

<table>
  <thead>
    <tr><th>Strapping pin</th><th>Default</th><th>Bit value</th><th>Controls</th></tr>
  </thead>
  <tbody>
    <tr><td>GPIO0</td><td>Pull-up</td><td>1</td><td>Boot mode (with GPIO2)</td></tr>
    <tr><td>GPIO2</td><td>Pull-down</td><td>0</td><td>Boot mode (with GPIO0)</td></tr>
    <tr><td>MTDI (GPIO12)</td><td>Pull-down</td><td>0</td><td>VDD_SDIO voltage</td></tr>
    <tr><td>MTDO (GPIO15)</td><td>Pull-up</td><td>1</td><td>U0TXD boot printing; SDIO slave timing (with GPIO5)</td></tr>
    <tr><td>GPIO5</td><td>Pull-up</td><td>1</td><td>SDIO slave timing (with MTDO)</td></tr>
  </tbody>
</table>

<p>GPIO0 = 1 selects SPI boot (from flash) regardless of GPIO2; GPIO0 = 0 and GPIO2 = 0 selects Joint Download Boot, which includes UART download. MTDI = 0 powers the VDD_SDIO pin directly from VDD3P3_RTC, typically 3.3 V; MTDI = 1 powers it from the internal 1.8 V LDO, unless eFuses override it. The pins are latched at reset and "the states of latches cannot be changed in any other way", and the datasheet specifies a minimum hold time of 1 ms after CHIP_PU goes high before the pins start working as normal I/O. To change a strap, the datasheet says to connect external pull-up or pull-down resistors.</p>

<h3>STM32 BOOT0</h3>

<p>On the STM32F411, ST's <a href="https://www.st.com/resource/en/application_note/an2606-introduction-to-system-memory-boot-mode-on-stm32-mcus-stmicroelectronics.pdf">AN2606</a> says the system-memory bootloader "is activated by applying Pattern 1", which is Boot0 (pin) = 1 and Boot1 (pin) = 0. Its table for this part lists USART1 on PA9/PA10, USART2, I2C, SPI and USB DFU as bootloader interfaces. BOOT0 has its own input thresholds in the datasheet: VIL maximum 0.1 × VDD + 0.1 V and VIH minimum 0.17 × VDD + 0.7 V, which at 3.3 V are 0.43 V and 1.26 V (derived). ST's <a href="https://www.st.com/resource/en/application_note/an2586-getting-started-with-stm32f10xxx-hardware-development-stmicroelectronics.pdf">AN2586</a> for the STM32F10x family shows the boot pins strapped through 10 kΩ resistors in its example circuit, and notes the BOOT pins are latched on the fourth rising edge of SYSCLK after reset and resampled on exit from Standby, so the strap must hold in low-power modes too.</p>

<h2>Failure case: a strapping pin pulled the wrong way at boot</h2>

<p>Two patterns from the ESP32 table above, both direct consequences of the datasheet's rules:</p>

<ul>
  <li><strong>GPIO12 (MTDI) pulled high by attached circuitry.</strong> If a peripheral, sensor or external pull-up holds GPIO12 high at reset, the chip latches MTDI = 1 and powers VDD_SDIO from the 1.8 V LDO. On a board whose flash needs 3.3 V on that rail, the flash is under-supplied and booting from it fails, even though the same pin works perfectly as a GPIO once the application is running.</li>
  <li><strong>GPIO0 held low at reset.</strong> A button, a transistor or another device's output that pulls GPIO0 low while GPIO2 is low sends the chip into download boot instead of running the firmware in flash. The symptom is a board that "does nothing" after a reset that happens to coincide with the pin being low.</li>
</ul>

<p>For STM32, the equivalent mistake is leaving BOOT0 floating or weakly held with noise near it: a reset that samples it high starts the system-memory bootloader instead of the application. The rule for every strapping pin is the same: set it with an explicit external resistor, check that nothing else on the net can override that resistor during the reset window, and check the 1 ms hold time on ESP32 against whatever drives the pin.</p>

<h2>The security angle: boot pins that open the ROM bootloader</h2>

<p>A pin that selects the ROM bootloader is an attack surface on a shipped product. Anyone who can reach the pin, often a test pad, can strap it at reset and get a built-in programming interface. On the STM32F411 that is a bootloader on USART, I2C, SPI or USB; on the ESP32 it is UART download mode. What that interface lets an attacker do then depends on the protections set in the chip, which is why the pin itself is not the control.</p>

<p>The datasheets name the controls. The ESP32 datasheet says the <code>uart_download_dis</code> eFuse, when set to 1, "permanently disables Download Boot mode" on chip revisions v3.0 and higher. AN2606 says that when readout protection Level 2 is active, "the MCU does not boot on system memory, and bootloader cannot be executed" (except by a jump from user code, with most commands unavailable). Neither is something a pull resistor can provide, and both are one-way decisions that belong in the production provisioning step. <a href="/posts/secure-boot-isnt-just-turn-it-on/">Secure boot isn't just "turn it on"</a> covers where ROM bootloaders sit in the boot chain, and <a href="/posts/reading-jtag-output-locked-out/">reading a locked-out JTAG</a> covers what the different lock levels do and do not close, including debug pins that stay reachable.</p>

<h2>Practical rules</h2>

<ul>
  <li>Give every input that can float, at any time including reset, a defined pull-up or pull-down.</li>
  <li>Use internal pulls for on-board buttons and jumpers; use an external 4.7 to 10 kΩ resistor for anything on a cable.</li>
  <li>Check the pull value against three numbers from the datasheet: leakage × R against the threshold margin, V / R against the current budget, and RC against the edge time you need.</li>
  <li>Name active-low signals as such in schematics and code so the inverted logic of a pull-up and switch to ground is explicit.</li>
  <li>Strap boot pins with explicit external resistors, and confirm nothing else on the net can override them during the reset and hold window.</li>
  <li>Treat any boot-mode pin that reaches a pad or connector as part of the product's attack surface, and close the ROM bootloader in provisioning rather than relying on the strap.</li>
</ul>
`;
