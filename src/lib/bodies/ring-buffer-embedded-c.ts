// v3.C — fundamentals: ring buffers in embedded C.
// Primary keyword: "ring buffer". Secondaries: "circular buffer".
// Sources fetched 2027-01-01: Linux kernel docs "Circular Buffers"
// (docs.kernel.org/core-api/circular-buffers.html) and include/linux/circ_buf.h;
// ISO/IEC 9899:201x committee draft N1570 (§5.1.2.4p25, §6.2.5p9, §6.3.1.1, §7.17.3,
// §7.17.5); GCC manual "When is a Volatile Object Accessed?"; Arm DAI 0321A (AN321)
// "Cortex-M Programming Guide to Memory Barrier Instructions"; MITRE CWE-787 and CWE-129.
// Code compiled and run 2027-01-01 with gcc 12.2.0 (-Wall -Wextra -std=c11 -O2, x86-64;
// two-thread SPSC test with indices starting near UINT32_MAX; ASan run of the unchecked
// frame parser). Cortex-M4/M0+ listings: clang 22.1.8 via zig cc 0.17.1
// (-target thumb-freestanding-eabi -O2).

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "ring-buffer-embedded-c",
  title: "Ring Buffer in C: Lock-Free ISR-Safe Circular Buffer",
  excerpt:
    "How a ring buffer works, three ways to tell full from empty, a lock-free ISR-to-main-loop version in C11, and the index and length bugs that break it.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "What is the difference between a ring buffer and a circular buffer?",
      a: "None; they are two names for the same structure. 'Circular buffer', 'circular queue', 'ring buffer' and 'cyclic buffer' all mean a fixed-size array used as a FIFO, with a write index and a read index that wrap back to the start when they reach the end.",
    },
    {
      q: "Why does the buffer have to be a power of two?",
      a: "Strictly it doesn't, but it makes the common implementations correct and fast. With a power-of-two size the index is head & (size - 1), a single AND instead of a division, and free-running unsigned indices stay consistent when they wrap at 2^32. With any other size, wrapping indices produce a jump in the slot sequence unless you reset them at the array end.",
    },
    {
      q: "Is a ring buffer thread-safe without a mutex?",
      a: "Only with exactly one producer and one consumer, each index written by only one side, and index loads and stores that are indivisible and correctly ordered — C11 release/acquire atomics, or equivalent barriers. The Linux kernel's circular-buffer documentation states the single-producer, single-consumer condition and says multiple producers or consumers must be serialised with locks.",
    },
    {
      q: "Should a full UART receive buffer drop new bytes or overwrite old ones?",
      a: "Dropping new bytes and counting the drops is the safe default, because only the producer touches head. Overwriting old data means the producer must also move tail, which the consumer owns, so the lock-free design no longer holds. Use overwrite only for data where the newest sample matters most, and then protect tail with a critical section.",
    },
    {
      q: "Do the head and tail need to be volatile?",
      a: "They must not be cached by the compiler, but volatile alone is not enough: GCC documents that non-volatile accesses, such as writes to the buffer array, are not ordered with respect to volatile ones. Declaring head and tail _Atomic and using release stores and acquire loads gives both the fresh read and the ordering.",
    },
    {
      q: "How big should a UART ring buffer be?",
      a: "Large enough to hold every byte that can arrive during the longest time the consumer may not run. At 115200 baud 8N1 that is 11,520 bytes per second (115200 / 10 bits per frame), so a consumer that can stall for 10 ms needs room for about 116 bytes; round up to the next power of two, 128.",
    },
  ],
};

