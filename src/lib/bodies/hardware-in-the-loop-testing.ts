// v3.C — Hardware-in-the-loop testing. Primary keyword: "hardware in the loop".
// Secondaries: "hil testing", "hil test bench".
// Sources fetched 2027-01-01: MathWorks "What Is Hardware-in-the-Loop (HIL)?" (discovery page);
// NI "What Is Hardware-in-the-Loop?"; ST AN4277 Rev 10 (Oct 2026) "How to use PWM shutdown for motor
// control and digital power conversion on STM32 MCUs" (sections 2, 3.1, examples, 6.5);
// OpenOCD User's Guide, Flash Programming; pytest docs (fixtures, markers, output / --junit-xml);
// Robot Framework User Guide (intro); pySerial API (timeout semantics); GitHub Docs "Using
// self-hosted runners in a workflow"; Regulation (EU) 2024/2847 Annex I text (EUR-Lex returned a bot
// challenge; text read from the cyberresilienceact.eu reproduction, linked to EUR-Lex ELI);
// IEC 62443-4-1 Practice 5 / SVV requirement titles from KU Leuven BUGATTI "Security Testing for
// Compliance" slides (practice-5 slide) and CIP assessment page (practice heading).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "hardware-in-the-loop-testing",
  title: "Hardware in the Loop Testing for Firmware Teams",
  excerpt:
    "What HIL testing is vs MIL, SIL and PIL, what a firmware bench looks like, a worked overcurrent-cutoff test, why HIL tests go flaky, and the CRA angle.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "What is the difference between HIL and SIL testing?",
      a: "In software-in-the-loop (SIL) testing the compiled control code runs against a simulated plant on a host computer, so no target hardware is involved. In hardware-in-the-loop (HIL) testing the real controller board runs the production firmware and is wired, through real analog and digital I/O, to a plant model running on a real-time system. HIL is where timing, interrupt and peripheral behaviour get exercised; SIL cannot see those.",
    },
    {
      q: "Do I need a commercial HIL system such as dSPACE or NI?",
      a: "Not for every product. A commercial real-time target earns its cost when the plant is fast and complex (an electric drive, an engine, a battery pack) and the model must run deterministically at high rates. For slower plants, or for firmware that mainly talks over buses, a bench built from a debug probe, a programmable supply, a DAC/ADC board, a bus adapter and a Linux host running pytest covers most of the value. Size the plant-model hardware to the fastest loop you need to close.",
    },
    {
      q: "Can HIL tests run in CI?",
      a: "Yes. Attach the bench to a self-hosted CI runner, give the runner a label such as 'hil', and route the HIL job to it. Flash with OpenOCD from the job, run the test suite, and publish a JUnit XML report. Keep HIL tests in their own marked group so ordinary CI runs without the bench can deselect them.",
    },
    {
      q: "Why are my HIL tests flaky?",
      a: "Usually because timing is measured in the wrong place or the plant model cannot keep up. Timestamps taken in Python on the host include USB and operating-system latency, so a deadline check can pass or fail depending on load. Measure deadlines in the HIL I/O hardware or a logic analyzer, and make sure the plant model's step is fast relative to the controller's loop. Fixed sleeps instead of waiting for a condition are the other common cause.",
    },
    {
      q: "Does the Cyber Resilience Act require hardware-in-the-loop testing?",
      a: "Not by name. Annex I, Part II, point (3) of Regulation (EU) 2024/2847 requires manufacturers to apply effective and regular tests and reviews of the security of the product. A HIL bench is one practical place to run those tests against the real firmware on real hardware, for example fuzzing a CAN or UART interface and checking the device fails safe, and the test reports become evidence.",
    },
  ],
};

