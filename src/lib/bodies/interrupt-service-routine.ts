// v3.C — fundamentals: interrupt service routine (ISR).
// Primary keyword: "what is an interrupt service routine". Secondaries: "isr", "interrupt handler".
// Sources fetched 2027-01-01: Arm Cortex-M4 Devices Generic User Guide (ARM DUI 0553A) §2.3
// exception model, §2.4 fault handling, §2.2.7 synchronization primitives, §4.2.7–4.2.10 NVIC,
// Table 4-18 priority grouping, Tables 3-2/3-3 CMSIS intrinsics; Arm Armv8-M Exception Model
// User Guide (107706_0100_01_en) §2.3, §2.7 EXC_RETURN, NVIC ITNS, AIRCR PRIS/BFHFNMINS, BASEPRI;
// Armv7-M Architecture Reference Manual (DDI 0403D) §A3.5.3 atomicity; Keil/Arm support article
// 3928 "Cortex-M3/M4 interrupts happening twice?"; TI CC1311P3 errata SWRZ118 CPU_01 (Arm erratum
// 838869); ISO/IEC 9899:201x draft N1570 §5.1.2.3p5.
// C examples compiled with gcc 12.2 -Wall -Wextra -std=c11 against host stubs for the device
// header and CMSIS intrinsics; no warnings.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "interrupt-service-routine",
  title: "What Is an Interrupt Service Routine? ISRs on Cortex-M",
  excerpt:
    "How an ISR is entered on Arm Cortex-M: vector table, NVIC priorities, stacking, EXC_RETURN, tail-chaining, plus the ISR bugs that fire twice or tear data.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "What is the difference between an ISR and an interrupt handler?",
      a: "In everyday use they mean the same thing: the function the processor runs when an interrupt is taken. Arm's Cortex-M documentation is more precise. It uses exception handler as the umbrella term and reserves interrupt service routine for the handlers of IRQ exceptions signalled by peripherals; HardFault, MemManage, BusFault and UsageFault are handled by fault handlers, and NMI, SVCall, PendSV and SysTick by system handlers.",
    },
    {
      q: "Why does my ISR run twice for one event?",
      a: "Usually the peripheral's interrupt request is still asserted when the handler returns. For a level-sensitive interrupt, the Cortex-M NVIC samples the line on exception return and makes the interrupt pending again if it is still high. Clearing the flag as the last instruction is a common cause: on parts with a system-level write buffer the clear may not have reached the peripheral yet. Clear the flag early and make sure another memory write follows it before the handler returns.",
    },
    {
      q: "Can I call printf or malloc from an ISR?",
      a: "Avoid it. Both can take a long and variable time, and most implementations are not re-entrant, so an interrupt that arrives while main code is inside the same function can corrupt its state. The usual pattern is to copy the data into a ring buffer or set a flag in the ISR and do the formatting or allocation in the main loop or a task.",
    },
    {
      q: "Can an ISR take arguments or return a value?",
      a: "No. The vector table holds only the handler's start address, and the hardware passes no arguments and ignores any result. On Cortex-M a handler is a plain void function with no parameters whose name matches the entry in the startup code's vector table. Data reaches it through peripheral registers and shared variables.",
    },
    {
      q: "Is volatile enough for variables shared with an ISR?",
      a: "Only for single reads or writes of a size the processor does atomically. volatile stops the compiler caching or removing accesses; it does not make a 64-bit read or a read-modify-write such as count++ indivisible. The C standard guarantees defined values across an asynchronous interruption only for lock-free atomic objects and volatile sig_atomic_t. Use C11 atomics or a short interrupt-masked section for anything else.",
    },
    {
      q: "What happens if two interrupts have the same priority?",
      a: "Neither preempts the other. On Cortex-M, an interrupt with the same group priority as the one being handled stays pending until the current handler finishes. If several are pending at once with equal group priority and subpriority, the one with the lowest IRQ number is taken first.",
    },
  ],
};

