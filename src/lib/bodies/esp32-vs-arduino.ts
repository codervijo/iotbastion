// v3.C — ESP32 vs Arduino: category error first, then named boards on datasheet figures.
// Primary keyword: "esp32 vs arduino". Secondaries: "arduino vs esp32", "esp32 or arduino",
// "arduino uno vs esp32", "nano esp32".
// Sources fetched 2027-01-01: Arduino UNO R3 user manual (A000066, modified 23/12/2026);
// Arduino UNO R4 Minima user manual (ABX00080); Arduino Nano ESP32 user manual (ABX00083);
// docs.arduino.cc UNO R4 WiFi and UNO R4 Minima product pages; Microchip DS40002061A
// (ATmega48A/PA/88A/PA/168A/PA/328/P data sheet, 2018); Espressif ESP32-S3 Series Datasheet
// v2.2; Espressif ESP32 Series Datasheet v5.3; arduino-esp32 docs (Getting Started, FAQ,
// Arduino as an ESP-IDF component, Lib Builder, Wi-Fi API, OTA Web Update); ESP-FAQ Security;
// ESP-IDF stable docs for ESP32-S3: Flash Encryption, Secure Boot v2, Wi-Fi API (esp_wifi);
// Arduino CLI 1.6 docs; github.com/espressif/arduino-esp32 README.
// Voltage-threshold comparisons are derived from the datasheet VIH/VOH expressions; no bench
// measurements.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "esp32-vs-arduino",
  title: "ESP32 vs Arduino: Boards, 3.3 V vs 5 V, and Security",
  excerpt:
    "Arduino is a platform; ESP32 is a chip you can program with it. Uno R3, Uno R4 and Nano ESP32 compared on datasheet figures, logic levels and security.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Can I program an ESP32 with the Arduino IDE?",
      a: "Yes. Espressif maintains arduino-esp32, described in its README as the \"Arduino core for the ESP32 family of SoCs\". Its documentation lists stable support for the ESP32, ESP32-S2, ESP32-S3, ESP32-C3, ESP32-C5, ESP32-C6, ESP32-H2 and ESP32-P4, among others. Arduino's own Nano ESP32 board is built on an ESP32-S3 module and ships with that core.",
    },
    {
      q: "Can I connect a 5 V Arduino sensor or shield directly to an ESP32?",
      a: "Not safely. The ESP32-S3 datasheet gives a maximum high-level input of VDD + 0.3 V, which is 3.6 V on a 3.3 V supply, and Arduino's Nano ESP32 manual says all its pins are 3.3 V and higher-voltage devices risk damaging the board. In the other direction, an ESP32-S3 output is only guaranteed to reach 0.8 × VDD (2.64 V), below the 3.0 V minimum input-high level that the ATmega328P datasheet gives at 5 V. Use a level shifter or a 3.3 V part.",
    },
    {
      q: "Is ESP32 faster than Arduino?",
      a: "Than an Arduino Uno R3, by a wide margin: the ESP32-S3 has two 32-bit Xtensa LX7 cores at up to 240 MHz and 512 KB of SRAM, against one 8-bit AVR core at 16 MHz with 2 KB of SRAM. The Uno R4 narrows the gap with a 48 MHz Cortex-M4 and 32 kB SRAM. Raw speed rarely decides the choice, though; radio, I/O voltage and power budget usually do.",
    },
    {
      q: "Does an Arduino Uno have secure boot?",
      a: "No. The ATmega328P has memory lock bits, not secure boot. Lock bit mode 3 disables further programming and verification of flash and EEPROM through the serial and parallel programming interfaces, which stops casual readout through an ISP programmer, but there is no signature check on what runs and no flash encryption.",
    },
    {
      q: "Can I use flash encryption and secure boot with the Arduino core on ESP32?",
      a: "Not from the Arduino IDE as shipped. Espressif's FAQ answers \"No\" to enabling secure boot in the Arduino environment and says the only way is to use Arduino as an ESP-IDF component. The arduino-esp32 FAQ explains the cause: ESP-IDF is included as pre-built libraries, so editing sdkconfig in the Arduino tree changes nothing. Build Arduino as an ESP-IDF component and configure security there.",
    },
    {
      q: "Should I learn Arduino or ESP-IDF first?",
      a: "Arduino if the goal is to get hardware working quickly; the Arduino API is the same across AVR, Renesas and ESP32 boards. Move to ESP-IDF, or Arduino as an ESP-IDF component, when the product needs options the pre-built Arduino libraries fix in place: secure boot, flash encryption, NVS encryption, custom partition and bootloader settings, or FreeRTOS and power-management tuning.",
    },
  ],
};