export const body = `
<p><strong>A ring buffer (also called a circular buffer) is a fixed-size array used as a first-in, first-out queue, with a write index called the head and a read index called the tail that wrap around to the start of the array when they reach the end.</strong> The producer stores an item at the head and advances it; the consumer reads the item at the tail and advances that. Nothing is ever moved or copied inside the array, so both operations take constant time and no allocation. With one producer and one consumer — typically an interrupt handler and the main loop — a correctly written ring buffer needs no lock at all.</p>

<p>That last sentence hides most of the difficulty. The rest of this page covers how to tell a full buffer from an empty one, a complete C11 implementation that is safe between an ISR and the main loop, the exact conditions under which it is safe, and the index, concurrency and length bugs that turn a ring buffer into a memory-safety problem.</p>

<h2>How a ring buffer works</h2>

<p>The Linux kernel's <a href="https://docs.kernel.org/core-api/circular-buffers.html">circular buffer documentation</a> defines the two indices in one line each: the head is "the point at which the producer inserts items into the buffer", and the tail is "the point at which the consumer finds the next item in the buffer." For an 8-slot buffer holding three items:</p>

<pre><code>index:   0   1   2   3   4   5   6   7
        [ ] [ ] [A] [B] [C] [ ] [ ] [ ]
                 ^           ^
               tail=2      head=5        count = head - tail = 3</code></pre>

<p>Putting D writes slot 5 and moves head to 6. Getting an item reads slot 2 (A) and moves tail to 3. When head reaches 7 and another item arrives, it is written to slot 7 and head wraps to 0. The occupied region can therefore straddle the end of the array, which is what makes the structure "circular".</p>

<h2>Telling full from empty</h2>

<p>If head and tail both wrap at the array size, an empty buffer has <code>head == tail</code> — and so does a completely full one, because head has gone all the way round and caught up with tail. Every ring buffer must break that tie. There are three standard ways.</p>

<h3>1. Leave one slot empty</h3>

<p>This is the Linux kernel's choice. Its documentation says the buffer is empty when tail equals head and "full when the head pointer is one less than the tail pointer", so "there is always one element of the array left empty." The macros in <a href="https://github.com/torvalds/linux/blob/master/include/linux/circ_buf.h">include/linux/circ_buf.h</a> encode it directly:</p>

<pre><code class="language-c">/* Return count in buffer.  */
#define CIRC_CNT(head,tail,size) (((head) - (tail)) &amp; ((size)-1))

/* Return space available, 0..size-1.  We always leave one free char
   as a completely full buffer has head == tail, which is the same as
   empty.  */
#define CIRC_SPACE(head,tail,size) CIRC_CNT((tail),((head)+1),(size))</code></pre>

<p>The cost is one slot. The benefit is that each side writes only its own index, which is what makes lock-free use possible.</p>

<h3>2. Keep a separate count</h3>

<p>A <code>count</code> field incremented by <code>put</code> and decremented by <code>get</code> makes full and empty unambiguous and uses every slot. But <code>count</code> is now written by both the producer and the consumer. <code>count++</code> and <code>count--</code> are each a read, a modify and a write; an interrupt between the consumer's read and write loses the producer's increment. A shared count needs an atomic read-modify-write or a critical section on every operation, which gives up the main advantage of a ring buffer between an ISR and a main loop.</p>

<h3>3. Free-running indices with a power-of-two size</h3>

<p>Let head and tail count up forever as unsigned integers, and only reduce them to a slot number when indexing: <code>buf[head &amp; (SIZE - 1)]</code>. Then:</p>

<ul>
  <li>empty: <code>head == tail</code></li>
  <li>count: <code>head - tail</code></li>
  <li>full: <code>head - tail == SIZE</code></li>
</ul>

<p>This works because unsigned arithmetic in C "can never overflow": a result that does not fit "is reduced modulo the number that is one greater than the largest value that can be represented" (N1570 §6.2.5p9, in the <a href="https://www.open-std.org/jtc1/sc22/wg14/www/docs/n1570.pdf">C11 draft</a>). For a 32-bit index, <code>head - tail</code> is correct modulo 2<sup>32</sup> even after head has wrapped past zero and tail has not. Masking is only consistent across that wrap when SIZE divides 2<sup>32</sup>, which means SIZE must be a power of two. Every slot is usable and each side still writes only its own index. This is the version implemented below.</p>

<h2>A lock-free ring buffer in C11</h2>

<p>This implementation answers one question: how do an interrupt handler and the main loop pass bytes to each other without disabling interrupts? It uses free-running <code>uint32_t</code> indices and <code>&lt;stdatomic.h&gt;</code> for the indices only.</p>

<pre><code class="language-c">#include &lt;stdatomic.h&gt;
#include &lt;stdbool.h&gt;
#include &lt;stddef.h&gt;
#include &lt;stdint.h&gt;

#define RB_SIZE 256u                          /* must be a power of two */
_Static_assert((RB_SIZE &amp; (RB_SIZE - 1u)) == 0, "RB_SIZE must be a power of two");
#define RB_MASK (RB_SIZE - 1u)

struct ring {
    uint8_t buf[RB_SIZE];
    _Atomic uint32_t head;                    /* written only by the producer */
    _Atomic uint32_t tail;                    /* written only by the consumer */
};

/* Producer side (e.g. the UART RX interrupt). Returns false if full. */
static inline bool rb_put(struct ring *rb, uint8_t byte)
{
    uint32_t head = atomic_load_explicit(&amp;rb-&gt;head, memory_order_relaxed);
    uint32_t tail = atomic_load_explicit(&amp;rb-&gt;tail, memory_order_acquire);

    if (head - tail == RB_SIZE) {
        return false;                         /* full: drop the new byte */
    }
    rb-&gt;buf[head &amp; RB_MASK] = byte;
    atomic_store_explicit(&amp;rb-&gt;head, head + 1u, memory_order_release);
    return true;
}

/* Consumer side (e.g. the main loop). Returns false if empty. */
static inline bool rb_get(struct ring *rb, uint8_t *out)
{
    uint32_t tail = atomic_load_explicit(&amp;rb-&gt;tail, memory_order_relaxed);
    uint32_t head = atomic_load_explicit(&amp;rb-&gt;head, memory_order_acquire);

    if (head == tail) {
        return false;                         /* empty */
    }
    *out = rb-&gt;buf[tail &amp; RB_MASK];
    atomic_store_explicit(&amp;rb-&gt;tail, tail + 1u, memory_order_release);
    return true;
}

static inline uint32_t rb_count(struct ring *rb)
{
    return atomic_load_explicit(&amp;rb-&gt;head, memory_order_acquire) -
           atomic_load_explicit(&amp;rb-&gt;tail, memory_order_acquire);
}</code></pre>

<p>This compiles cleanly with gcc 12.2 at <code>-Wall -Wextra -std=c11 -O2</code>. As a host-side sanity check it was run with a producer thread and a consumer thread passing 50,000,000 sequence-numbered bytes, with both indices starting 1,000 below <code>UINT32_MAX</code> so the free-running counters wrap during the run; the consumer saw every byte in order. A host test exercises the logic and the wrap, not your target's interrupt timing.</p>

<h3>Using it between a UART ISR and the main loop</h3>

<pre><code class="language-c">/* Illustrative register addresses; use your vendor header in real code. */
#define UART_STATUS (*(volatile uint32_t *)0x40004000u)
#define UART_DATA   (*(volatile uint32_t *)0x40004004u)
#define UART_RXNE   (1u &lt;&lt; 5)

static struct ring uart_rx;
static volatile uint32_t uart_rx_dropped;     /* written only by the ISR */

void process_byte(uint8_t b);

void UART_IRQHandler(void)
{
    while (UART_STATUS &amp; UART_RXNE) {
        uint8_t b = (uint8_t)UART_DATA;
        if (!rb_put(&amp;uart_rx, b)) {
            uart_rx_dropped++;                 /* full: drop new, count it */
        }
    }
}

void main_loop_poll(void)
{
    uint8_t b;
    while (rb_get(&amp;uart_rx, &amp;b)) {
        process_byte(b);
    }
}</code></pre>

<p>The ISR drains the hardware quickly and returns; parsing happens in the main loop where it can take as long as it needs. The drop counter is only incremented in the ISR, so it has one writer and a plain volatile is enough for the main loop to read it. How the receive interrupt is raised in the first place is in <a href="/posts/uart-explained/">UART explained</a>, and what belongs inside the handler is in <a href="/posts/interrupt-service-routine/">interrupt service routines</a>.</p>

<h2>Why the lock-free version works, and when it stops working</h2>

<p>The design rests on each index having exactly one writer, and on two ordering rules:</p>

<ol>
  <li><strong>The producer writes the item before it publishes the new head.</strong> The kernel documentation's producer uses <code>smp_store_release()</code> on head, which "will instruct the CPU that the contents of the new item must be written before the head index makes it available to the consumer." Here that is <code>memory_order_release</code> on the head store.</li>
  <li><strong>The consumer reads head before the item, and finishes reading the item before it publishes the new tail.</strong> The kernel consumer uses <code>smp_load_acquire()</code> on head to make sure "the index is up to date before reading the new item", then <code>smp_store_release()</code> on tail so "the CPU has finished reading the item before it writes the new tail pointer." Here that is the acquire load of head and the release store of tail.</li>
</ol>

<p>C11 §7.17.3 defines these: with <code>memory_order_release</code> "a store operation performs a release operation", and with <code>memory_order_acquire</code> "a load operation performs an acquire operation." The pairing is what orders the plain array accesses. Each side reads its <em>own</em> index with <code>memory_order_relaxed</code> because nobody else writes it.</p>

<p>On a Cortex-M4 (clang 22.1.8, <code>-mcpu=cortex_m4 -O2</code>) the acquire and release operations compile to ordinary <code>ldr</code>/<code>str</code> with a <code>dmb sy</code> after the acquire load and before the release store. Arm's <a href="https://documentation-service.arm.com/static/5efefb97dbdee951c1cd5aaf">AN321</a> notes that DMB "is rarely needed in Cortex-M processors because they do not reorder memory transactions", so on a single core those barriers mainly matter for portability; the compiler-ordering half of release/acquire is what a single-core build actually relies on. On a part where a DMA engine or a second core is the producer, AN321 lists DMA configuration and multi-core mailboxes as cases where the barrier is required.</p>

<p>The conditions, stated plainly:</p>

<ul>
  <li><strong>Exactly one producer and one consumer.</strong> The kernel documentation: "there needs to be just one producer and just one consumer", and multiple producers or consumers must be serialised.</li>
  <li><strong>Index accesses are indivisible.</strong> A 32-bit index must be loaded and stored in one access. Check <code>ATOMIC_INT_LOCK_FREE</code> / <code>ATOMIC_LONG_LOCK_FREE</code> (N1570 §7.17.5: 0 never lock-free, 1 sometimes, 2 always) and the generated code. For a Cortex-M0+ target, the same clang freestanding build reported a maximum lock-free size of 0 bytes and turned every index access into a call to <code>__atomic_load_4</code> or <code>__atomic_store_4</code>; on such a toolchain you have to supply those functions or use a different index strategy.</li>
  <li><strong>Only the consumer ever moves tail; only the producer ever moves head.</strong> Any "flush" or "reset" that writes both from one side breaks this.</li>
  <li><strong>The consumer is never preempted by a second consumer of the same buffer,</strong> and the same for producers — for example, two interrupt priorities both calling <code>rb_put</code> on one ring are two producers.</li>
</ul>

<h2>Overflow policy: drop new or overwrite old</h2>

<p>When the buffer is full, a producer has two choices.</p>

<table>
  <thead>
    <tr><th>Policy</th><th>What the producer does</th><th>Keeps lock-free SPSC?</th><th>Fits</th></tr>
  </thead>
  <tbody>
    <tr><td>Drop new</td><td>Returns false, increments a drop counter</td><td>Yes — producer touches only head</td><td>Command streams, protocol bytes, anything where a gap must be detected</td></tr>
    <tr><td>Overwrite old</td><td>Advances tail to discard the oldest item, then writes</td><td>No — producer now writes tail, which the consumer also writes</td><td>Sensor samples and logs where the newest data matters most</td></tr>
  </tbody>
</table>

<p>For a UART or radio receive path, drop-new with a visible counter is the safer default: the parser sees a gap it can resynchronise from, and the counter tells you the buffer is too small. If you need overwrite-old, protect tail updates on both sides with a critical section rather than pretending the buffer is still lock-free.</p>

<p>Sizing is arithmetic, not guesswork. At 115200 baud with 8N1 framing the line carries at most 115200 / 10 = 11,520 bytes per second (derived from 10 bit periods per byte). If the main loop can be away for 10 ms, up to 115.2 bytes can arrive in that window, so the buffer needs at least 116 slots; the next power of two is 128. Measure the real worst-case consumer latency on your target and redo the sum.</p>

<h2>Failure cases</h2>

<h3>Non-power-of-two size with wrapping indices</h3>

<p>Suppose the buffer has 6 slots and uses <code>uint8_t</code> free-running indices with <code>idx % 6</code>. The slot sequence around the index wrap, computed with gcc 12.2:</p>

<pre><code>head=252  head % 6 = 0
head=253  head % 6 = 1
head=254  head % 6 = 2
head=255  head % 6 = 3
head=  0  head % 6 = 0     &lt;- should have been slot 4
head=  1  head % 6 = 1</code></pre>

<p>Because 256 is not a multiple of 6, the slot sequence jumps from 3 back to 0 when the index wraps, skipping slots 4 and 5. The producer and consumer wrap at different times, so they disagree about where items are: the consumer returns stale bytes from slots the producer never wrote this lap, or reads items out of order. It happens once every 256 items, which is exactly the kind of bug that passes a short bench test. Either make the size a power of two or wrap each index explicitly at the array size and use the spare-slot or count method.</p>

<h3>Indices narrower than int</h3>

<p>With <code>uint8_t</code> or <code>uint16_t</code> indices on a 32-bit target, <code>head - tail</code> is not computed in the index type. The integer promotions (N1570 §6.3.1.1) convert both operands to <code>int</code> first. With head = 2 after a wrap and tail = 250, gcc 12.2 prints <code>head - tail = -248</code>, while <code>(uint8_t)(head - tail)</code> gives the correct count of 8. A full check of <code>head - tail == SIZE</code> then never fires, and the producer overwrites unread data. Cast the difference back to the index type, or use <code>uint32_t</code> indices as above.</p>

<h3>Missing volatile or atomic on the indices</h3>

<p>If head is a plain variable, a main loop like <code>while (rb_count(&amp;rb) == 0) { }</code> can be compiled into a single read followed by an infinite loop — the same failure shown step by step in <a href="/posts/volatile-keyword-in-c/">the volatile keyword in C</a>. Making the indices volatile fixes the stale read but not the ordering: the <a href="https://gcc.gnu.org/onlinedocs/gcc/Volatiles.html">GCC manual</a> states that "Accesses to non-volatile objects are not ordered with respect to volatile accesses", so the compiler may move the store into <code>buf[]</code> after the store to a volatile head, and the consumer can read a slot before it is written. Atomic indices with release/acquire, as above, fix both.</p>

<h3>Multiple producers</h3>

<p>Two producers — two ISRs at different priorities, or two RTOS tasks — can both load the same head, both write the same slot, and both store head + 1. One item is silently lost and the other is published. C11 §5.1.2.4p25 classes conflicting non-atomic accesses from different threads as a data race with undefined behaviour; the atomic indices above prevent the race on head itself, but not the lost slot, because load-then-store is not an atomic increment. The kernel documentation's answer is to serialise producers with a lock. On a microcontroller, that means masking interrupts around <code>rb_put</code> for every producer, or giving each producer its own ring.</p>

<h2>The security angle: length fields from the wire</h2>

<p>The ring buffer itself is rarely where memory corruption happens. It happens one step later, when the consumer parses what came in. A receive path for a UART, radio or CAN-style framed protocol typically reads a length byte and then copies that many bytes into a fixed-size frame structure. If the length is trusted, the sender controls how far past the structure the copy goes.</p>

<h3>Worked example: an unchecked frame length</h3>

<pre><code class="language-c">#define MAX_PAYLOAD 32u

struct frame {
    uint8_t len;
    uint8_t payload[MAX_PAYLOAD];
};

/* BAD: trusts the length byte from the wire. */
bool read_frame_bad(struct ring *rb, struct frame *f)
{
    if (!rb_get(rb, &amp;f-&gt;len)) {
        return false;
    }
    for (uint8_t i = 0; i &lt; f-&gt;len; i++) {        /* len up to 255, payload is 32 */
        while (!rb_get(rb, &amp;f-&gt;payload[i])) { }
    }
    return true;
}</code></pre>

<p>This compiles without a warning at <code>-Wall -Wextra</code>. Fed a frame whose length byte is 200, followed by 200 bytes, and built with AddressSanitizer on the host, the run stops with <code>stack-buffer-overflow</code>: a 1-byte write at offset 81 of a frame object occupying bytes 48 to 80. On a microcontroller there is no sanitizer; the extra bytes overwrite whatever follows the structure — other globals, or a saved return address if the frame is on the stack. MITRE classifies the result as <a href="https://cwe.mitre.org/data/definitions/787.html">CWE-787, Out-of-bounds Write</a> — "The product writes data past the end, or before the beginning, of the intended buffer" — caused by <a href="https://cwe.mitre.org/data/definitions/129.html">CWE-129, Improper Validation of Array Index</a>, which is using untrusted input to calculate an array index without validating it.</p>

<p>The fix is to validate the length against the destination before using it as a bound, and to wait until the whole frame has arrived:</p>

<pre><code class="language-c">/* GOOD: validate before using the length as a bound. */
bool read_frame(struct ring *rb, struct frame *f)
{
    uint8_t len;

    if (rb_count(rb) &lt; 1u) {
        return false;
    }
    uint32_t tail = atomic_load_explicit(&amp;rb-&gt;tail, memory_order_relaxed);
    len = rb-&gt;buf[tail &amp; RB_MASK];                /* peek, do not consume yet */
    if (len &gt; MAX_PAYLOAD) {
        (void)rb_get(rb, &amp;len);                   /* discard the bad length byte */
        return false;                             /* caller resynchronises */
    }
    if (rb_count(rb) &lt; 1u + len) {
        return false;                             /* whole frame not here yet */
    }
    (void)rb_get(rb, &amp;f-&gt;len);
    for (uint8_t i = 0; i &lt; len; i++) {
        (void)rb_get(rb, &amp;f-&gt;payload[i]);
    }
    return true;
}</code></pre>

<p>Peeking is safe here because the consumer owns tail, and the acquire load inside <code>rb_count</code> has already made the byte at tail visible. Fed a valid 3-byte frame followed by a frame claiming length 200, this version returns the first frame, rejects the second and leaves the remaining bytes for resynchronisation. A real protocol should also check an integrity field before acting on the payload; which check is appropriate is covered in <a href="/posts/checksum-vs-crc-vs-signature/">checksum vs CRC vs signature</a>.</p>

<p>Unchecked length fields are among the defects that <a href="/posts/static-analysis-embedded-c/">static analysis of embedded C</a> is good at flagging, when the analyser is told that the receive buffer is attacker-controlled. They are also the reason a serial or radio interface on a shipped product counts as an attack surface: anyone who can put bytes on the line can reach the parser.</p>

<h2>Practical rules</h2>

<ul>
  <li>Make the size a power of two and enforce it with <code>_Static_assert</code>.</li>
  <li>Use <code>uint32_t</code> free-running indices, or cast every index difference back to the index type.</li>
  <li>One writer per index. If you have two producers, add a lock or a second ring.</li>
  <li>Declare head and tail <code>_Atomic</code>; release on the store of your own index, acquire on the load of the other side's.</li>
  <li>Check that the atomic type is lock-free on your core, and look at the disassembly once.</li>
  <li>Default to drop-new with a counter; expose the counter in diagnostics.</li>
  <li>Size the buffer from the line rate and the worst-case consumer latency, then round up to a power of two.</li>
  <li>Validate every length field against the destination size before copying, and wait for the whole frame before consuming it.</li>
  <li>Test with indices initialised near the wrap point, not from zero, so the wrap happens within seconds instead of after 2<sup>32</sup> items.</li>
</ul>
`;
