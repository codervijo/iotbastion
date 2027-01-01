// v3.C — fundamentals: the volatile keyword in C.
// Primary keyword: "volatile keyword in c". Secondaries: "volatile in c".
// Sources fetched 2027-01-01: ISO/IEC 9899:201x committee draft N1570 (§5.1.2.3,
// §5.1.2.4, §6.7.3 and footnotes 133-134, §7.13.2.1, §7.17.3, Annex K.2 and
// K.3.7.4.1); GCC manual "When is a Volatile Object Accessed?"; SEI CERT C CON02-C and
// MSC06-C; Arm CMSIS-Core 6 peripheral-access docs, core_cm4.h, cmsis_gcc.h and
// cmsis_gcc_m.h; Arm DAI 0321A (AN321) "Cortex-M Programming Guide to Memory Barrier
// Instructions"; explicit_bzero(3) man page.
// Code examples compiled 2027-01-01 with gcc 12.2.0 (-Wall -Wextra -std=c11 -O2, x86-64)
// and, for the Cortex-M4 listings, clang 22.1.8 via zig cc 0.17.1
// (-target thumb-freestanding-eabi -mcpu=cortex_m4 -O2).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "volatile-keyword-in-c",
  title: "The volatile Keyword in C: What It Does and Doesn't Do",
  excerpt:
    "What volatile guarantees under the C standard, its three real embedded uses, why it is not atomic or a barrier, and how it interacts with wiping keys.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Does volatile make a variable thread-safe or atomic?",
      a: "No. SEI CERT C rule CON02-C says volatile lacks guarantees of atomicity, visibility and ordering between threads, and that compilers may reorder volatile accesses relative to other memory. A volatile increment is still a separate read and write. Use _Atomic, a mutex, or disabled interrupts when two contexts update the same data.",
    },
    {
      q: "Why does my code work at -O0 but hang at -O2?",
      a: "Usually a variable changed by an interrupt or by hardware is not declared volatile. At -O2 the compiler proves nothing in the loop changes it, reads it once and turns the loop into an unconditional jump. Declaring the variable volatile forces a fresh load on every iteration.",
    },
    {
      q: "What is the difference between volatile uint32_t *p and uint32_t * volatile p?",
      a: "In volatile uint32_t *p the pointed-to object is volatile, which is what you want for a hardware register. In uint32_t * volatile p the pointer variable itself is volatile, which only matters if something outside the program can change where it points. A register pointer that could itself change would be volatile uint32_t * volatile.",
    },
    {
      q: "Can a variable be both const and volatile?",
      a: "Yes. The C standard's own example is extern const volatile int real_time_clock, which may be changed by hardware but cannot be assigned to by the program. CMSIS's __I and __IM qualifiers expand to volatile const for read-only registers in C.",
    },
    {
      q: "If I use _Atomic, do I still need volatile for a flag shared with an ISR?",
      a: "Generally no: an _Atomic flag with release/acquire operations is indivisible and also orders the surrounding data, which volatile does not. volatile remains the tool for memory-mapped registers. Check that the atomic type is lock-free on your core before using it from an interrupt.",
    },
    {
      q: "Does volatile stop the compiler deleting a memset that wipes a key?",
      a: "Only if the wiping writes go through a volatile lvalue, and CERT MSC06-C warns even that may not work on every implementation. Prefer a function the toolchain guarantees: C23 memset_explicit, C11 Annex K memset_s where provided, or explicit_bzero in glibc 2.25 and later and some BSDs.",
    },
  ],
};