export const body = `
<p><strong>ESP32 vs Arduino is a category error: Arduino is a platform of boards, an IDE and a core library API, while ESP32 is Espressif's family of Wi-Fi and Bluetooth chips, which can itself be programmed with the Arduino core.</strong> The real comparison is between boards. A classic Arduino Uno R3 runs an 8-bit ATmega328P at 16 MHz with 2 kB of SRAM and 5 V logic and has no radio; an ESP32-S3 board runs two 32-bit cores at up to 240 MHz with 512 KB of SRAM, 3.3 V logic and Wi-Fi plus Bluetooth LE. Pick the Uno-class board for simple 5 V I/O and shields; pick an ESP32 board when the device needs a radio, memory or speed, and plan the move off the pre-built Arduino core before anything ships.</p>

<p>This page compares named boards on their published figures, explains the 3.3 V versus 5 V problem that catches most first ESP32 designs, covers the toolchain question (Arduino IDE, Arduino CLI, ESP-IDF), and then the part most comparisons skip: what each option gives you when a hobby prototype turns into a product someone can take apart. For ESP32 against STM32 rather than against Arduino, see <a href="/posts/stm32-vs-esp32/">STM32 vs ESP32</a>.</p>

<h2>Arduino is a platform; ESP32 is a chip family</h2>

<p>"Arduino" names three things at once: the company's boards (Uno, Nano, Mega, Portenta and others), the Arduino IDE and <a href="https://arduino.github.io/arduino-cli/1.6/">Arduino CLI</a> (which the CLI documentation describes as "an all-in-one solution that provides Boards/Library Managers, sketch builder, board detection, uploader"), and the Arduino core API: <code>setup()</code>, <code>loop()</code>, <code>digitalWrite()</code>, <code>analogRead()</code>, <code>Serial</code> and the library ecosystem built on them. A "core" is the per-architecture implementation of that API.</p>

<p>Arduino boards are no longer one architecture. The Uno R3 uses a Microchip ATmega328P (8-bit AVR). The Uno R4 Minima and Uno R4 WiFi use a Renesas RA4M1 (32-bit Arm Cortex-M4), and the <a href="https://docs.arduino.cc/hardware/uno-r4-wifi/">Uno R4 WiFi</a> adds an ESP32-S3 module "for Wi-Fi/Bluetooth connectivity". The <a href="https://docs.arduino.cc/hardware/nano-esp32/">Nano ESP32</a> is Arduino's own ESP32 board, built on a u-blox NORA-W106 module containing an ESP32-S3.</p>

<p>ESP32, meanwhile, is a family of SoCs from Espressif. Espressif maintains two ways to program it: <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/get-started/index.html">ESP-IDF</a>, its native framework, and <a href="https://github.com/espressif/arduino-esp32">arduino-esp32</a>, the "Arduino core for the ESP32 family of SoCs", which sits on top of ESP-IDF. So "ESP32 or Arduino?" usually means one of two real questions: <em>which board</em>, and <em>which framework</em>. They are answered separately below.</p>

<h2>Four boards on datasheet figures</h2>

<p>Figures are from the Arduino user manuals (<a href="https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf">Uno R3</a>, <a href="https://docs.arduino.cc/resources/datasheets/ABX00080-datasheet.pdf">Uno R4 Minima</a>, <a href="https://docs.arduino.cc/resources/datasheets/ABX00083-datasheet.pdf">Nano ESP32</a>), Microchip's <a href="https://ww1.microchip.com/downloads/en/DeviceDoc/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061A.pdf">ATmega328P data sheet (DS40002061A)</a>, and Espressif's <a href="https://documentation.espressif.com/esp32-s3_datasheet_en.pdf">ESP32-S3 datasheet v2.2</a> and <a href="https://documentation.espressif.com/esp32_datasheet_en.pdf">ESP32 datasheet v5.3</a>. The last column is the chip, not a particular dev board, because third-party ESP32 boards vary.</p>

<table>
<thead><tr><th></th><th>Arduino Uno R3</th><th>Arduino Uno R4 Minima</th><th>Arduino Nano ESP32</th><th>Bare ESP32-S3 / original ESP32 chip</th></tr></thead>
<tbody>
<tr><td>Processor</td><td>ATmega328P, 8-bit AVR</td><td>Renesas RA4M1, Arm Cortex-M4 with FPU</td><td>ESP32-S3 (in u-blox NORA-W106), dual-core Xtensa LX7</td><td>ESP32-S3: dual-core LX7; ESP32: single- or dual-core LX6</td></tr>
<tr><td>Clock</td><td>16 MHz on the board (chip rated 0–20 MHz at 4.5–5.5 V)</td><td>48 MHz</td><td>Up to 240 MHz</td><td>Up to 240 MHz (both)</td></tr>
<tr><td>SRAM</td><td>2 kB</td><td>32 kB</td><td>512 kB, plus 8 MB PSRAM in the module</td><td>ESP32-S3: 512 KB; ESP32: 520 KB</td></tr>
<tr><td>Program flash</td><td>32 kB on-chip</td><td>256 kB on-chip, 8 kB data flash (EEPROM)</td><td>16 MB external QSPI flash</td><td>External or in-package SPI flash; code runs from it</td></tr>
<tr><td>Logic level</td><td>5 V (IOREF "connected to 5V")</td><td>5 V ("5 V only")</td><td>3.3 V on all pins</td><td>3.3 V (ESP32-S3 supply 3.0–3.6 V)</td></tr>
<tr><td>GPIO drive</td><td>40 mA absolute maximum per pin</td><td>8 mA per GPIO</td><td>40 mA source, 28 mA sink</td><td>ESP32-S3: 40 mA source, 28 mA sink (typ., strongest drive setting)</td></tr>
<tr><td>ADC</td><td>10-bit, ±2 LSB absolute accuracy</td><td>Up to 14-bit</td><td>ESP32-S3 12-bit SAR</td><td>ESP32-S3: two 12-bit SAR, DNL ±4 LSB, INL ±8 LSB</td></tr>
<tr><td>Radio</td><td>None</td><td>None (the R4 WiFi adds an ESP32-S3)</td><td>Wi-Fi 4 and Bluetooth LE 5, module EIRP up to 10 dBm</td><td>ESP32-S3: 802.11b/g/n and Bluetooth 5 (LE); ESP32: also Bluetooth Classic</td></tr>
</tbody>
</table>

<p>Two lines in that table matter more than the clock speed. The first is the logic level, covered next. The second is where the code lives: the ATmega328P and RA4M1 execute from on-chip flash, while an ESP32 executes from an external (or in-package) SPI flash chip. That single architectural fact is why ESP32 security is mostly about encrypting flash, and why an unprotected ESP32 product gives up its firmware to anyone with a flash reader, as the security section below explains.</p>

<h2>The 5 V vs 3.3 V problem</h2>

<p>Arduino's 5 V boards and ESP32's 3.3 V I/O do not meet each other reliably in either direction, and the datasheets show exactly why.</p>

<p><strong>ESP32 output into a 5 V Arduino input.</strong> The ATmega328P datasheet gives the minimum input-high voltage, VIH, as 0.6 × VCC for VCC between 2.4 V and 5.5 V. At VCC = 5 V that is 3.0 V. The ESP32-S3 datasheet (Table 5-4) guarantees a minimum output-high voltage, VOH, of 0.8 × VDD, which at 3.3 V is 2.64 V. The guaranteed output is 0.36 V below the guaranteed input threshold. The link will often appear to work on the bench because typical outputs sit close to the rail, but nothing in either datasheet promises it. That is a derived margin, not a measurement, and it is negative.</p>

<p><strong>5 V Arduino output into an ESP32 input.</strong> The ESP32-S3 datasheet gives a maximum VIH of VDD + 0.3 V, 3.6 V at a 3.3 V supply, and an absolute maximum of 3.6 V on its power pins. A 5 V output is well past both. Arduino's Nano ESP32 manual is blunt about it: "All digital & analog pins on the Nano ESP32 are 3.3 V. Do not connect any higher voltage devices to any of the pins as it will risk damaging the board."</p>

<p>The Uno R4 Minima keeps 5 V I/O precisely so that shields designed for earlier Unos stay compatible; its manual says the operating voltage is "fixed at 5 V to be fully retro compatible with shields". The Nano ESP32 has no 5 V pin at all; its manual notes that 5 V is only available on VBUS when powered over USB. Moving a design from an Uno to an ESP32 board therefore means checking every sensor, module and shield for its logic level, and adding a level shifter or replacing the part where it is 5 V only.</p>

<h2>ADC: 10-bit, 14-bit and 12-bit are not directly comparable</h2>

<p>Resolution numbers mislead here. The ATmega328P's 10-bit ADC is specified at ±2 LSB absolute accuracy (including INL, DNL, quantisation, gain and offset error) with VREF = 4 V and a 200 kHz ADC clock, rising to 4.5 LSB at a 1 MHz ADC clock. The ESP32-S3's 12-bit ADC lists DNL of ±4 LSB and INL of ±8 LSB raw, measured with Wi-Fi disabled; after Espressif's hardware and software calibration the datasheet gives a total error of ±5 mV over a 0–850 mV range, widening to ±50 mV over 0–2900 mV at the highest attenuation. The Uno R4's RA4M1 offers "up to 14-bit" conversion according to Arduino.</p>

<p>The practical reading: the ESP32-S3 resolves finer steps, but its accuracy over the full input range is worse than the resolution suggests, and its input range depends on the attenuation setting. For a battery-voltage monitor either is adequate; for a measurement the product is sold on, read the accuracy table, not the bit count. How a successive-approximation converter produces those errors is covered in <a href="/posts/sar-adc-successive-approximation/">SAR ADC explained</a>.</p>

<h2>Power: chip figures vs board figures</h2>

<p>Published chip figures:</p>

<ul>
<li><strong>ATmega328P</strong> (Table 29-8): 5.2 mA typical active at 8 MHz and 5 V; 0.1 µA typical in power-down with the watchdog disabled at 3 V (4.2 µA with the watchdog enabled).</li>
<li><strong>ESP32-S3</strong>: 7 µA in Deep-sleep; 66.2 mA typical in Modem-sleep with both cores running 32-bit data access at 240 MHz; up to 340 mA peak while transmitting 802.11b at 21 dBm.</li>
<li><strong>Original ESP32</strong>: 10 µA in Deep-sleep.</li>
</ul>

<p>Dev-board figures are a different number because the board carries regulators, a USB interface and LEDs. Arduino publishes one for the Uno R4 Minima: 33.39 mA typical average (29.71 to 36.98 mA) while running the factory blink sketch from USB-C. A battery product built on any of these chips needs its own board, not a dev board, before sleep-current figures mean anything. If the device must use Wi-Fi, the radio's transmit peaks and duty cycle dominate the budget; an ESP32 also needs a supply that can deliver those peaks, and the ESP32-S3 datasheet recommends 500 mA or more from a single supply.</p>

<h2>Toolchains: Arduino IDE, Arduino CLI and ESP-IDF</h2>

<p>On an ESP32 the framework choice is independent of the board. Three routes exist:</p>

<ol>
<li><strong>Arduino IDE or Arduino CLI with arduino-esp32.</strong> The fastest start and the same API as other Arduino boards. Arduino's Nano ESP32 page says its board package uses "the 2.x branch with ESP-IDF version v5.1.4" of Espressif's core. The cost is fixed configuration: the <a href="https://docs.espressif.com/projects/arduino-esp32/en/latest/faq.html">arduino-esp32 FAQ</a> states that "ESP-IDF libraries are included into the arduino-esp32 project tree as pre-built libraries", so changing <code>sdkconfig</code> in the Arduino tree "does not result in changes to these options", and that customising them "is not available in Arduino IDE".</li>
<li><strong>Arduino as an ESP-IDF component.</strong> Keep Arduino libraries and sketches, but build with ESP-IDF so every configuration option is available. Espressif's <a href="https://docs.espressif.com/projects/arduino-esp32/en/latest/esp-idf_component.html">component documentation</a> notes that Arduino core 4.0.0 is compatible with ESP-IDF v5.5. The related <a href="https://docs.espressif.com/projects/arduino-esp32/en/latest/lib_builder.html">Lib Builder</a> rebuilds the static libraries with your own sdkconfig for use back in the Arduino IDE.</li>
<li><strong>ESP-IDF directly.</strong> Espressif's native C framework, with menuconfig access to the full security, partition and power-management configuration. More to learn, and no Arduino API unless you add it as a component.</li>
</ol>

<p>The trigger for leaving route 1 is any requirement that lives in sdkconfig or the bootloader: secure boot, flash encryption, NVS encryption, a custom partition table for OTA, or tuning of FreeRTOS, logging or power management. For a product, those requirements arrive before manufacturing, which is why the move is worth planning during the prototype rather than after it. Some newer chips force the issue: the arduino-esp32 Getting Started page says the ESP32-C2 and ESP32-C61 are supported only through Arduino as an ESP-IDF component or rebuilt static libraries.</p>

<h2>Security: hobby defaults vs production</h2>

<p>None of these boards is secure as it comes out of the box, and none is meant to be; Arduino's manuals say its hardware is "primarily intended for development and prototyping". The question is what each chip lets you do when a prototype becomes a product.</p>

<h3>ATmega328P (Uno R3): lock bits, no secure boot</h3>

<p>The ATmega328P's protection is its memory lock bits (data sheet §28.1). LB mode 1 is "No memory lock features enabled", the default. LB mode 2 disables further programming of flash and EEPROM through the parallel and serial programming interfaces. LB mode 3 adds verification: "Further programming and verification of the Flash and EEPROM is disabled in Parallel and Serial Programming mode", and locks the boot lock bits and fuses. Lock bits "can only be erased to '1' with the Chip Erase command", which erases the memory with them.</p>

<p>That stops a casual readout through an ISP programmer. It is not secure boot (nothing verifies a signature on the code that runs), it is not encryption, and the default is mode 1, unlocked. A lock bit is also a single hardware decision point, which is exactly what fault-injection attacks aim at; see <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching and side-channel attacks</a> for why a single lock bit is a weaker boundary than it looks.</p>

<h3>ESP32: flash encryption and Secure Boot v2, if you can configure them</h3>

<p>ESP32-series chips have the hardware a product needs. From the ESP-IDF documentation for the ESP32-S3:</p>

<ul>
<li><a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/security/flash-encryption.html">Flash encryption</a> encrypts the bootloader, partition table, NVS key partition, otadata and app partitions by default, so "physical readout of flash will not be sufficient to recover most flash contents". The key sits in eFuses whose read and write protection bits are set, so software cannot read it. In development mode "it is still possible to flash new plaintext firmware"; release mode removes that. The NVS library "is not directly compatible with flash encryption", so NVS data needs NVS encryption as well.</li>
<li><a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/security/secure-boot-v2.html">Secure Boot v2</a> "verifies the bootloader image and application binary images" with RSA-PSS and RSA-3072 keys, up to three public keys with permanent revocation, and the app is checked on every boot and "on each over the air (OTA) update". With Secure Boot on, JTAG is disabled via eFuse by default. Espressif recommends using flash encryption together with Secure Boot, since encryption alone may not stop modification.</li>
</ul>

<p>The catch is the framework. Espressif's <a href="https://docs.espressif.com/projects/esp-faq/en/latest/software-framework/security.html">ESP-FAQ</a> asks "Can the secure boot function be enabled for ESP32 in Arduino development environment?" and answers "No", adding that "the only way to enable the secure boot function is to use Arduino as an IDF component". Espressif documents flash encryption as an ESP-IDF build configuration (<a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/security/flash-encryption.html">ESP32-S3 flash encryption</a>), and the <a href="https://docs.espressif.com/projects/arduino-esp32/en/latest/faq.html">arduino-esp32 FAQ</a> explains that the Arduino core ships ESP-IDF pre-built, so configuration changes made in the Arduino tree have no effect. Neither page states whether flash encryption works from the Arduino IDE; treat building with Arduino as an IDF component as the supported route for both protections. A sketch built in the Arduino IDE ships with the chip's protections unused. What enabling them actually involves (key generation, eFuse burning, one-way decisions, manufacturing flow) is in <a href="/posts/secure-boot-isnt-just-turn-it-on/">Secure boot isn't just "turn it on"</a>.</p>

<h3>OTA updates</h3>

<p>Remote update is where a connected ESP32 product differs most from an Uno, and where the Arduino examples are least production-shaped. Espressif's <a href="https://docs.espressif.com/projects/arduino-esp32/en/latest/ota_web_update.html">Arduino OTA Web Update example</a> logs in with "username = admin" and "password = admin" and says nothing about signing, HTTPS or integrity checks. It is an example, and it is fine as one, but copied into a product it is an unauthenticated firmware-replacement endpoint. With ESP-IDF Secure Boot v2, by contrast, an OTA image that fails signature verification is not booted and the bootloader falls back to a correctly signed image.</p>

<h2>Worked examples</h2>

<h3>1. Moving a 5 V Uno sensor project to a Nano ESP32</h3>

<p>An Uno R3 reads a 5 V sensor module with a digital alert output and drives a 5 V relay board. The developer wants Wi-Fi and swaps in a Nano ESP32, which has the Nano pinout but not the Uno's voltage. The sensor's 5 V alert output exceeds the ESP32-S3's 3.6 V maximum input and risks damaging the pin. The relay board's input, if it expects 5 V logic with a 0.6 × VCC threshold, is only guaranteed 2.64 V from the ESP32-S3, below the 3.0 V it needs. <strong>Conclusion:</strong> the port needs a bidirectional level shifter on shared lines, a 3.3 V variant of the sensor, or a relay driver that accepts 3.3 V logic. Alternatively, an Uno R4 WiFi keeps 5 V I/O on the RA4M1 and puts the ESP32-S3 behind it purely as a radio.</p>

<h3>2. A battery data logger with no radio</h3>

<p>A logger samples a sensor once a minute and stores readings locally; there is no wireless requirement. The ATmega328P's published power-down current is 0.1 µA typical with the watchdog off (4.2 µA with it on, at 3 V), against 7 µA Deep-sleep for the ESP32-S3. Both are chip figures; the dev boards' regulators and USB circuitry would swamp either. <strong>Conclusion:</strong> without a radio, the ESP32's main advantage is unused and its sleep floor is higher on paper. An AVR or low-power Cortex-M part on a custom board is the better fit; the <a href="/posts/stm32-vs-esp32/">STM32 comparison</a> covers the low-power Cortex-M end in detail.</p>

<h3>3. Failure case: the prototype that became the product</h3>

<p>A team builds a Wi-Fi sensor on an ESP32 dev board with the Arduino IDE. The sketch calls <code>WiFi.begin(ssid, password)</code> with the credentials in source, talks to a cloud endpoint with an API key in a string constant, and includes the OTA web-update example for field updates. It works, the board design is copied onto a product PCB, and the same binary is flashed at the factory.</p>

<p>What ships: no flash encryption and no Secure Boot, because the Arduino IDE build cannot configure them. Anyone with a unit can clip onto the external SPI flash and dump the image; the ROM serial download mode is also left in its normal state, since the Secure Boot v2 documentation describes switching it to secure mode as part of enabling Secure Boot. Strings in the app partition reveal the API key and any hard-coded Wi-Fi credentials; ESP-IDF's <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/network/esp_wifi.html">Wi-Fi API documentation</a> also states that configuration set with <code>esp_wifi_set_config</code> "will be stored in NVS for station and soft-AP" by default, and the station configuration includes the SSID and password fields, so credentials provisioned at run time sit in plain NVS too. Pulling those strings out of a dump is the workflow described in <a href="/posts/binwalk-firmware-extraction/">binwalk firmware extraction</a>. The OTA endpoint accepts any image from anyone who knows the default login, and nothing checks a signature.</p>

<p><strong>Conclusion:</strong> move the project to Arduino as an ESP-IDF component (or to ESP-IDF) before the PCB freezes; enable Secure Boot v2 and flash encryption in release mode as part of the manufacturing flow; enable NVS encryption; give each unit its own cloud credential instead of a shared key in the binary; and replace the example OTA with signed images over an authenticated, encrypted channel. For products sold in the EU, the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Cyber Resilience Act</a> makes unauthorised-access protection and secure updates requirements, not options.</p>

<h2>Which to choose</h2>

<ul>
<li><strong>Learning, 5 V shields, simple I/O, no radio:</strong> an Uno R3 or Uno R4 Minima. The R4 gives a 32-bit core and 16 times the SRAM while keeping 5 V I/O.</li>
<li><strong>Wi-Fi or Bluetooth with the Uno ecosystem:</strong> the Uno R4 WiFi (5 V RA4M1 plus an ESP32-S3 radio) or the Nano ESP32 (3.3 V, ESP32-S3 as the main processor).</li>
<li><strong>A connected product:</strong> an ESP32 part on your own board, built with ESP-IDF or Arduino as an ESP-IDF component so that Secure Boot v2, flash encryption and NVS encryption are available.</li>
<li><strong>Analog accuracy, very low sleep current or a non-Wi-Fi radio:</strong> look beyond both, starting with <a href="/posts/stm32-vs-esp32/">STM32 vs ESP32</a>.</li>
</ul>

<p>Whichever you pick, decide the framework by what the shipped device must do, not by what got the prototype blinking fastest. The Arduino API is a good way to start on an ESP32; the pre-built Arduino core is not a way to ship one.</p>
`;