export const body = `
<p><strong>An interrupt service routine (ISR), also called an interrupt handler, is a function the processor runs automatically when a hardware event, such as a byte arriving on a UART, a timer overflow or a pin change, raises an interrupt.</strong> The processor suspends whatever code was running, saves enough state to resume it, jumps to the ISR through an address stored in a vector table, and returns to the interrupted code when the ISR finishes. Because it can run between any two instructions of the main program, an ISR has to be short, must not block, and has to share data with the rest of the firmware in ways that survive being interrupted halfway through.</p>

<p>This page uses Arm Cortex-M as the concrete case, because it is the most common microcontroller core and Arm documents its mechanism in detail. It covers how an ISR is reached, what the hardware saves, how priorities decide who preempts whom, the rules that keep ISRs correct, two worked examples and a failure case, and where interrupts and fault handlers touch device security.</p>

<h2>How Cortex-M gets from an interrupt to your ISR</h2>

<p>Arm's <a href="https://documentation-service.arm.com/static/5f2ac4ab60a93e65927bbdbf">Cortex-M4 Devices Generic User Guide</a> (ARM DUI 0553A, section 2.3) defines the pieces. Every exception, including every peripheral interrupt, is in one of four states: inactive, pending (waiting to be serviced), active (being serviced), or active and pending (being serviced with another request from the same source already waiting). An IRQ is "an exception signalled by a peripheral, or generated by a software request", and "all interrupts are asynchronous to instruction execution".</p>

<h3>The vector table</h3>

<p>The vector table holds the reset value of the stack pointer followed by the start address of every exception handler. The guide's Table 2-16 gives the layout:</p>

<table>
  <thead>
    <tr><th>Exception number</th><th>Exception</th><th>Priority</th><th>Vector offset</th></tr>
  </thead>
  <tbody>
    <tr><td>—</td><td>Initial SP value</td><td>—</td><td>0x00</td></tr>
    <tr><td>1</td><td>Reset</td><td>−3 (fixed)</td><td>0x04</td></tr>
    <tr><td>2</td><td>NMI</td><td>−2 (fixed)</td><td>0x08</td></tr>
    <tr><td>3</td><td>HardFault</td><td>−1 (fixed)</td><td>0x0C</td></tr>
    <tr><td>4–6</td><td>MemManage, BusFault, UsageFault</td><td>Configurable</td><td>0x10–0x18</td></tr>
    <tr><td>11</td><td>SVCall</td><td>Configurable</td><td>0x2C</td></tr>
    <tr><td>14</td><td>PendSV</td><td>Configurable</td><td>0x38</td></tr>
    <tr><td>15</td><td>SysTick</td><td>Configurable</td><td>0x3C</td></tr>
    <tr><td>16 + n</td><td>IRQn (peripheral interrupt n)</td><td>Configurable</td><td>0x40 + 4n</td></tr>
  </tbody>
</table>

<p>So the ISR for IRQ 5 is fetched from offset 0x40 + 4 × 5 = 0x54 (derived from the table). Two details from the same section cause real bugs: "the least-significant bit of each vector must be 1, indicating that the exception handler is Thumb code", and the table sits at address 0x00000000 on reset until privileged software writes the Vector Table Offset Register (VTOR) to move it. The guide's NVIC hints add that before relocating the table you must make sure the new one already has entries for the fault handlers, NMI and every enabled interrupt.</p>

<h3>The NVIC and priorities</h3>

<p>The Nested Vectored Interrupt Controller (NVIC) latches interrupt requests and decides which one the core takes. Each interrupt has an 8-bit priority field in the NVIC_IPR registers; "the lower the value, the greater the priority". Chips implement only some of those bits. Arm's <a href="https://documentation-service.arm.com/static/64c7832738511951cb7a246e">Armv8-M Exception Model User Guide</a> says the number of implemented bits is between three and eight on Armv7-M and Armv8-M Mainline, and only the top two bits on Armv6-M and Armv8-M Baseline. Unimplemented low-order bits read as zero and ignore writes, so on a part with 3 bits the usable priority values are 0x00, 0x20, 0x40 and so on.</p>

<p>Priority grouping splits each priority field into a <strong>group priority</strong>, which alone decides preemption, and a <strong>subpriority</strong>, which only orders pending interrupts with the same group priority. The split is set by the PRIGROUP field of the Application Interrupt and Reset Control Register (AIRCR); Table 4-18 of the generic user guide lists all eight settings, from PRIGROUP 0b000 (group bits [7:1]) to 0b111 (no group bits). Worked through for a part that implements 4 priority bits (bits [7:4]): PRIGROUP 0b011 puts the binary point between bits 4 and 3, so all four implemented bits are group priority, giving 16 preemption levels and no effective subpriority. That derivation is the reason many Cortex-M codebases set PRIGROUP so that every implemented bit is group priority: it removes the one setting that surprises people.</p>

<p>The rules that follow from the guide's sections 2.3.5 and 2.3.6:</p>

<ul>
  <li>A pending interrupt preempts the running handler only if its group priority is <em>higher</em> (numerically lower). Equal priority waits, whatever the exception number.</li>
  <li>Among pending interrupts with the same group priority and subpriority, the lowest IRQ number goes first.</li>
  <li>If software configures nothing, every configurable exception has priority 0, the highest configurable level, so nothing preempts anything.</li>
  <li>Reset, NMI and HardFault have fixed negative priorities and always outrank configurable ones.</li>
</ul>

<h3>Masking: PRIMASK, FAULTMASK and BASEPRI</h3>

<p>Three special registers stop exceptions being taken. PRIMASK "prevents activation of all exceptions with configurable priority". FAULTMASK prevents all exceptions except NMI. BASEPRI is the finer tool: when it is non-zero "the processor does not process any exception with a priority value greater than or equal to BASEPRI". On the 4-bit part above, writing BASEPRI = 0x50 blocks every interrupt at priority 0x50 and below while leaving 0x00–0x40 free to run. That is how an RTOS can protect its own data structures without delaying a motor-control interrupt it never touches. CMSIS provides <code>__get_PRIMASK</code>, <code>__set_PRIMASK</code>, <code>__get_BASEPRI</code>, <code>__set_BASEPRI</code>, <code>__disable_irq</code> and <code>__enable_irq</code> (guide Tables 3-2 and 3-3).</p>

<p>Disabling an interrupt in the NVIC and masking it are not the same as clearing it. The guide notes that an interrupt "can enter pending state even if it is disabled"; disabling only stops the processor taking it. Re-enabling a source that fired while disabled takes it immediately unless you clear its pending bit first.</p>

<h2>What the hardware saves: stacking and EXC_RETURN</h2>

<p>On entry, unless the exception is tail-chained or late-arriving, the processor pushes an eight-word <strong>stack frame</strong> onto the current stack: R0, R1, R2, R3, R12, LR, the return address (PC) and xPSR, with R0 at the lowest address. On a Cortex-M4 with floating-point context active, S0–S15 and FPSCR are added above them (guide section 2.3.7, Figure 2-3). In parallel with the stacking, the core fetches the handler address from the vector table.</p>

<p>The Armv8-M guide explains why those particular registers: they are the caller-saved registers of the Arm procedure call standard. Saving them in hardware means "any regular C function can be used as an exception handler"; if the handler uses R4–R11, the compiler saves those itself, exactly as it would in any function. No assembler wrapper is needed.</p>

<p>Instead of a normal return address, the core writes a special value, <strong>EXC_RETURN</strong>, into LR. When the handler returns by loading that value into the PC (with <code>BX LR</code>, a <code>POP</code> that includes PC, or an <code>LDR</code> to PC), the processor recognises it and performs the exception return, restoring the stacked registers. Values from the Cortex-M4 guide's Table 2-17:</p>

<table>
  <thead>
    <tr><th>EXC_RETURN</th><th>Returns to</th><th>Frame</th><th>Stack after return</th></tr>
  </thead>
  <tbody>
    <tr><td>0xFFFFFFF1</td><td>Handler mode</td><td>No FP state</td><td>MSP</td></tr>
    <tr><td>0xFFFFFFF9</td><td>Thread mode</td><td>No FP state</td><td>MSP</td></tr>
    <tr><td>0xFFFFFFFD</td><td>Thread mode</td><td>No FP state</td><td>PSP</td></tr>
    <tr><td>0xFFFFFFE1</td><td>Handler mode</td><td>FP state</td><td>MSP</td></tr>
    <tr><td>0xFFFFFFE9</td><td>Thread mode</td><td>FP state</td><td>MSP</td></tr>
    <tr><td>0xFFFFFFED</td><td>Thread mode</td><td>FP state</td><td>PSP</td></tr>
  </tbody>
</table>

<p>In the Armv8-M bit-field definition the same value carries more: bit 2 (SPSEL) records which stack pointer the interrupted code used, bit 3 whether it was Thread or Handler mode, bit 4 whether the frame is standard or extended with floating-point, and, with the Security Extension, bit 6 (S) whether the frame is on the Secure stack and bit 0 (ES) which security state is handling the exception. A fault handler that wants to inspect the interrupted code's stack frame reads bit 2 to decide whether to look at MSP or PSP.</p>

<h2>Preemption, tail-chaining and late arrival</h2>

<p>Section 2.3.7 of the generic user guide defines the three optimisations that make Cortex-M interrupt handling cheaper than the naive save-handle-restore sequence:</p>

<ul>
  <li><strong>Preemption (nesting).</strong> A higher-priority exception arriving while a handler runs interrupts that handler. Both are then active, and a second frame is stacked.</li>
  <li><strong>Tail-chaining.</strong> "On completion of an exception handler, if there is a pending exception that meets the requirements for exception entry, the stack pop is skipped and control transfers to the new exception handler." Two back-to-back interrupts cost one stacking and one unstacking, not two of each.</li>
  <li><strong>Late arrival.</strong> If a higher-priority exception arrives while the processor is still stacking for a lower-priority one, it switches to the higher-priority handler and keeps stacking, because "the state saved is the same for both exceptions". It can accept a late arrival "until the first instruction of the exception handler of the original exception enters the execute stage". The original exception stays pending and is tail-chained afterwards.</li>
</ul>

<p>The Armv8-M guide adds one more latency detail: multi-register loads and stores (LDM, STM, PUSH, POP) do not have to finish before an interrupt is taken. They record their progress in the ICI bits of the stacked xPSR and resume after the handler. Arm's <a href="https://developer.arm.com/documentation/ddi0403/latest/">Armv7-M Architecture Reference Manual</a> (DDI 0403, section A3.5.3) notes the flip side: such instructions may instead be abandoned and restarted, so some memory accesses can be repeated, and they are "not suitable for use for writes to memory for the purpose of software synchronization".</p>

<h2>Rules for writing an ISR that stays correct</h2>

<h3>Keep it short and defer the work</h3>

<p>While an ISR runs, every interrupt at the same or lower group priority waits. A handler that formats a log line or parses a packet adds its whole run time to the latency of everything below it. The ISR should do only what cannot wait: read the data before the hardware overwrites it, clear the request, and hand off to main-loop or task code through a flag, a queue or a <a href="/posts/ring-buffer-embedded-c/">ring buffer</a>.</p>

<h3>Never block</h3>

<p>No busy-waiting on another peripheral, no waiting for a mutex, no calls that might sleep. If the ISR waits for something that main code must do, and main code cannot run until the ISR returns, the system hangs.</p>

<h3>Clear the request, early, and make sure it lands</h3>

<p>Most peripheral interrupts are level-sensitive: the peripheral holds its request line asserted until software clears the cause. The generic user guide (section 4.2.9) states what happens if you forget or clear it too late: "if the signal is not deasserted before the processor returns from the ISR, the interrupt becomes pending again, and the processor must execute its ISR again." On return, the NVIC samples the line, and if it is still asserted the interrupt goes back to pending, "which might cause the processor to immediately re-enter the ISR".</p>

<p>Clearing the flag as the last line of the ISR is not always enough. Arm's Keil support article <a href="https://www.keil.com/support/docs/3928.htm">"Cortex-M3/M4 interrupts happening twice?"</a> describes devices that add a system-level write buffer outside the core: the core cannot see that buffer, so "the write to clear the interrupt may not complete before interrupt triggers a second time". A DSB waits only for the core's internal buffer. The article's fix is to perform another memory write after the clear and before exiting the ISR. The simplest way to get that for free is to clear the flag first and do the rest of the handler's work afterwards. Separately, Arm erratum 838869, as listed in TI's <a href="https://www.ti.com/document-viewer/lit/html/SWRZ118/GUID-E52E9FEA-4CAD-40D9-9FF6-759A610FAFA4">CC1311P3 errata (CPU_01)</a>, can make a handler run twice when a store immediately precedes the exception return on systems with multi-wait-state writeable memory; the recommended workaround is a DSB between the store and the return. Check your part's errata sheet for whether it applies.</p>

<h3>Share data in ways that survive interruption</h3>

<p>The C standard's rule for asynchronous interruption is blunt. <a href="https://www.open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf">N1570</a> section 5.1.2.3 paragraph 5, written for signal handlers and the closest thing C has to an ISR model, says that when execution is interrupted, "the values of objects that are neither lock-free atomic objects nor of type volatile sig_atomic_t are unspecified". In practice that means:</p>

<ul>
  <li>Mark every variable written in an ISR and read outside it (or the reverse) <a href="/posts/volatile-keyword-in-c/">volatile</a> or atomic, so the compiler does not keep a stale copy in a register or delete a polling loop.</li>
  <li><code>volatile</code> does not make access indivisible. The Armv7-M Architecture Reference Manual (section A3.5.3) guarantees single-copy atomicity only for byte accesses, halfword accesses to halfword-aligned addresses, and word accesses to word-aligned addresses. A 64-bit load is a sequence of word accesses, and "a subsequence of two or more word accesses from the sequence might not exhibit single-copy atomicity".</li>
  <li>Read-modify-write sequences like <code>count++</code> or <code>flags |= BIT</code> are a load, a change and a store. An interrupt between the load and the store loses the ISR's update.</li>
  <li>For those cases use C11 <code>&lt;stdatomic.h&gt;</code> or mask interrupts around the access. The hardware primitive underneath lock-free read-modify-write on Cortex-M4 is the LDREX/STREX exclusive pair (generic user guide section 2.2.7): the store fails and the sequence is retried if anything intervened, and taking an exception clears the exclusive monitor, which is what makes that retry correct when the intervening thing is an ISR.</li>
</ul>

<h2>Worked example 1: a timer ISR that sets a flag</h2>

<p>The smallest useful ISR acknowledges the hardware and tells the main loop something happened. The register names here are a generic timer with a write-1-to-clear status register; use the names and clearing method from your device's reference manual, because some peripherals clear on write-1, some on write-0 and some on read.</p>

<pre><code>static volatile bool tick_flag;      /* set by ISR, cleared by main loop */

void TIMER0_IRQHandler(void)
{
    if (TIMER0-&gt;INTSTAT &amp; TIMER_INT_UPDATE) {
        TIMER0-&gt;INTCLR = TIMER_INT_UPDATE;   /* clear first: write-1-to-clear   */
        tick_flag = true;                    /* defer the real work; this store
                                                also follows the clear         */
    }
}</code></pre>

<p>Three things make it correct. The function name matches the vector table entry in the startup file, which is the only way the core finds it. The request is cleared first, and the store to <code>tick_flag</code> after it is the extra write the Keil article calls for, so the clear has reached the timer before the exception return samples the line. And the work is deferred: the main loop checks <code>tick_flag</code>, clears it, and does whatever the tick means. A single <code>bool</code> is one byte, so the ISR's store and the main loop's load are each atomic; the main loop clearing the flag after reading it can still miss a second tick that arrives in between, which is fine for a "something happened" signal and wrong for counting. Count with an atomic counter instead.</p>

<h2>Worked example 2: a UART receive ISR feeding a ring buffer</h2>

<p>A receive ISR has a harder job: every byte must be read before the next one overwrites the data register. Hand-off goes through a single-producer, single-consumer ring buffer. The ISR only ever writes <code>rx_head</code> and main code only ever writes <code>rx_tail</code>, so no lock is needed as long as each index is read and written atomically and the byte is stored before the index that publishes it.</p>

<pre><code>#include &lt;stdatomic.h&gt;
#include &lt;stdbool.h&gt;
#include &lt;stdint.h&gt;

#define RX_SIZE 256u                          /* must be a power of two */
_Static_assert((RX_SIZE &amp; (RX_SIZE - 1u)) == 0u, "RX_SIZE must be a power of two");
_Static_assert(ATOMIC_INT_LOCK_FREE == 2, "need lock-free atomic unsigned int");

static uint8_t     rx_buf[RX_SIZE];
static atomic_uint rx_head;                   /* written only by the ISR    */
static atomic_uint rx_tail;                   /* written only by main code  */
static atomic_uint rx_overruns;               /* bytes dropped: buffer full */

static inline void rx_put(uint8_t byte)       /* ISR context only */
{
    unsigned head = atomic_load_explicit(&amp;rx_head, memory_order_relaxed);
    unsigned tail = atomic_load_explicit(&amp;rx_tail, memory_order_acquire);
    if (head - tail &lt; RX_SIZE) {
        rx_buf[head % RX_SIZE] = byte;
        atomic_store_explicit(&amp;rx_head, head + 1u, memory_order_release);
    } else {
        atomic_fetch_add_explicit(&amp;rx_overruns, 1u, memory_order_relaxed);
    }
}

void UART0_IRQHandler(void)
{
    /* Drain every byte the FIFO holds; reading DR clears RXNE on this UART. */
    while (UART0-&gt;SR &amp; UART_SR_RXNE)
        rx_put((uint8_t)UART0-&gt;DR);
}

bool rx_get(uint8_t *out)                     /* main loop only */
{
    unsigned tail = atomic_load_explicit(&amp;rx_tail, memory_order_relaxed);
    unsigned head = atomic_load_explicit(&amp;rx_head, memory_order_acquire);
    if (head == tail)
        return false;
    *out = rx_buf[tail % RX_SIZE];
    atomic_store_explicit(&amp;rx_tail, tail + 1u, memory_order_release);
    return true;
}</code></pre>

<p>The indices run freely and wrap at <code>UINT_MAX</code>; because unsigned subtraction is modular, <code>head - tail</code> is always the fill level, and the power-of-two size keeps <code>% RX_SIZE</code> consistent across the wrap. The release store of <code>rx_head</code> guarantees the byte is in <code>rx_buf</code> before main code can see the new index. The <code>_Static_assert</code> on <code>ATOMIC_INT_LOCK_FREE</code> checks the N1570 condition above at compile time: only lock-free atomics are safe to touch from an interrupt. When the buffer is full the ISR drops the byte and counts it rather than blocking, which turns a silent data loss into a number you can log. The <a href="/posts/uart-explained/">UART frame and baud-rate page</a> covers what those bytes look like on the wire.</p>

<h2>Failure case: a 64-bit tick counter that tears</h2>

<p>A common pattern is a millisecond tick counter widened to 64 bits so it never wraps:</p>

<pre><code>static volatile uint64_t ticks;          /* incremented in SysTick_Handler */

void SysTick_Handler(void)
{
    ticks++;
}

uint64_t ticks_now_broken(void)
{
    return ticks;                        /* two 32-bit reads: can tear */
}</code></pre>

<p>On a 32-bit Cortex-M the read of <code>ticks</code> is two word accesses, and by section A3.5.3 of the Armv7-M manual the pair is not single-copy atomic. Walk it through with the counter at 0x0000_0000_FFFF_FFFF. Main code reads the low word, 0xFFFFFFFF. SysTick fires between the two loads and increments the counter to 0x0000_0001_0000_0000. Main code reads the high word, now 0x00000001, and returns 0x0000_0001_FFFF_FFFF: about 4.29 billion ticks in the future (2<sup>32</sup> − 1 too high, derived from the values above). Any timeout computed from that value expires at once or never, depending on which way the comparison goes. The bug needs the interrupt to land in a one-instruction window at a 32-bit rollover, which at 1 kHz is once every 2<sup>32</sup> ms, about 49.7 days of uptime (derived), so it passes every bench test.</p>

<p><code>volatile</code> is present and does not help. The fix is to make the read indivisible:</p>

<pre><code>uint64_t ticks_now(void)
{
    uint32_t primask = __get_PRIMASK();  /* remember whether IRQs were masked */
    __disable_irq();
    uint64_t t = ticks;
    __set_PRIMASK(primask);              /* restore, don't blindly re-enable  */
    return t;
}</code></pre>

<p>Saving and restoring PRIMASK instead of calling <code>__enable_irq()</code> makes the function safe to call from code that already had interrupts masked. The masked window is two loads long. On a part with an RTOS, raising BASEPRI instead of setting PRIMASK keeps higher-priority interrupts live during the read.</p>

<h2>Fault handlers, HardFault and security</h2>

<p>Faults use the same exception machinery. The Cortex-M4 guide (section 2.4) lists what raises them: bus errors on instruction fetch, vector-table reads and data accesses, undefined instructions, execute-never violations, MPU violations and invalid EXC_RETURN values. MemManage, BusFault and UsageFault have configurable priorities, but a fault escalates to HardFault when its handler is disabled, when a handler faults at the same or lower priority, or when an exception handler causes a fault it cannot preempt. A fault inside the NMI or HardFault handler puts the processor in <strong>lockup</strong>: it executes nothing until reset, an NMI, or a debugger halt.</p>

<p>Because the stack frame layout is fixed, a HardFault handler can recover the faulting program counter. A short assembly stub tests bit 2 of EXC_RETURN to pick MSP or PSP and passes that stack pointer to a C function:</p>

<pre><code>typedef struct {
    uint32_t r0, r1, r2, r3, r12, lr, pc, xpsr;   /* lowest address first */
} exc_frame_t;

typedef struct {
    uint32_t magic, pc, lr, xpsr;
} fault_record_t;

/* Placed in a RAM section your startup code does not zero. */
fault_record_t fault_record;

void hardfault_c(const exc_frame_t *frame)
{
    fault_record.pc    = frame-&gt;pc;     /* instruction that faulted (or next) */
    fault_record.lr    = frame-&gt;lr;
    fault_record.xpsr  = frame-&gt;xpsr;
    fault_record.magic = 0xFA17C0DEu;   /* marks the record valid after reset */
    NVIC_SystemReset();                 /* do not try to resume */
}</code></pre>

<p>The security-relevant choice is what the handler does next. Three points:</p>

<ul>
  <li><strong>Fail closed.</strong> Resetting is safer than returning. A handler that skips the faulting instruction and continues turns a crash into an unpredictable state, which is exactly what <a href="/posts/voltage-glitching-side-channel-attacks/">voltage-glitching attacks</a> try to induce around signature checks and debug-lock reads. The fault handler is part of the fault-injection countermeasure design, not an afterthought.</li>
  <li><strong>Do not dump state to an open port.</strong> A HardFault handler that prints registers and stack memory over a debug UART in production hands an attacker memory contents on demand. Store a small record for the next boot and report it through your authenticated telemetry instead.</li>
  <li><strong>Protect the vector table.</strong> Whoever can write the vector table, or VTOR, decides which code runs on the next interrupt. Keep it in flash covered by <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot</a>, and set VTOR once during start-up.</li>
</ul>

<h3>Interrupts under TrustZone-M</h3>

<p>On Armv8-M parts with the Security Extension, every interrupt belongs to a security state. The Armv8-M Exception Model guide documents the controls: the NVIC's Interrupt Target Non-secure registers (ITNS) set each interrupt to Secure (0) or Non-secure (1); setting AIRCR.PRIS deprioritises Non-secure exceptions; and AIRCR.BFHFNMINS governs how BusFault, HardFault and NMI are handled across the two states. EXC_RETURN's S and ES bits record which stack the frame is on and which state handles the exception, and its DCRS bit records whether callee-saved registers were stacked too. Leaving a Secure peripheral's interrupt targeted at the Non-secure side, or leaving ITNS at defaults nobody reviewed, is a configuration bug with security consequences. How the Secure/Non-secure split is set up and what TF-M does with it is covered in <a href="/posts/trustzone-m-tf-m-firmware/">TrustZone-M and TF-M for firmware engineers</a>.</p>

<h2>ISR checklist</h2>

<ul>
  <li>Handler name matches the vector table entry, and every vector has bit 0 set (Thumb).</li>
  <li>Priorities set explicitly for every enabled interrupt, with PRIGROUP chosen deliberately; nothing left at the default 0 by accident.</li>
  <li>Interrupt cause cleared early, with at least one more memory write after it before returning; errata sheet checked for 838869 and write-buffer notes.</li>
  <li>Pending bit cleared before enabling a source that may have fired while disabled.</li>
  <li>No blocking calls, no heap, no printf; work deferred through flags, queues or ring buffers.</li>
  <li>Every shared variable is volatile or atomic; anything wider than 32 bits, and every read-modify-write, is atomic or read inside a masked section that restores the previous mask.</li>
  <li>Fault handlers record and reset; no register dumps on production debug ports.</li>
</ul>
`;