export const body = `
<p><strong>The <code>volatile</code> keyword in C tells the compiler that an object may change, or that accessing it may have effects, in ways the compiler cannot see, so every read and write in the source must actually happen, in the order the abstract machine specifies.</strong> The compiler may not cache a volatile variable in a register, merge two reads into one, or delete a write it thinks is unused. In embedded code it has three legitimate jobs: memory-mapped peripheral registers, variables shared with an interrupt handler, and local variables that must survive a <code>longjmp</code>. It does <em>not</em> make an access atomic, does not order surrounding non-volatile memory, and is not a memory barrier.</p>

<p>Most bugs involving <code>volatile in C</code> come from one of those last three points, so this page spends as much time on what the qualifier does not do as on what it does.</p>

<h2>What the C standard actually says</h2>

<p>The rules are short. In the C11 committee draft <a href="https://www.open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf">N1570</a>, §5.1.2.3 paragraph 2 lists "accessing a volatile object" among the <em>side effects</em> — changes in the state of the execution environment — alongside modifying an object or a file. Paragraph 4 is the licence to optimise: an implementation "need not evaluate part of an expression if it can deduce that its value is not used and that no needed side effects are produced", and accessing a volatile object is explicitly one of the side effects it must keep. Paragraph 6 then makes volatile part of the program's <em>observable behaviour</em>: "Accesses to volatile objects are evaluated strictly according to the rules of the abstract machine."</p>

<p>§6.7.3 paragraph 7 defines the qualifier itself:</p>

<blockquote>An object that has volatile-qualified type may be modified in ways unknown to the implementation or have other unknown side effects. Therefore any expression referring to such an object shall be evaluated strictly according to the rules of the abstract machine ... What constitutes an access to an object that has volatile-qualified type is implementation-defined.</blockquote>

<p>Footnote 134 names the intended uses: "an object corresponding to a memory-mapped input/output port or an object accessed by an asynchronously interrupting function", adding that actions on such objects "shall not be 'optimized out' by an implementation or reordered except as permitted by the rules for evaluating expressions." Paragraph 6 of the same section makes it undefined behaviour to refer to a volatile-defined object through a non-volatile lvalue, and footnote 133 extends that to objects "at a memory-mapped input/output address" that the program never defines — which is exactly what a peripheral register is. Casting the <code>volatile</code> away from a register pointer is not a style issue; it is undefined.</p>

<p>Two consequences fall straight out of that text:</p>

<ul>
  <li><strong>Volatile constrains the compiler, not the CPU or the bus.</strong> The standard describes an abstract machine. It says nothing about write buffers, caches or other bus masters.</li>
  <li><strong>"What is an access" is up to your compiler.</strong> GCC documents its answer in <a href="https://gcc.gnu.org/onlinedocs/gcc/Volatiles.html">"When is a Volatile Object Accessed?"</a>; the details below matter when you write register code.</li>
</ul>

<h3>GCC's rules for volatile accesses</h3>

<p>The GCC manual adds several points that the standard leaves open:</p>

<ul>
  <li>A scalar volatile object is read when it is accessed in a void context, so <code>*src;</code> on its own is a real load. That is the portable way to do a dummy read, for example to clear a status flag that clears on read.</li>
  <li>After an assignment, "the volatile object is not reread", even in <code>obj = vobj = something;</code>. If you need to read back what the hardware latched, use a separate statement.</li>
  <li>Volatile accesses may not be moved across a sequence point, but "Accesses to non-volatile objects are not ordered with respect to volatile accesses", and "You cannot use a volatile object as a memory barrier to order a sequence of writes to non-volatile memory."</li>
  <li>"volatile bit-fields may be implicitly read when written to, or when adjacent bit-fields are accessed", and GCC's advice is that "it is unwise to use volatile bit-fields to access hardware." Use masks and shifts on a full-width register instead.</li>
</ul>

<h2>Use 1: memory-mapped peripheral registers</h2>

<p>A peripheral register is an address where reads return hardware state and writes cause hardware actions. The compiler cannot know that reading a status register twice can return two different values, or that writing the same value to a data register twice transmits two bytes. Without <code>volatile</code> it is entitled to treat both as redundant.</p>

<p>Arm's CMSIS-Core headers, which most Cortex-M vendor headers build on, encode this in a set of qualifier macros. From <a href="https://github.com/ARM-software/CMSIS_6/blob/main/CMSIS/Core/Include/core_cm4.h">core_cm4.h</a> in CMSIS 6:</p>

<pre><code class="language-c">#ifdef __cplusplus
  #define   __I     volatile             /*!&lt; Defines 'read only' permissions */
#else
  #define   __I     volatile const       /*!&lt; Defines 'read only' permissions */
#endif
#define     __O     volatile             /*!&lt; Defines 'write only' permissions */
#define     __IO    volatile             /*!&lt; Defines 'read / write' permissions */

/* following defines should be used for structure members */
#define     __IM     volatile const      /*! Defines 'read only' structure member permissions */
#define     __OM     volatile            /*! Defines 'write only' structure member permissions */
#define     __IOM    volatile            /*! Defines 'read / write' structure member permissions */</code></pre>

<p>So <code>__IO</code> is nothing more than <code>volatile</code>, and <code>__I</code> is <code>volatile const</code> in C. The "write only" qualifier <code>__O</code> is also plain <code>volatile</code>: C has no write-only qualifier, so the macro is documentation. The <a href="https://arm-software.github.io/CMSIS_6/latest/Core/group__peripheral__gr.html">CMSIS peripheral-access documentation</a> notes that the <code>__IM</code>/<code>__OM</code>/<code>__IOM</code> forms for struct members were added in CMSIS-Core V4.20 for better C++ support, and shows the SysTick block as a struct of such members:</p>

<pre><code class="language-c">typedef struct
{
  __IOM uint32_t CTRL;  /* Offset: 0x000 (R/W) SysTick Control and Status Register */
  __IOM uint32_t LOAD;  /* Offset: 0x004 (R/W) SysTick Reload Value Register */
  __IOM uint32_t VAL;   /* Offset: 0x008 (R/W) SysTick Current Value Register */
  __IM  uint32_t CALIB; /* Offset: 0x00C (R/ ) SysTick Calibration Register */
} SysTick_Type;</code></pre>

<p>A pointer to that struct, placed at the block's base address, gives every member volatile semantics. The C standard's own example of the read-only case is <code>extern const volatile int real_time_clock;</code> — "modifiable by hardware, but cannot be assigned to, incremented, or decremented."</p>

<h3>Where the qualifier goes</h3>

<p><code>volatile uint32_t *reg</code> is a pointer to a volatile object: every <code>*reg</code> is a real access. <code>uint32_t * volatile reg</code> is a volatile pointer to an ordinary object, which is rarely what register code needs. Read declarations right to left and put <code>volatile</code> next to the thing the hardware changes.</p>

<h2>Use 2: variables shared with an interrupt handler</h2>

<p>An interrupt handler runs between two instructions of the main loop. From the compiler's point of view, nothing in the main loop calls it, so any variable it writes looks constant to the main loop. This is the classic <code>volatile</code> bug, and it only appears once optimisation is on.</p>

<h3>Worked example: the flag that never changes at -O2</h3>

<pre><code class="language-c">#include &lt;stdbool.h&gt;

bool data_ready;              /* set by the UART RX interrupt */

void uart_rx_isr(void)
{
    data_ready = true;
}

void wait_for_data(void)
{
    while (!data_ready) {
        /* spin */
    }
    data_ready = false;
}</code></pre>

<p>Compiled with gcc 12.2 at <code>-O2</code> (x86-64 output, trimmed), <code>wait_for_data</code> becomes:</p>

<pre><code>wait_for_data:
	cmpb	$0, data_ready(%rip)
	jne	.L7
.L6:
	jmp	.L6          ; infinite loop, flag never re-read
.L7:
	movb	$0, data_ready(%rip)
	ret</code></pre>

<p>The compiler read the flag once. If it was false, the function enters a jump-to-self that no interrupt can break. Changing the declaration to <code>volatile bool data_ready;</code> and recompiling gives:</p>

<pre><code>wait_for_data:
.L4:
	movzbl	data_ready(%rip), %eax
	testb	%al, %al
	je	.L4          ; reload and test on every iteration
	movb	$0, data_ready(%rip)
	ret</code></pre>

<p>That is the whole job of <code>volatile</code> here: force a load on every iteration. The same effect shows up as "works in debug, hangs in release", or as a delay loop that vanishes because its counter is never used.</p>

<p>The C standard's nearest rule is about signal handlers, not interrupts: §5.1.2.3 paragraph 5 says that when a handler interrupts the program, objects that are "neither lock-free atomic objects nor of type <code>volatile sig_atomic_t</code>" have unspecified values. Bare-metal ISRs sit outside the standard's model, but the same two tools — volatile or lock-free atomics — are what compilers honour.</p>

<h3>Failure case: the flag is volatile, the data is not</h3>

<p>A common pattern is an ISR that fills a buffer and then sets a volatile flag:</p>

<pre><code class="language-c">uint8_t rx_frame[64];          /* not volatile */
volatile bool frame_ready;

void rx_isr(void)
{
    /* ... copy bytes into rx_frame ... */
    frame_ready = true;
}</code></pre>

<p>GCC's manual is explicit that this ordering is not guaranteed: accesses to non-volatile objects "are not ordered with respect to volatile accesses", so the compiler may sink the last writes to <code>rx_frame</code> below the flag store. The manual's remedy is a compiler barrier, <code>asm volatile ("" : : : "memory");</code>, between the data writes and the flag. C11 gives a portable alternative: make the flag <code>_Atomic</code> and store it with <code>memory_order_release</code>, then load it with <code>memory_order_acquire</code>. §7.17.3 defines a release store and an acquire load, and that pair orders the plain data writes before the flag.</p>

<p>On the CPU side, Arm's <a href="https://documentation-service.arm.com/static/5efefb97dbdee951c1cd5aaf">AN321, Cortex-M Programming Guide to Memory Barrier Instructions</a>, states that "The use of DMB is rarely needed in Cortex-M processors because they do not reorder memory transactions", but that it is needed for DMA configuration, multi-core semaphores and mailboxes, and for code that will be reused on other Arm processors. On a single Cortex-M3 or M4 core with no DMA in the picture, the compiler is the only reorderer, so a compiler barrier or C11 release/acquire is enough. The ring buffer built on exactly this pattern is in <a href="/posts/ring-buffer-embedded-c/">ring buffers in embedded C</a>, and the handler side is covered in <a href="/posts/interrupt-service-routine/">interrupt service routines</a>.</p>

<h2>Use 3: locals that must survive setjmp/longjmp</h2>

<p>§7.13.2.1 paragraph 3 of N1570 says that after <code>longjmp</code>, local variables of the function that called <code>setjmp</code> "that do not have volatile-qualified type and have been changed between the setjmp invocation and longjmp call are indeterminate." In practice the variable may live in a register whose old value <code>setjmp</code> saved and <code>longjmp</code> restores.</p>

<pre><code class="language-c">#include &lt;setjmp.h&gt;
#include &lt;stdio.h&gt;

static jmp_buf recover;

void step(void);   /* may call longjmp(recover, 1) */

int run(void)
{
    int attempts = 0;

    if (setjmp(recover) != 0) {
        printf("gave up after %d attempts\\n", attempts);
        return -1;
    }
    while (attempts &lt; 10) {
        attempts++;
        step();
    }
    return 0;
}</code></pre>

<p>gcc 12.2 with <code>-Wall -Wextra -O2</code> warns: <code>variable 'attempts' might be clobbered by 'longjmp' or 'vfork' [-Wclobbered]</code>. Declaring it <code>volatile int attempts = 0;</code> removes the warning and makes the value defined. This pattern appears in bare-metal error recovery and in parsers that bail out of deep recursion; if your code uses <code>setjmp</code>, treat <code>-Wclobbered</code> as an error.</p>

<h2>What volatile does not do</h2>

<p>SEI CERT C recommendation <a href="https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/recommendations/concurrency-con/con02-c">CON02-C, "Do not use volatile as a synchronization primitive"</a>, lists three properties synchronisation needs — atomicity, visibility and ordering — and says volatile "lacks guarantees for any of these properties." It adds that a compiler "may legally reorder these reads and writes with respect to reads and writes to other memory locations", which alone "is sufficient to make volatile variables unsuitable for use as synchronization primitives."</p>

<ul>
  <li><strong>Not atomic.</strong> <code>x++</code> on a volatile is a read, an add and a write. An interrupt between the read and the write loses an update. Nothing in the standard stops a volatile object wider than one bus access — a 64-bit tick counter on a 32-bit core, say — being read in two parts, so a reader can see half an old value and half a new one.</li>
  <li><strong>Not ordered against ordinary memory.</strong> As above, GCC may move non-volatile accesses across volatile ones.</li>
  <li><strong>Not a hardware barrier.</strong> It emits no <code>DMB</code> or <code>DSB</code>. Arm AN321 describes DMB as ensuring "that all explicit data memory transfers before the DMB are completed before any subsequent explicit data memory transactions after the DMB starts", and DSB as ensuring they complete "before any instruction after the DSB is executed" — for example before <code>WFI</code> or <code>SEV</code>. CMSIS exposes these as <code>__DMB()</code> and <code>__DSB()</code>; <code>__DMB()</code> in <a href="https://github.com/ARM-software/CMSIS_6/blob/main/CMSIS/Core/Include/cmsis_gcc.h">cmsis_gcc.h</a> is <code>__ASM volatile ("dmb 0xF":::"memory")</code>, which is both a compiler barrier (the memory clobber) and a CPU barrier.</li>
</ul>

<h3>Failure case: read-modify-write on a volatile register</h3>

<p>Setting one bit of an output register looks like a single operation in C:</p>

<pre><code class="language-c">#include &lt;stdint.h&gt;

#define LED_PORT_OUT (*(volatile uint32_t *)0x40000014u)  /* illustrative address */

void led_on(void)
{
    LED_PORT_OUT |= (1u &lt;&lt; 5);
}</code></pre>

<p>For a Cortex-M4 (clang 22.1.8 via <code>zig cc</code>, <code>-mcpu=cortex_m4 -O2</code>) the body is three instructions:</p>

<pre><code>	ldr	r1, [r0]        ; read register
	orr	r1, r1, #32     ; set bit 5
	str	r1, [r0]        ; write register back</code></pre>

<p>If an interrupt fires between the <code>ldr</code> and the <code>str</code> and its handler changes a different bit of the same register, the <code>str</code> writes back the stale value and silently undoes the handler's change. <code>volatile</code> guarantees that the load and store both happen; it says nothing about what runs between them. Fixes, in order of preference:</p>

<ol>
  <li>If the peripheral has separate set and clear registers, write the bit mask there: a single store, no read.</li>
  <li>Mask interrupts around the update and restore the previous state, not unconditionally re-enable:</li>
</ol>

<pre><code class="language-c">uint32_t primask = __get_PRIMASK();   /* CMSIS: read current mask */
__disable_irq();                      /* CMSIS: cpsid i, with a memory clobber */
LED_PORT_OUT |= (1u &lt;&lt; 5);
__set_PRIMASK(primask);               /* restore, in case IRQs were already off */</code></pre>

<p>Both <code>__disable_irq()</code> (in <code>cmsis_gcc.h</code>) and <code>__set_PRIMASK()</code> (in <code>cmsis_gcc_m.h</code>) are inline asm with a <code>"memory"</code> clobber, so they also stop the compiler moving memory accesses across them. Race conditions like this are one of the categories that <a href="/posts/static-analysis-embedded-c/">static analysis of embedded C</a> can flag when it is told which functions run in interrupt context.</p>

<h2>volatile vs _Atomic</h2>

<p>C11 added <code>_Atomic</code> and <code>&lt;stdatomic.h&gt;</code>. They solve different problems and are not interchangeable.</p>

<table>
  <thead>
    <tr><th></th><th><code>volatile</code></th><th><code>_Atomic</code></th></tr>
  </thead>
  <tbody>
    <tr><td>Indivisible read-modify-write (<code>++</code>, <code>|=</code>)</td><td>No</td><td>Yes</td></tr>
    <tr><td>Orders surrounding non-atomic data</td><td>No (GCC manual)</td><td>Yes, with release/acquire or seq_cst (§7.17.3)</td></tr>
    <tr><td>Unsynchronised concurrent access is a data race (undefined behaviour)</td><td>Yes — volatile objects can still race (§5.1.2.4p25)</td><td>No — atomic accesses do not race</td></tr>
    <tr><td>Right tool for</td><td>Memory-mapped registers, <code>setjmp</code> locals, simple ISR flags</td><td>Counters, flags and indices shared between contexts</td></tr>
  </tbody>
</table>

<p>§5.1.2.4 paragraph 25 defines a data race as two conflicting actions in different threads, "at least one of which is not atomic", where neither happens before the other — volatile does not appear in that definition, so it does not prevent one. Before using atomics from an ISR, check <code>ATOMIC_INT_LOCK_FREE</code> and friends from <code>&lt;stdatomic.h&gt;</code>. §7.17.5 defines the values: 0 means the type is never lock-free, 1 sometimes, 2 always. The standard's own rule for asynchronous handlers (§5.1.2.3p5) only protects <em>lock-free</em> atomics, so that is the property to require. Look at the generated code too. For a Cortex-M0+ target, the same clang 22.1.8 freestanding build reported a maximum lock-free size of 0 bytes and emitted calls to <code>__atomic_load_4</code> and <code>__atomic_store_4</code> for 32-bit atomics, which the firmware then has to provide.</p>

<h2>The security angle: wiping secrets the compiler wants to delete</h2>

<p>The same "as-if" rule that lets the compiler delete a non-volatile polling loop lets it delete the <code>memset</code> that wipes a key. SEI CERT <a href="https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/recommendations/miscellaneous-msc/msc06-c">MSC06-C, "Beware of compiler optimizations"</a>, uses a password buffer as its example: because the buffer is not read after the clearing call, the optimiser may remove it.</p>

<h3>Worked example: the vanishing key wipe</h3>

<pre><code class="language-c">#define _DEFAULT_SOURCE
#include &lt;stdint.h&gt;
#include &lt;string.h&gt;

void derive_key(uint8_t key[32]);
void aes_encrypt(const uint8_t key[32], uint8_t block[16]);

void encrypt_block(uint8_t block[16])
{
    uint8_t key[32];
    derive_key(key);
    aes_encrypt(key, block);
    memset(key, 0, sizeof key);      /* dead store: key is never read again */
}

static void secure_zero(void *p, size_t n)
{
    volatile uint8_t *vp = (volatile uint8_t *)p;
    while (n--) {
        *vp++ = 0;
    }
}

void encrypt_block_volatile(uint8_t block[16])
{
    uint8_t key[32];
    derive_key(key);
    aes_encrypt(key, block);
    secure_zero(key, sizeof key);
}

void encrypt_block_bzero(uint8_t block[16])
{
    uint8_t key[32];
    derive_key(key);
    aes_encrypt(key, block);
    explicit_bzero(key, sizeof key);
}</code></pre>

<p>With gcc 12.2 at <code>-O2</code>, <code>encrypt_block</code> compiles to the two calls and a return: there is no <code>memset</code> and no store to <code>key</code> in the output. The 32 bytes of key material stay on the stack for whatever reads that memory next — a later stack overflow, a crash dump, or a debug probe. <code>encrypt_block_volatile</code> keeps a byte-store loop, because each store is through a volatile lvalue. <code>encrypt_block_bzero</code> keeps the call to <code>explicit_bzero</code>.</p>

<p>The mitigations, with their limits:</p>

<ul>
  <li><strong>C23 <code>memset_explicit()</code></strong> — which MSC06-C calls "the preferred solution" where the toolchain has it.</li>
  <li><strong>C11 Annex K <code>memset_s()</code></strong> — N1570 K.3.7.4.1 says that, "Unlike memset, any call to the memset_s function shall be evaluated strictly according to the rules of the abstract machine." Annex K is optional (K.2: it applies to an implementation that defines <code>__STDC_LIB_EXT1__</code>), and MSC06-C notes it "is not widely implemented."</li>
  <li><strong><code>explicit_bzero()</code></strong> — the <a href="https://man7.org/linux/man-pages/man3/explicit_bzero.3.html">man page</a> says calls to it "are never optimized away by the compiler"; it is a nonstandard extension in glibc 2.25 and later and some BSDs, so a bare-metal newlib build may not have it.</li>
  <li><strong>A volatile-pointer loop</strong> like <code>secure_zero</code> above — portable C99, but MSC06-C cautions that it "still might <em>not</em> work in some cases", and it is slower than an optimised <code>memset</code>.</li>
</ul>

<p>None of these is complete. The explicit_bzero man page points out that copies of the secret may remain in registers and scratch stack areas, and that declaring the secret itself <code>volatile</code> makes things worse, because it can force a value that would have lived in a register to stay in RAM for its whole lifetime. Wipe the buffer with a guaranteed function; do not declare the key <code>volatile</code>. Where key material sits in RAM matters more once an attacker has physical access — see <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching and side-channel attacks</a> — and key handling for embedded public-key schemes is covered in <a href="/posts/elliptic-curve-cryptography-embedded/">ECC for embedded engineers</a>.</p>

<h2>Practical rules</h2>

<ul>
  <li>Every memory-mapped register access goes through a volatile lvalue: use the vendor's CMSIS-based headers rather than hand-rolled casts, and never cast the qualifier away.</li>
  <li>Use masks and shifts on full-width registers, not volatile bit-fields.</li>
  <li>A variable written in an ISR and read in the main loop is volatile at minimum. If it is wider than the core's native word, or updated with <code>++</code>/<code>|=</code> in both contexts, it also needs <code>_Atomic</code> or an interrupt-masked critical section.</li>
  <li>When an ISR publishes data behind a flag, order the data before the flag with a release store, a compiler barrier, or by making the data volatile too. Add <code>__DMB()</code> when a DMA controller or second core reads the data.</li>
  <li>Save and restore PRIMASK around critical sections instead of unconditionally re-enabling interrupts.</li>
  <li>Build with <code>-Wall -Wextra</code> so <code>-Wclobbered</code> catches <code>setjmp</code> locals.</li>
  <li>Wipe keys with <code>memset_explicit</code>, <code>memset_s</code> or <code>explicit_bzero</code>, and check the disassembly of release builds for the wipe.</li>
  <li>When a bug disappears at <code>-O0</code>, look for a missing volatile first and a data race second.</li>
</ul>
`;