export const body = `
<p><strong>Hardware-in-the-loop (HIL) testing runs the real controller board, with its production firmware, against a simulated version of the thing it controls.</strong> The "plant" (a motor, a battery, a vehicle, a valve) is replaced by a model running on a real-time computer, wired to the controller through real analog and digital I/O, so the firmware cannot tell it is not connected to the real machine. It lets you test control behaviour, timing and fault handling on the actual microcontroller without risking real hardware, and it lets you inject faults that would be dangerous or expensive to create physically.</p>

<p>This page covers where HIL sits relative to MIL, SIL and PIL, what the plant model and I/O layer actually have to do, what a firmware team's bench HIL rig looks like, a worked test of a motor controller's overcurrent cutoff, why HIL tests go flaky, and how HIL fits the security-testing obligations in the EU Cyber Resilience Act and IEC 62443-4-1.</p>

<h2>MIL, SIL, PIL and HIL: what changes at each step</h2>

<p>The "in-the-loop" family is a ladder of increasing fidelity. <a href="https://www.mathworks.com/discovery/hardware-in-the-loop-hil.html">MathWorks' HIL overview</a> states that each technique "serves a distinct purpose in the development cycle, with different fidelities of the simulation environment", and defines them as follows:</p>

<table>
  <thead>
    <tr><th>Stage</th><th>Controller</th><th>Plant</th><th>What it catches</th></tr>
  </thead>
  <tbody>
    <tr><td>MIL (model-in-the-loop)</td><td>Model</td><td>Model</td><td>Control-law and requirements errors, before any code exists</td></tr>
    <tr><td>SIL (software-in-the-loop)</td><td>Compiled code on a host</td><td>Model</td><td>Code-generation and implementation errors, numerical differences from the model</td></tr>
    <tr><td>PIL (processor-in-the-loop)</td><td>Code on the actual processor</td><td>Model</td><td>Compiler, word-length and execution-time effects on the target CPU</td></tr>
    <tr><td>HIL (hardware-in-the-loop)</td><td>Real controller hardware</td><td>Model on a real-time system, via real I/O</td><td>Timing, interrupts, peripherals, signal conditioning, fault handling</td></tr>
  </tbody>
</table>

<p>In MathWorks' words, in MIL "both the controller and the physical plants are simulated"; SIL "focuses on testing the compiled control algorithm code within a simulated environment"; PIL "involves executing the control algorithms on the actual processor"; and HIL works "by connecting the actual controller hardware to a real-time simulated plant". The <a href="https://www.ni.com/en/solutions/transportation/hardware-in-the-loop/what-is-hardware-in-the-loop-.html">NI HIL explainer</a> makes the point that matters most to firmware engineers: HIL "must always be the proof point for executing embedded software on the real controller platform", because timing and synchronisation flaws "typically are not present when running the embedded code in a SIL environment."</p>

<p>That last sentence is the whole argument for HIL in firmware. An interrupt that occasionally preempts a read-modify-write, a DMA transfer that races a buffer swap, an ADC sample taken a few microseconds late after a clock-tree change: none of these exist on a host PC. They exist on the target, under real I/O load. An interrupt-service-routine bug that only appears on hardware is exactly the kind of defect a HIL bench exists to catch.</p>

<h2>The parts of a HIL system</h2>

<p>NI lists the core elements as a real-time compute that can "read, write and control the I/O and communication buses deterministically", "I/O and buses interfaces to connect to the DUT", plus optional signal conditioning, load and fault-insertion hardware. The device under test (DUT) "gets its inputs from the HIL system and sends its outputs back to the HIL system." In practice that splits into four jobs.</p>

<h3>1. The real-time plant model</h3>

<p>The plant model computes how the physical system would respond to the controller's outputs. MathWorks describes it as being "executed on a real-time test system", which "simulates the plant's behavior in response to inputs from the controller hardware." The key word is real-time: the model has to produce each new output within a fixed step, every step, or the loop it closes with the firmware stops being physical. A motor model that occasionally takes two steps to compute one is, from the controller's point of view, a motor whose current sometimes freezes.</p>

<p>The required step size follows from the fastest dynamics the firmware responds to. A slow thermal loop can be closed by a model running on a Linux box. A current loop on an inverter, which the firmware updates every PWM period, needs a model that steps faster than that period, and that usually decides what hardware the model has to run on.</p>

<h3>2. I/O simulation</h3>

<p>MathWorks is explicit that "the connections between the real controller and the simulated plant are real analog and digital I/O." The HIL system drives the DUT's sensor inputs (analog voltages that look like a current-sense amplifier or a thermistor, quadrature encoder edges, hall sensors) and reads the DUT's actuator outputs (PWM gate signals, relay drives, DAC outputs). Communication buses count as I/O too: a HIL rig for an ECU simulates the other nodes on the CAN bus, and a rig for a sensor hub simulates the SPI or I2C devices around it.</p>

<h3>3. Fault injection</h3>

<p>Fault injection is where HIL pays for itself. MathWorks' battery-management example is to "inject faults into the battery and verify that the BMS can handle the fault conditions", and HIL testbenches can "emulate physical behaviors, sensors, and electric faults." Typical injected faults: a sensor shorted to ground or to supply, an open-circuit input, a stuck encoder, a bus node that stops responding, an overcurrent or overvoltage on the power stage, a supply brownout. NI's point is that physically testing all scenarios "is impossible" and risks "damaging expensive or dangerous equipment"; a simulated short circuit costs nothing.</p>

<h3>4. The test runner</h3>

<p>Something has to sequence the test: flash the firmware, set initial conditions, run a scenario, inject the fault, check the outcome and write a report. Commercial HIL suites ship their own sequencers. Firmware teams building their own bench usually use a general test framework: <a href="https://docs.pytest.org/en/stable/how-to/fixtures.html">pytest</a>, or <a href="https://robotframework.org/robotframework/latest/RobotFrameworkUserGuide.html">Robot Framework</a>, which its user guide describes as "a Python-based, extensible keyword-driven automation framework for acceptance testing", with the low-level keywords implemented in test libraries "most often" written in Python.</p>

<h2>What a firmware team's bench HIL looks like</h2>

<p>Not every HIL system is a rack. For a microcontroller product, a useful bench usually consists of:</p>

<ul>
  <li><strong>The DUT:</strong> a production-representative controller board, ideally with the real power stage replaced or isolated so faults can be injected safely.</li>
  <li><strong>A debug probe</strong> on the SWD or JTAG header, driven by <a href="/posts/openocd-guide/">OpenOCD</a>, so every test run starts from a known firmware image. OpenOCD's <a href="https://openocd.org/doc/html/Flash-Programming.html">flash programming documentation</a> gives the one-line form used in scripts: <code>openocd -f board/stm32f3discovery.cfg -c "program filename.elf verify reset exit"</code>. <code>verify</code> calls <code>verify_image</code>, <code>reset</code> runs the target, and <code>exit</code> shuts OpenOCD down so the next tool can use the probe.</li>
  <li><strong>Simulated sensors and actuators:</strong> a DAC/ADC and digital I/O board (or a real-time target) that plays the plant model into the DUT's sensor inputs and captures its outputs, plus a programmable power supply for brownout tests.</li>
  <li><strong>Bus adapters:</strong> a USB-to-CAN interface, a USB-UART bridge for the debug console, an SPI/I2C host adapter, each scriptable from the host.</li>
  <li><strong>A timing reference:</strong> a logic analyzer or the I/O board's own timestamping, so deadlines are measured in hardware rather than in host software.</li>
  <li><strong>A host</strong> running the test runner, connected to CI.</li>
</ul>

<p>The pytest building block that makes this manageable is the fixture scope. pytest's documentation lists five scopes; a <code>session</code> fixture "is destroyed at the end of the test session", and teardown code "is placed <em>after</em> the <code>yield</code>." Flashing once per session, resetting per test and powering down in teardown maps naturally onto that.</p>

<h2>Worked example: testing a motor controller's overcurrent cutoff</h2>

<p>Take a three-phase motor controller on an STM32F4, using the advanced-control timer TIM1 to generate complementary PWM for the inverter. ST's <a href="https://www.st.com/resource/en/application_note/an4277-how-to-use-pwm-shutdown-for-motor-control-and-digital-power-conversion-on-stm32-mcus-stmicroelectronics.pdf">AN4277</a> describes the hardware protection this design relies on: "When triggered by a fault, the break circuitry shuts down the PWM outputs and forces them to a predefined safe state." On every series the BRK input "is connected to the BKIN pin"; on the STM32F4 TIM1 has BRK (and the internal BRK_ACTH system break) but no BRK2, and the break filter "is available as well but not on STM32F1/F2/F4 devices." In this design an external comparator on the power board compares the phase-current sense voltage against a threshold and drives BKIN.</p>

<p>The requirement under test, as a firmware spec would phrase it: when any phase current exceeds the trip level, the gate outputs go to the safe state within a stated deadline, stay there after the current falls back, and the firmware reports the fault on its console. The trip level and deadline come from the power-stage design, not from the firmware, so the test reads them from the requirements module rather than hard-coding them.</p>

<h3>What the bench does</h3>

<ol>
  <li>Flash the release candidate with OpenOCD, once per session.</li>
  <li>Run the motor at a moderate duty cycle against the plant model, so the firmware is in normal closed-loop operation with interrupts firing.</li>
  <li>Drive the current-sense input with a step above the trip level on one phase. The signal goes through the real comparator into BKIN: the test covers the whole path, not just the timer.</li>
  <li>Timestamp, in hardware, the edge of the injected step and the moment all six gate outputs reach the safe state.</li>
  <li>Return the current to normal and confirm the outputs stay off.</li>
  <li>Read the fault message from the console UART.</li>
</ol>

<pre><code># test_overcurrent.py -- HIL bench test (pytest)
import subprocess
import time

import pytest
import serial

from requirements import TRIP_AMPS, TRIP_DEADLINE_S  # from the power-stage spec
from hilbench import Bench                           # the team's own I/O wrapper

FIRMWARE = "build/motor_ctrl.elf"


@pytest.fixture(scope="session")
def flashed_dut():
    subprocess.run(
        ["openocd", "-f", "board/st_nucleo_f4.cfg",
         "-c", f"program {FIRMWARE} verify reset exit"],
        check=True, timeout=120)
    yield


@pytest.fixture
def bench(flashed_dut):
    b = Bench.open()
    b.reset_dut()
    yield b
    b.stop_motor()
    b.close()


@pytest.fixture
def console():
    with serial.Serial("/dev/ttyUSB0", 115200, timeout=1.0) as port:
        port.reset_input_buffer()
        yield port


@pytest.mark.hil
def test_overcurrent_cuts_pwm_and_latches(bench, console):
    bench.run_motor(duty=0.3)
    assert bench.wait_until(bench.pwm_active, timeout_s=2.0)

    # Both timestamps come from the I/O board's hardware timer, not the host clock.
    t_fault = bench.step_phase_current("A", TRIP_AMPS * 1.2)
    t_safe = bench.wait_gates_safe(timeout_s=0.1)
    assert t_safe is not None, "gate outputs never reached the safe state"
    assert t_safe - t_fault &lt;= TRIP_DEADLINE_S

    # The trip must latch: outputs stay off after the fault clears.
    bench.step_phase_current("A", 0.0)
    time.sleep(0.2)
    assert not bench.pwm_active()

    line = console.readline()
    assert b"FAULT OVERCURRENT" in line</code></pre>

<p>Three details in this test carry most of its value.</p>

<p><strong>The deadline is measured in hardware.</strong> <code>step_phase_current</code> and <code>wait_gates_safe</code> return timestamps from the I/O board's own counter. Measuring with the host clock would add USB and scheduler latency to every sample.</p>

<p><strong>The latch check catches a specific register mistake.</strong> AN4277's example notes that with the AOE bit in TIMx_BDTR set, the timer is allowed "to restart the PWM at the next update event" after a break. That is valid for some designs, but a controller whose requirement is a latched trip must not set it. A test that only checks "outputs went off" passes with AOE set; the step back to zero current followed by <code>assert not bench.pwm_active()</code> fails it.</p>

<p><strong>The console check uses a bounded read.</strong> pySerial's <a href="https://pyserial.readthedocs.io/en/latest/pyserial_api.html">API documentation</a> defines <code>timeout = None</code> as "wait forever", so an unbounded read would hang the CI job if the firmware never prints the message. With <code>timeout=1.0</code> the read returns what arrived and the assertion fails cleanly instead.</p>

<p>Two more tests belong next to this one. The first checks that the break configuration cannot be changed at runtime: AN4277 section 6.5 recommends "at least LOCK level 1" to freeze the BKE, BKP, AOE and dead-time bits "until the next reset", and a HIL test can attempt the write from a debug command and confirm nothing changes. The second checks nuisance trips: because the F4 break input has no digital filter, a fast spike on BKIN trips the outputs, so the bench should inject the switching-noise profile the real power stage produces and confirm the comparator and RC filtering on the board reject it.</p>

<h2>Failure case: the test that passes on Tuesday and fails on Wednesday</h2>

<p>Most HIL suites go through a phase where a fraction of runs fail for no code change. The causes are usually the same few.</p>

<h3>Timing measured in software</h3>

<p>The most common version: the test records <code>time.monotonic()</code>, writes a command to the I/O board over USB, polls a GPIO reading over USB until it changes, and records the time again. The measured interval now includes two USB round trips and whatever the host scheduler did in between. If the deadline is tight, the test fails when the CI host is busy and passes when it is idle. The fix is the one used in the worked example: timestamp both edges in the same hardware counter, and have the host only fetch the two numbers afterwards.</p>

<h3>The plant model is too slow</h3>

<p>The subtler version is a plant model that cannot keep pace with the firmware. NI's requirement for "deterministic" I/O exists because the plant model is half of a closed loop. If the controller updates its current loop every PWM period but the model only updates the simulated current every few periods, the firmware sees a staircase: several identical samples, then a jump. A well-tuned current loop reacts to the jump as if it were a disturbance, and depending on the alignment of the two clocks it may oscillate on one run and settle on the next. Symptoms include overshoot that appears only on the HIL bench, integrator wind-up warnings, and limit-cycle oscillation at a frequency tied to the model step rather than to anything physical.</p>

<p>What to check:</p>

<ul>
  <li>Log the model's actual step time and its overruns. A real-time target reports missed deadlines; a Linux-based model needs explicit instrumentation.</li>
  <li>Compare the model step with the fastest loop the firmware closes. If the model is not clearly faster, either simplify the model, move it to faster hardware, or restrict that bench to slower tests.</li>
  <li>Check that the DAC outputs update on a fixed clock, not whenever the host gets round to writing them.</li>
</ul>

<h3>Fixed sleeps and shared state</h3>

<p>A <code>time.sleep(0.5)</code> that "waits for the motor to spin up" is a flaky test waiting to happen. Wait for a condition with a timeout instead (the <code>wait_until</code> call above). And reset the DUT at the start of every test through a function-scoped fixture, so one test's fault latch is not the next test's starting condition.</p>

<h2>HIL in CI</h2>

<p>A bench that only runs when someone remembers to run it decays. The usual pattern is to put the bench on a self-hosted CI runner and route only HIL jobs there.</p>

<ul>
  <li><strong>Route jobs by label.</strong> GitHub's documentation on <a href="https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/use-in-a-workflow">self-hosted runners</a> shows <code>runs-on: [self-hosted, linux, x64, gpu]</code> and explains that labels "operate cumulatively, so a self-hosted runner must have all four labels to be eligible to process the job." Give the bench host a custom label such as <code>hil</code> and no other job will land on it.</li>
  <li><strong>Separate HIL tests from host tests.</strong> Mark them with a custom pytest marker, register it in your pytest configuration, and run <code>pytest -m "not hil"</code> on ordinary runners and <code>pytest -m hil</code> on the bench, as the <a href="https://docs.pytest.org/en/stable/example/markers.html">pytest marker documentation</a> describes.</li>
  <li><strong>Publish reports.</strong> pytest's <code>--junit-xml=path</code> option writes result files "which can be read by Jenkins or other Continuous integration servers" (<a href="https://docs.pytest.org/en/stable/how-to/output.html">pytest output docs</a>).</li>
  <li><strong>Flash what CI built.</strong> The HIL job should flash the exact artifact the build job produced, not rebuild it, so the report describes the binary you will release. Pair that with <a href="/posts/static-analysis-embedded-c/">static analysis of the C code</a> in the same pipeline: static analysis finds defects without running the code, HIL finds the ones that only appear when it runs on the target.</li>
  <li><strong>Serialise access.</strong> One bench means one job at a time. Configure the runner for a single concurrent job, and make the test session start with a power cycle so a crashed previous run cannot leave the DUT in a strange state.</li>
</ul>

<h2>The security and compliance angle</h2>

<p>HIL is usually justified on functional-safety and cost grounds, but the same bench is one of the most practical places to run security tests, and for products sold in the EU those tests are now a legal obligation.</p>

<p><a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a>, the Cyber Resilience Act, lists vulnerability-handling requirements in Annex I, Part II. Point (3) requires manufacturers to "apply effective and regular tests and reviews of the security of the product with digital elements". Part I, point (2)(j) requires products to be "designed, developed and produced to limit attack surfaces, including external interfaces". The regulation does not prescribe HIL, but a bench that already drives the device's external interfaces from a script is the obvious place to test them regularly, on every release candidate, with a report as evidence. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA guide for embedded engineers</a> maps the rest of Annex I onto firmware work.</p>

<p>For teams working to IEC 62443, the secure development lifecycle standard IEC 62443-4-1 groups this work under Practice 5, "Security verification and validation testing". Its requirements are titled SVV-1 "Security requirements testing", SVV-2 "Threat mitigation testing", SVV-3 "Vulnerability testing" and SVV-4 "Penetration testing" (titles as listed in <a href="http://bugatti.projects.cybersecurity-research.be/assets/events/2025_05_15%20Kickoff/IndustryEvent/3.%20Security%20Testing%20for%20Compliance%20(V.%20Naessens).pdf">KU Leuven's BUGATTI project slides</a>; the normative text is in the paid standard). How those practices map to device firmware, and to the component requirements in 62443-4-2, is covered in <a href="/posts/iec-62443-4-1-4-2-device-firmware/">IEC 62443-4-1 and 4-2 for device firmware teams</a>.</p>

<p>What this looks like on a bench:</p>

<ul>
  <li><strong>Fuzz the interfaces the plant model already drives.</strong> If the HIL rig simulates other nodes on a CAN bus, it can also send malformed, truncated, out-of-range and high-rate frames to the DUT while the motor runs. The pass criterion is not "no crash" but "no unsafe actuator state": the gate outputs stay under control and the watchdog and fault paths behave as specified. <a href="/posts/can-bus-security-weak-points/">CAN bus security weak points</a> covers which frame properties an attacker controls.</li>
  <li><strong>Test the fault path under attack, not just under physics.</strong> The overcurrent test above proves the hardware break works. A security test asks whether a crafted command can disable it: change a threshold through a calibration message, or reach the debug command that writes TIMx_BDTR. If LOCK level 1 is set at boot as AN4277 recommends, those writes have no effect until reset, and the test should prove it.</li>
  <li><strong>Check debug interfaces on production images.</strong> The same OpenOCD setup that flashes development builds should be refused what your production lock policy forbids, whether that is reading flash or attaching at all. A HIL test that asserts the refusal turns a configuration item into a regression test; <a href="/posts/reading-jtag-output-locked-out/">reading JTAG output when you are locked out</a> shows what those refusals look like in OpenOCD's output.</li>
  <li><strong>Keep the threat model and the test list in step.</strong> SVV-2 is about testing the mitigations your threat model named. Each mitigation in a STRIDE threat model that involves device behaviour should have a test ID on the bench.</li>
</ul>

<h2>Getting a first HIL bench running</h2>

<ul>
  <li><strong>Start with one requirement that is dangerous to test on real hardware.</strong> Overcurrent, overtemperature, loss of a safety sensor. One automated test of a safety cutoff is worth more than a large suite of happy-path checks.</li>
  <li><strong>Make flashing scripted and verified from day one.</strong> <code>program ... verify reset exit</code> in a session fixture, so a test can never run against a stale image.</li>
  <li><strong>Decide where time is measured before writing the first deadline assertion.</strong> If the I/O hardware cannot timestamp edges, add a logic analyzer with a scriptable API before adding timing tests.</li>
  <li><strong>Instrument the plant model.</strong> Record step time and overruns with every run, and fail the run if the model missed deadlines: a test result from an overrunning model is not evidence.</li>
  <li><strong>Treat the bench as production infrastructure.</strong> Version the plant model, the bench wrapper and the wiring diagram with the firmware. A test suite that depends on an undocumented jumper is not repeatable.</li>
  <li><strong>Add security tests to the same suite.</strong> Interface fuzzing and debug-lockout checks run on the same bench, in the same CI job, and produce the same reports that the CRA's "regular tests" obligation asks for.</li>
</ul>
`;
