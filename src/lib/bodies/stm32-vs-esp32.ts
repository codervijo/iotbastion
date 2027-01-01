// v3.C — STM32 vs ESP32, compared on named parts.
// Primary keyword: "stm32 vs esp32". Secondaries: "esp32 vs stm32", "stm32 or esp32".
// Sources fetched 2027-01-01: ESP32-S3 Series Datasheet v2.2; ESP32-C6 Series Datasheet v1.6;
// ESP32, ESP32-S2, ESP32-C3 and ESP32-H2 datasheets (documentation.espressif.com);
// ESP-IDF stable docs for ESP32-S3: Flash Encryption, Secure Boot v2, IDF FreeRTOS (SMP),
// Get Started; ESP-IDF stable docs for ESP32: Flash Encryption, Secure Boot v2;
// ST DS13086 Rev 10 (STM32U585xx); ST DS10314 Rev 8 (STM32F411xC/xE); ST DS11929 Rev 18
// (STM32WB55xx); ST DS13293 Rev 5 (STM32WL55xx); ST AN5156 Rev 15 (Introduction to security
// for STM32 MCUs); ST DB3871 Rev 7 (STM32CubeIDE data brief); Regulation (EU) 2024/2847 Annex I.
// Every figure below is quoted from those documents; where two parts are measured under
// different conditions the text says so. No bench measurements.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "stm32-vs-esp32",
  title: "STM32 vs ESP32: Cores, Power, ADC and Security Compared",
  excerpt:
    "STM32F411 and STM32U585 vs ESP32-S3 and ESP32-C6 on datasheet figures: cores, radios, sleep current, ADC accuracy, secure boot and readout protection.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is ESP32 better than STM32?",
      a: "Neither is better in general. ESP32 parts integrate a 2.4 GHz Wi-Fi and Bluetooth LE radio on one chip, which makes them the shorter path to a connected product. STM32 parts offer far more choice of core, package, analog performance and low-power modes; the STM32U585, for example, lists a 210 nA Standby mode and a 14-bit ADC with 12 typical effective bits, where the ESP32-S3 lists 7 µA deep sleep and ±4 LSB DNL on a 12-bit ADC. Pick on the requirement that is hardest to meet.",
    },
    {
      q: "Can an STM32 do Wi-Fi?",
      a: "Mainstream STM32 MCUs have no Wi-Fi radio; you add an external module. ST's wireless lines cover other radios: the STM32WB55 integrates Bluetooth 5.4 and IEEE 802.15.4 (Thread and Zigbee) with a dedicated Cortex-M0+ radio core, and the STM32WL55 integrates a 150 MHz to 960 MHz sub-GHz radio with LoRa and (G)FSK modulation.",
    },
    {
      q: "Can someone read the firmware off an ESP32?",
      a: "If flash encryption is off, yes. ESP32-series chips run code from SPI flash, and Espressif's own flash encryption documentation describes encryption as what makes physical readout of that flash insufficient to recover its contents. With encryption enabled in release mode the contents are ciphertext under a key held in eFuses that software cannot read, but NVS data is not covered by flash encryption and needs NVS encryption separately.",
    },
    {
      q: "What RDP level should a production STM32 use?",
      a: "ST's AN5156 says a consumer product must always be at least at RDP Level 1, which blocks flash access through debug and the bootloader. Level 2 is needed for higher security such as immutable code, but it disables debug permanently, which prevents examining customer returns; STM32U5 devices can keep a password-protected regression path from Level 2 to Level 1 if an OEM key was configured first.",
    },
    {
      q: "Does ESP-IDF use FreeRTOS?",
      a: "Yes. IDF FreeRTOS is based on vanilla FreeRTOS v10.5.1, modified for dual-core symmetric multiprocessing. Tasks can be pinned to core 0 or 1 or left free with tskNO_AFFINITY, critical sections take a spinlock argument, and stack sizes are given in bytes rather than words. CONFIG_FREERTOS_UNICORE restricts it to one core.",
    },
    {
      q: "Is ESP32 or STM32 better for battery-powered devices?",
      a: "For a device that sleeps most of the time and wakes to read a sensor, the STM32 low-power lines have the lower published floor: 4.0 µA in Stop 2 with 16 KB SRAM retained on the STM32U585 against 7 µA deep sleep on the ESP32-S3 and ESP32-C6. If the device must use Wi-Fi, the radio dominates: the ESP32-S3 datasheet lists up to 340 mA peak during 802.11b transmit at 21 dBm, so the duty cycle of the radio matters more than the sleep figure.",
    },
  ],
};

export const body = `
<p><strong>STM32 vs ESP32 is a comparison of two families, not two chips: STM32 is ST's range of Arm Cortex-M microcontrollers, from Cortex-M0 parts up to Cortex-M7 and the TrustZone-capable Cortex-M33, while ESP32 is Espressif's range of Wi-Fi and Bluetooth SoCs built on Xtensa LX6/LX7 or RISC-V cores.</strong> Choose ESP32 when the product needs 2.4 GHz Wi-Fi or Bluetooth LE on a low bill of materials and can live with external SPI flash and a moderate ADC. Choose STM32 when you need a specific core, package, analog accuracy, very low sleep current or ST's readout protection and TrustZone, and add a radio only if you need one.</p>

<p>Family-level claims ("ESP32 has a bad ADC", "STM32 is lower power") are only true for particular parts, so this page compares four named chips from their datasheets: the <strong>STM32F411</strong> (Cortex-M4, a common mainstream part), the <strong>STM32U585</strong> (Cortex-M33 with TrustZone), the <strong>ESP32-S3</strong> (dual-core Xtensa LX7, Wi-Fi + BLE) and the <strong>ESP32-C6</strong> (RISC-V, Wi-Fi 6 + BLE + 802.15.4). It then covers toolchains, security features, the ways each one is commonly left open, and which to choose for typical products.</p>

<h2>What each family actually contains</h2>

<p>ST's <a href="https://www.st.com/resource/en/application_note/an5156-introduction-to-security-for-stm32-mcus-stmicroelectronics.pdf">AN5156</a> tabulates the STM32 series by core: STM32F0 is Cortex-M0, F1 and F2 are Cortex-M3, F3 and F4 are Cortex-M4, G0 and C0 are Cortex-M0+, F7 and H7 are Cortex-M7, and L5, U5 and H5 are Cortex-M33. The wireless STM32WB and STM32WL lines pair a Cortex-M4 application core with a Cortex-M0+. The same application note explains why the core matters for security: Armv6-M and Armv7-M parts (Cortex-M0, M3, M4, M7) "rely mostly on software implementations for firmware and resource isolation", whereas Armv8-M parts implement TrustZone at system level.</p>

<p>The ESP32 family splits by instruction set. The original <a href="https://documentation.espressif.com/esp32_datasheet_en.pdf">ESP32</a> uses one or two Xtensa LX6 cores at up to 240 MHz; the <a href="https://documentation.espressif.com/esp32-s2_datasheet_en.pdf">ESP32-S2</a> a single Xtensa LX7 and the ESP32-S3 two LX7 cores, both up to 240 MHz. The <a href="https://documentation.espressif.com/esp32-c3_datasheet_en.pdf">ESP32-C3</a> (single RISC-V, up to 160 MHz), ESP32-C6 (RISC-V, up to 160 MHz, plus a 20 MHz low-power RISC-V core) and <a href="https://documentation.espressif.com/esp32-h2_datasheet_en.pdf">ESP32-H2</a> (RISC-V up to 96 MHz, Bluetooth LE and 802.15.4 but no Wi-Fi) are RISC-V. The instruction-set difference matters mostly for toolchains and code density; the <a href="/posts/risc-vs-cisc/">RISC vs CISC page</a> covers why both Xtensa and RISC-V sit on the RISC side of that line.</p>

<h2>Four named parts side by side</h2>

<p>Figures below are from the <a href="https://www.st.com/resource/en/datasheet/stm32f411ce.pdf">STM32F411 datasheet (DS10314 Rev 8)</a>, the <a href="https://www.st.com/resource/en/datasheet/stm32u585ai.pdf">STM32U585 datasheet (DS13086 Rev 10)</a>, the <a href="https://documentation.espressif.com/esp32-s3_datasheet_en.pdf">ESP32-S3 datasheet v2.2</a> and the <a href="https://documentation.espressif.com/esp32-c6_datasheet_en.pdf">ESP32-C6 datasheet v1.6</a>.</p>

<table>
  <thead>
    <tr><th></th><th>STM32F411</th><th>STM32U585</th><th>ESP32-S3</th><th>ESP32-C6</th></tr>
  </thead>
  <tbody>
    <tr><td>Core</td><td>Cortex-M4 + FPU</td><td>Cortex-M33 + TrustZone, FPU</td><td>2 × Xtensa LX7, FPU</td><td>RISC-V HP core + RISC-V LP core</td></tr>
    <tr><td>Max clock</td><td>100 MHz</td><td>160 MHz</td><td>240 MHz</td><td>160 MHz (LP core 20 MHz)</td></tr>
    <tr><td>Benchmark (vendor)</td><td>125 DMIPS</td><td>651 CoreMark</td><td>1329.92 CoreMark (both cores)</td><td>496.66 CoreMark</td></tr>
    <tr><td>SRAM</td><td>128 KB</td><td>786 KB (ECC off)</td><td>512 KB + 16 KB RTC</td><td>512 KB HP + 16 KB LP</td></tr>
    <tr><td>Code storage</td><td>Up to 512 KB internal flash</td><td>2 MB internal flash with ECC</td><td>External or in-package SPI flash (e.g. S3FN8: 8 MB)</td><td>External or in-package SPI flash (C6FH4/FH8: 4 or 8 MB)</td></tr>
    <tr><td>Radio</td><td>None</td><td>None</td><td>Wi-Fi 802.11b/g/n, Bluetooth 5 LE</td><td>Wi-Fi 6 (802.11ax, 20 MHz), Bluetooth 5.3 LE, 802.15.4</td></tr>
    <tr><td>ADC</td><td>1 × 12-bit, 2.4 MSPS</td><td>14-bit 2.5 MSPS + 12-bit 2.5 MSPS</td><td>2 × 12-bit SAR, up to 20 channels</td><td>12-bit SAR, up to 7 channels</td></tr>
    <tr><td>Deepest retained sleep listed</td><td>Standby 1.8 µA (25 °C, 1.7 V, no RTC)</td><td>Stop 2 4.0 µA (16 KB SRAM); Standby 210 nA</td><td>Deep-sleep 7 µA (RTC memory on)</td><td>Deep-sleep 7 µA (RTC timer, LP memory on)</td></tr>
  </tbody>
</table>

<p>Two things in that table are easy to misread. First, the benchmarks are vendor figures in different units and are not directly comparable across the row; the per-MHz numbers are closer (4.07 CoreMark/MHz on the U585, 5.54 on the S3 with both cores counted, 3.10 on the C6). Second, the sleep rows are measured under each vendor's own conditions and retain different amounts of state. Compare modes by what survives them (RAM, RTC, wake sources), not by the headline number.</p>

<h3>Flash: internal vs external SPI</h3>

<p>This is the difference with the biggest consequences for security. STM32F411 and STM32U585 execute from flash on the die. ESP32-series chips execute from SPI flash through a cache: the ESP32-S3 datasheet describes SPI0/1 as the interface "for connection to in-package or off-package flash/PSRAM", and even the in-package variants put a flash die on that bus. On a board with a separate flash chip, the firmware image sits in a package with exposed pins. The <a href="/posts/spi-vs-i2c/">SPI vs I2C page</a> covers the bus itself; the point here is that anyone with a clip and a reader can talk to it unless the contents are encrypted.</p>

<h3>Radios: integrated on ESP32, a separate line on STM32</h3>

<p>Of the ESP32 parts named on this page, all except the H2 integrate 2.4 GHz Wi-Fi; the ESP32-C6 adds an IEEE 802.15.4 radio that the datasheet lists for Thread 1.3 and Zigbee 3.0. Mainstream STM32 parts have no radio. ST's answer is separate wireless lines. The <a href="https://www.st.com/resource/en/datasheet/stm32wb55rg.pdf">STM32WB55</a> integrates Bluetooth 5.4 and 802.15.4 (Thread 1.3, Zigbee 3.0), with a Cortex-M4 at up to 64 MHz for the application and a "dedicated Arm 32-bit Cortex M0+ CPU for real-time Radio layer". The <a href="https://www.st.com/resource/en/datasheet/stm32wl55jc.pdf">STM32WL55</a> covers 150 MHz to 960 MHz with LoRa, (G)FSK, (G)MSK and BPSK, which no ESP32 does (LoRaWAN is the usual protocol on top of that radio).</p>

<p>Radio current is where the parts differ by orders of magnitude. The ESP32-S3 datasheet rates 802.11b transmit at 21 dBm at 340 mA peak and Wi-Fi receive at 88 mA. The STM32WB55 lists Bluetooth LE receive at 4.5 mA and transmit at 0 dBm at 5.2 mA. Wi-Fi is simply a higher-power radio, so a Wi-Fi product's battery life depends on how rarely it associates and transmits, not on which MCU family it uses.</p>

<h3>ADC quality</h3>

<p>This is where "ESP32's ADC is bad" comes from, and the datasheets support a narrower version of it. The ESP32-S3's ADC characteristics table gives DNL of ±4 LSB and INL of ±8 LSB, measured with an external 100 nF capacitor, DC input, 25 °C and Wi-Fi off. After Espressif's hardware and software calibration, total error is ±5 mV over a 0–850 mV range at the lowest attenuation, rising to ±50 mV over 0–2900 mV at the highest. The ESP32-C6 lists DNL of −8 to +12 LSB and INL of ±10 LSB, with ±12 mV calibrated error at its two lowest attenuations. The original ESP32 lists DNL ±7 and INL ±12 LSB, and warns that accuracy is worse above a reading of 3000 at the highest attenuation.</p>

<p>The STM32 parts quote dynamic performance as well as linearity. The STM32F411 gives an effective number of bits of 10.8 typical (10.6 minimum) at f<sub>ADC</sub> = 36 MHz, V<sub>DDA</sub> = 3.3 V and a 20 kHz input, and a total unadjusted error of ±3 LSB typical, ±4 LSB maximum at 18 MHz. The STM32U585's 14-bit ADC1 lists 12 ENOB typical single-ended (11 minimum) and 12.8 differential; its 12-bit ADC4 lists 10.9 typical. ST marks the F411 dynamic figures and the U585 ADC4 figures as evaluated by characterisation, not tested in production. Espressif does not publish an ENOB figure for the S3 or C6, so a like-for-like dynamic comparison isn't possible from the datasheets alone.</p>

<p>In practice: an ESP32 ADC is adequate for battery voltage, potentiometers and slow sensors if you use the calibration API and average. For anything where a few millivolts matter, or where you need a known ENOB at a known sample rate, an STM32 part (or an external converter) is the safer design. The <a href="/posts/sar-adc-successive-approximation/">SAR ADC page</a> explains what DNL, INL and ENOB mean for a reading.</p>

<h2>Toolchains and RTOS</h2>

<p><strong>STM32</strong> development usually starts in <a href="https://www.st.com/resource/en/data_brief/stm32cubeide.pdf">STM32CubeIDE</a>, which ST's data brief describes as a free, multi-OS C/C++ IDE with GCC and Clang toolchains, ST-LINK and J-Link probe support, and the STM32CubeMX configuration tool alongside it. It now comes in two variants: the Eclipse-based one launched in 2019 and a VS Code-based one launched in 2025, which ST says is now its primary focus. The cores are standard Cortex-M with SWD and JTAG debug, so you are not tied to ST's tools; open-source tools such as OpenOCD work too. Nothing in the silicon dictates an RTOS; you pick one or run bare metal.</p>

<p><strong>ESP32</strong> development means <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/get-started/index.html">ESP-IDF</a>, the Espressif IoT Development Framework, built with CMake and Ninja and supported in VS Code through Espressif's extension and in the Eclipse-based Espressif-IDE. ESP-IDF is built around an RTOS. <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/system/freertos_idf.html">IDF FreeRTOS</a> is based on vanilla FreeRTOS v10.5.1 and modified for dual-core SMP: tasks are created with <code>xTaskCreatePinnedToCore()</code> and a core ID of 0, 1 or <code>tskNO_AFFINITY</code>; critical sections take a <code>portMUX_TYPE</code> spinlock because, as the docs put it, "disabling interrupts is not a valid method of ensuring mutual exclusion" on SMP; and stack sizes are in bytes, not words. Code ported from a single-core FreeRTOS project that relies on scheduler suspension (<code>vTaskSuspendAll()</code>) or interrupt masking for mutual exclusion needs revisiting, because on IDF FreeRTOS scheduler suspension only applies to one core.</p>

<h2>Security features compared</h2>

<h3>ESP32: secure boot v2, flash encryption and eFuses</h3>

<p>On the ESP32-S3, <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/security/secure-boot-v2.html">Secure Boot v2</a> uses RSA-PSS with RSA-3072 keys. The ROM bootloader verifies the second-stage bootloader, which then verifies the app on every boot and on each OTA update. Up to three public-key digests (SHA-256) can be stored in eFuse key blocks, and individual keys can be permanently revoked. On the original ESP32, Secure Boot v2 is <a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32/security/secure-boot-v2.html">supported from chip revision v3.0</a> and stores only one public key; earlier revisions only have Secure Boot v1.</p>

<p><a href="https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/security/flash-encryption.html">Flash encryption</a> on the S3 is XTS-AES-128 or XTS-AES-256, with the key in one or two eFuse key blocks that are read-protected from software. It is enabled when <code>SPI_BOOT_CRYPT_CNT</code> has an odd number of bits set. By default it covers the second-stage bootloader, partition table, NVS key partition, otadata and all app partitions. It does not cover the NVS data partition: data stored through the NVS API "is always stored and read decrypted from the perspective of flash encryption", and NVS has its own separate encryption feature. On the original ESP32 the scheme is AES-256 with a per-block tweak, controlled by a 7-bit <code>FLASH_CRYPT_CNT</code> eFuse.</p>

<p>Espressif's documentation is explicit that the two features are complementary. Flash encryption "alone may not prevent an attacker from modifying the firmware", and Secure Boot alone is open to a time-of-check-to-time-of-use swap of flash contents, so the recommendation is both. The docs also distinguish <strong>development mode</strong>, where the UART bootloader can still flash new plaintext that the chip encrypts and which "allows, indirectly, to read out the plaintext of the firmware", from <strong>release mode</strong>, where that path is closed and <code>SPI_BOOT_CRYPT_CNT</code> is write-protected. Selecting release mode in menuconfig does not burn eFuses by itself on the S3; the application calls <code>esp_flash_encryption_set_release_mode()</code>. Release mode also sets UART ROM download to Secure Download Mode by default, which limits the ROM loader to a handful of commands. The ESP32-C6 datasheet additionally lists a trusted execution environment controller and access permission management (APM).</p>

<h3>STM32: readout protection, TrustZone and secure install</h3>

<p>STM32 code lives on-die, so the primary control is <strong>readout protection (RDP)</strong>, an option-byte setting. AN5156 defines the levels:</p>

<ul>
  <li><strong>Level 0</strong> (default): fully open, "appropriate only for development and debug".</li>
  <li><strong>Level 1</strong>: flash reads, erases and programs via debug (SWD/JTAG), boot from SRAM or the system bootloader are forbidden and produce a bus error. Code booted from flash runs normally. Regressing to Level 0 mass-erases flash, SRAM2 and backup registers.</li>
  <li><strong>Level 2</strong>: all Level 1 protections, plus the option bytes are frozen and JTAG, SWV, ETM and boundary scan are disabled. No regression is possible, except on STM32U5, STM32U0 and STM32C5 parts with pre-configured OEM keys.</li>
  <li><strong>Level 0.5</strong> (TrustZone devices only): debug of the non-secure world is allowed, debug access to the secure area is not.</li>
</ul>

<p>The STM32U585 adds what an Armv8-M part can: TrustZone-isolated memories and peripherals, a unique boot entry and secure hide protection area (HDP) for a root of trust, secure firmware installation (SFI) through embedded root secure services, a hardware unique key (HUK), on-the-fly decryption of Octo-SPI external memory, DPA-resistant AES and public-key accelerators, and "secure firmware upgrade support with TF-M". ST lists it as a SESIP3 and PSA Level 3 certified assurance target. The <a href="/posts/trustzone-m-tf-m-firmware/">TrustZone-M and TF-M guide</a> covers how that secure/non-secure split is built in firmware. The STM32F411 has none of the Armv8-M features; its protection is RDP plus the MPU.</p>

<h2>Worked examples</h2>

<h3>1. Failure case: an ESP32 product shipped with flash encryption off</h3>

<p>A board with an ESP32 module and secure boot enabled but flash encryption never turned on. Secure boot does its job: the chip refuses unsigned images. But the SPI flash holds plaintext, and Espressif's own documentation says it is flash encryption that makes "physical readout of flash" insufficient. An attacker clips onto the flash, dumps it with any SPI reader, and runs the image through <a href="/posts/binwalk-firmware-extraction/">binwalk</a>: partition table, app image, and the NVS partition with whatever the application stored there, in the clear. Nothing was modified, so secure boot never fired.</p>

<p>The fix is not a single setting. Enable flash encryption in release mode, use the on-device-generated key (Espressif advises against sharing one key across devices), and store secrets through NVS encryption, since flash encryption does not cover NVS data. <code>idf.py efuse-summary</code> shows the eFuse state on a unit from the line. The <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot page</a> covers the wider set of boot-chain decisions.</p>

<h3>2. Failure case: an STM32 at RDP Level 1 that needed Level 2, and one at Level 2 that couldn't be serviced</h3>

<p>AN5156 gives both sides of the choice. Level 1 blocks "basic attacks through the debug port or through the bootloader", but anyone with a debugger can still regress the part to Level 0, which mass-erases it: the firmware stays confidential, but the device can be wiped (AN5156 calls this a "risk of service denial"). Because only Level 2 disables JTAG/SWD, a Level 1 part still has a live debug port, which is the surface that fault-injection attacks on protection checks start from. Level 2 closes debug permanently and is what ST calls "mandatory" for immutable code, but "can prevent a device examination, for instance after a customer return".</p>

<p>On an STM32F4 that is a hard trade-off. On an STM32U5 you can configure an OEM key at a lower level first; AN5156 describes separate keys for regression from RDP2 and from RDP1, presented to the debug interface in a dedicated connection mode. The U585 datasheet recommends TrustZone plus RDP Level 2 "with password authentication regression enabled" for the best protection.</p>

<h3>3. Picking a part for a battery sensor that reports over Wi-Fi</h3>

<p>A sensor that wakes every few minutes, reads an analog input, and posts over Wi-Fi. On the datasheets, the ESP32-C6's 7 µA deep sleep with the RTC timer and LP memory powered is a workable floor, and it eliminates a second chip. The cost is in the active phase: Wi-Fi transmit is hundreds of milliamps. If the analog reading needs better than the ±12 mV calibrated error the C6 lists, or the board must sleep for weeks between reports, the alternative is an STM32U5 as the always-on controller with its 14-bit ADC and 4.0 µA Stop 2, powering a Wi-Fi module only when it reports. Two chips, more firmware, lower floor. The choice is decided by reporting frequency and analog accuracy, not by which family is "better".</p>

<h2>Which to choose</h2>

<ul>
  <li><strong>Wi-Fi or Bluetooth LE product on a tight BOM:</strong> ESP32-S3 (dual core, USB OTG, camera and LCD interfaces) or ESP32-C6 (Wi-Fi 6 plus 802.15.4). Plan flash encryption and secure boot from the start.</li>
  <li><strong>Thread, Zigbee or Matter devices:</strong> both families have parts: ESP32-C6 or ESP32-H2, or STM32WB55. The WB55 runs its radio stack on a separate Cortex-M0+ and lists 4.5 mA receive and 5.2 mA transmit at 0 dBm; the C6 fits devices that also need Wi-Fi.</li>
  <li><strong>Sub-GHz or LoRaWAN:</strong> STM32WL; no ESP32 part has a sub-GHz radio.</li>
  <li><strong>Precise analog or motor control:</strong> STM32. The ADC specifications include ENOB and total unadjusted error, and parts like the U585 carry advanced motor-control timers, a 14-bit ADC and DACs.</li>
  <li><strong>Lowest sleep current with RAM retention:</strong> on the figures compared here, the STM32U585 (4.0 µA Stop 2 with 16 KB SRAM, against 7 µA ESP32 deep sleep).</li>
  <li><strong>Hardware-isolated security, PSA or SESIP targets:</strong> a TrustZone STM32 such as the U5, which ST lists as a SESIP3 and PSA Level 3 target with TF-M support.</li>
  <li><strong>Prototyping a connected gadget quickly:</strong> ESP32; radio, stack and RTOS arrive together.</li>
</ul>

<p>Whichever you choose, the regulatory requirements are the same. The EU Cyber Resilience Act's <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Annex I</a> requires products to "protect the confidentiality of stored ... data ... such as by encrypting relevant data at rest" and to "limit attack surfaces, including external interfaces". For an ESP32 that points at flash encryption and Secure Download Mode; for an STM32, at RDP and a closed debug port. For what else Annex I asks of a connected product, from vulnerability handling to update delivery, see the <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">Cyber Resilience Act compliance guide</a>.</p>
`;
