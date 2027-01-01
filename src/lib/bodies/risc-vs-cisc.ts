// v3.C — RISC vs CISC. Primary keyword: "risc vs cisc". Secondaries: "risc and cisc",
// "difference between risc and cisc".
// Sources fetched 2027-01-01: Patterson & Séquin, "RISC I: A Reduced Instruction Set VLSI Computer"
// (PDF, cs.uwaterloo.ca course mirror; cites Patterson & Ditzel, Computer Architecture News 8,
// 15 Oct 1980, 25-33 — the Ditzel paper itself could not be fetched); Stanford CS "MIPS" history page
// (cs.stanford.edu/people/eroberts/.../risc/mips/); RISC-V ISA manual sources on GitHub
// (src/unpriv/intro.adoc, rv32.adoc, zca.adoc, c-st-ext.adoc); ARMv7-M Architecture Reference Manual
// ARM DDI 0403E.b (PDF via pjrc.com mirror; sections A1.2, A2.3.1, A4.1, A4.6, A5.1); Intel 64 and IA-32
// Architectures Optimization Reference Manual Vol. 2, 356477-051US (Oct 2026), section 2.1 (Sandy
// Bridge front end); Shacham, "The Geometry of Innocent Flesh on the Bone" (CCS 2007 full version);
// Buchanan, Roemer, Shacham, Savage, "When Good Instructions Go Bad" (CCS 2008).
// Local: x86-64 disassembly produced with gcc 12.2.0 (Debian 12.2.0-14+deb12u1), -O2
// -fno-tree-vectorize, objdump -d. No Arm or RISC-V cross-compiler was available, so no Thumb or
// RISC-V compiler output is shown.

import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "risc-vs-cisc",
  title: "RISC vs CISC: Differences That Matter in Embedded",
  excerpt:
    "RISC vs CISC explained from the original Berkeley papers to Thumb-2, RISC-V compressed and x86 micro-ops: encodings, code density, a disassembly and ROP.",
  date: "January 1, 2027",
  dateISO: "2027-01-01",
  pillar: "Engineering",
  faq: [
    {
      q: "Is Arm RISC or CISC?",
      a: "Arm is a RISC architecture in the sense the term was coined: it is a load-store design in which memory is accessed by a separate class of load and store instructions, and the Cortex-M profile uses regular, fixed-size 16-bit and 32-bit encodings. It is not a small instruction set: the ARMv7-M manual describes 'a large number of 32-bit instructions' added by Thumb-2 technology.",
    },
    {
      q: "Is x86 still CISC if it decodes to micro-ops?",
      a: "The instruction set is CISC: variable-length instructions, and arithmetic instructions that can read and write memory directly. Intel's optimization manual describes a front end that 'fetches instructions and decodes them into micro-ops', which then execute out of order. So the architecture visible to the compiler is CISC and the execution engine underneath is closer to a RISC-style machine. Both statements are true at different layers.",
    },
    {
      q: "Does RISC mean fewer instructions?",
      a: "No. The 'reduced' in the original Berkeley work referred to simpler instructions, each fast enough to execute in one cycle, with the same size and with only loads and stores touching memory. RISC-V's RV32I base has 40 unique instructions, but the full ISA adds many standard extensions, and Arm's Thumb instruction set is large. What stays small is the complexity of each instruction.",
    },
    {
      q: "Which gives smaller code, RISC or CISC?",
      a: "It depends on the encoding, not the label. Fixed 32-bit RISC encodings produce larger code, which is why Arm added Thumb and RISC-V added the compressed extension. The RISC-V specification reports that compressed RISC ISAs reduced code size by about 25-30% and produced code significantly smaller than 80x86, contrary to the intuition that variable-length CISC code is always denser.",
    },
    {
      q: "Does the instruction set affect security?",
      a: "It affects some attack details. Variable-length, unaligned x86 encodings let an attacker jump into the middle of an instruction and find unintended instruction sequences, which Shacham's 2007 return-oriented programming paper relied on. Fixed-length RISC encodings remove those unintended sequences, but Buchanan et al. showed in 2008 that return-oriented programming still works on SPARC, a fixed-length RISC. The ISA changes the gadget supply, not whether the attack is possible.",
    },
  ],
};

export const body = `
<p><strong>RISC (reduced instruction set computer) and CISC (complex instruction set computer) are two approaches to instruction-set design. A RISC design uses simple instructions of regular size, and only load and store instructions access memory; a CISC design uses variable-length instructions, many of which can operate on memory directly and do several steps of work each.</strong> The terms come from late-1970s and early-1980s research at Berkeley and Stanford. Today the line is blurred: x86, the surviving CISC, decodes its instructions into simpler micro-operations internally, and the RISC architectures used in microcontrollers (Arm Thumb-2, RISC-V with compressed instructions) mix 16-bit and 32-bit encodings to win back code density.</p>

<p>For an embedded engineer, the useful part of the comparison is not the label but the consequences: how instructions are encoded, how many registers the compiler has, whether an operation on memory is one instruction or three, and how big the binary is. This page covers where the terms came from, the practical differences, what modern x86 actually does, how Arm and RISC-V handle code density, a compiled example, the "RISC means fewer instructions" misconception, and where the instruction set touches security.</p>

<h2>Where the terms came from</h2>

<p>The argument for RISC was made in David Patterson and David Ditzel's paper "The Case for the Reduced Instruction Set Computer", published in <em>Computer Architecture News</em> in October 1980 (volume 8, pages 25-33). The follow-up paper from Berkeley, <a href="https://cs.uwaterloo.ca/~mashti/cs850-f18/papers/risc.pdf">"RISC I: A Reduced Instruction Set VLSI Computer"</a> by Patterson and Carlo Séquin, defines the terms as they are still used. It observes a trend toward complex successors of simpler machines (it compares the VAX-11 with the PDP-11, the IBM System/38 with the System/3 and the Intel iAPX-432 with the 8086) and names them: "We call this class of computers, complex instruction set computers (CISC)." Its stated consequences of that complexity are "increased design time, increased design errors, and inconsistent implementations."</p>

<p>The RISC I paper then lists the constraints the Berkeley team placed on their own design, which are the clearest definition of RISC available:</p>

<ol>
  <li><strong>"Execute one instruction per cycle."</strong> Instructions should be no more complicated than the micro-instructions of machines such as the PDP-11 or VAX, which "makes microcode control unnecessary."</li>
  <li><strong>"All instructions are the same size."</strong> The paper adds: "We intentionally postponed attempts to reduce program size."</li>
  <li><strong>"Only load and store instructions access memory; the rest operate between registers."</strong> It notes that "the lack of complex addressing modes also makes it easier to restart instructions."</li>
  <li><strong>Support high-level languages</strong>, with the expectation that programs would be written in languages such as C and Pascal rather than assembly.</li>
</ol>

<p>At Stanford, the <a href="https://cs.stanford.edu/people/eroberts/courses/soco/projects/risc/mips/index.html">MIPS processor</a> "was developed as part of a VLSI research program at Stanford University in the early 80s", started by John Hennessy. The Stanford history page characterises its approach as "the lowering of the compiler to the hardware level": simple hardware, with the compiler responsible for using it well.</p>

<p>The second constraint matters later. The first RISC designs chose fixed 32-bit instructions and accepted larger programs. The embedded descendants of those designs spent the next two decades undoing that trade-off.</p>

<h2>The practical differences</h2>

<table>
  <thead>
    <tr><th>Property</th><th>Classic RISC</th><th>CISC (x86 as the example)</th><th>Embedded RISC today (Thumb-2, RISC-V + C)</th></tr>
  </thead>
  <tbody>
    <tr><td>Memory access</td><td>Only loads and stores</td><td>Arithmetic instructions can read and write memory operands</td><td>Only loads and stores</td></tr>
    <tr><td>Instruction length</td><td>Fixed, 32-bit</td><td>Variable; the front end must work out each instruction's length</td><td>16-bit and 32-bit, mixed freely, aligned to 2 bytes</td></tr>
    <tr><td>Finding instruction boundaries</td><td>Trivial: every 4 bytes</td><td>Requires decoding prefixes and opcode bytes</td><td>A few bits of the first halfword give the length</td></tr>
    <tr><td>Addressing modes</td><td>Deliberately simple (RISC I avoided "complex addressing modes")</td><td>Complex forms such as base plus scaled index, as in the listing below</td><td>Base register plus offset (immediate, register or PC-relative)</td></tr>
    <tr><td>Register use</td><td>Operands in registers; RISC I added overlapped register windows</td><td>Operands in registers or memory</td><td>RV32I: 32 (x0 reads as zero); ARMv7-M: R0-R12 plus SP, LR, PC</td></tr>
    <tr><td>Complexity per instruction</td><td>Low</td><td>High; complex instructions split into micro-ops</td><td>Low, with some multi-register instructions (load/store multiple, push/pop)</td></tr>
  </tbody>
</table>

<p>The sources for the embedded column are the architecture manuals themselves. The <a href="https://github.com/riscv/riscv-isa-manual">RISC-V unprivileged specification</a> states that "RV32I is a load-store architecture, where only load and store instructions access memory and arithmetic instructions only operate on CPU registers", that the 32 <code>x</code> registers are each 32 bits wide in RV32I, and that "Register <code>x0</code> is hardwired with all bits equal to 0." The <a href="https://support.arm.com/documentation/ddi0403/latest/">ARMv7-M Architecture Reference Manual</a> (DDI 0403E.b) describes "thirteen general-purpose 32-bit registers, R0-R12" plus SP, LR and PC, groups memory access into a separate class of load and store instructions, and forms load/store addresses from "a value from a base register" plus an offset.</p>

<h2>What modern x86 actually does: CISC outside, micro-ops inside</h2>

<p>The claim that "x86 is RISC inside" is a simplification of something Intel documents directly. The <a href="https://cdrdv2-public.intel.com/930022/356477-051-optimization-reference-manual-vol2.pdf">Intel 64 and IA-32 Architectures Optimization Reference Manual, Volume 2</a>, describing the Sandy Bridge core, lists "an in-order issue front end that fetches instructions and decodes them into micro-ops (micro-operations)", feeding "an out-of-order, superscalar execution engine that dispatches up to six micro-ops to execution, per cycle."</p>

<p>The same section shows what the variable-length encoding costs. Before decoding, "the predecode unit accepts the 16 bytes from the instruction cache and determines the length of the instructions". Certain prefixes that change an instruction's length "cause an additional penalty of three cycles per LCP during length decoding." Then "there are four decoding units that decode instruction into micro-ops. The first can decode all IA-32 and Intel 64 instructions up to four micro-ops in size. The remaining three decoding units handle single-micro-op instructions", and "instructions longer than four micro-ops generate their micro-ops from the MSROM." To avoid repeating that work, the core keeps a decoded ICache that can "provide stream of micro-ops to the micro-op queue" at "higher micro-op bandwidth at lower latency and lower power than the legacy decode pipeline."</p>

<p>Intel's manual also names the CISC feature it keeps efficient on purpose. Micro-fusion "enables you to use memory-to-register operations, also known as the complex instruction set computer (CISC) instruction set, to express the actual program operation without worrying about a loss of decode bandwidth."</p>

<p>So the honest summary is: the x86 instruction set is CISC, the hardware spends real effort (length predecode, multiple decoders, a microcode ROM, a micro-op cache) translating it, and the execution core works on simpler operations. None of that machinery is needed to decode a fixed- or two-size RISC encoding, which is the cost difference that matters when the whole core has to be small.</p>

<h2>Embedded reality: code density and mixed-length encodings</h2>

<p>Fixed 32-bit instructions make decoding simple but binaries large, and on a microcontroller flash size is cost. Both main embedded RISC families solved this the same way: keep the load-store, register-oriented design, but let common instructions use 16 bits.</p>

<h3>Arm Thumb-2 on Cortex-M</h3>

<p>ARMv7-M is defined as "the microcontroller profile for systems supporting only the Thumb instruction set." The manual explains that "Thumb instructions are either 16-bit or 32-bit, and are aligned on a two-byte boundary. 16-bit and 32-bit instructions can be intermixed freely." The trade-offs are spelled out:</p>

<ul>
  <li>"Most 16-bit instructions can only access eight of the general purpose registers, R0-R7." These are the low registers.</li>
  <li>"Many operations that would require two or more 16-bit instructions can be more efficiently executed with a single 32-bit instruction."</li>
</ul>

<p>Instruction length is decided by five bits. Section A5.1: "If bits [15:11] of the halfword being decoded take any of the following values, the halfword is the first halfword of a 32-bit instruction: 0b11101, 0b11110, 0b11111. Otherwise, the halfword is a 16-bit instruction."</p>

<h3>RISC-V base plus the compressed extension</h3>

<p>The RISC-V base ISA "has fixed-length 32-bit instructions that must be naturally aligned on 32-bit boundaries", but the encoding was designed from the start to allow variable-length extensions built from 16-bit "parcels". The compressed extension (Zca, part of C) "offers shorter 16-bit versions of common 32-bit RISC-V instructions" when the immediate is small, when one register is <code>x0</code>, the link register or the stack pointer, when destination and first source are the same register, or when "the registers used are the 8 most popular ones". It lets 16-bit and 32-bit instructions be "freely intermixed", with 32-bit instructions able to start "on any 16-bit boundary, i.e., IALIGN=16."</p>

<p>Length is decided by two bits: "All the 32-bit instructions in the base ISA have their lowest two bits set to <code>11</code>. The optional compressed 16-bit instruction-set extensions have their lowest two bits equal to <code>00</code>, <code>01</code>, or <code>10</code>." Like Thumb's low registers, several compressed formats "are limited to just 8" registers, <code>x8</code> to <code>x15</code>; the specification notes the ABI was changed so the most frequently used registers map there.</p>

<h3>What the density gain is</h3>

<p>The RISC-V specification's commentary on the compressed extension gives the history and the numbers. The initial RISC ISAs "all picked performance over code size, which was reasonable for a workstation environment, but not for embedded systems." Arm and MIPS then added 16-bit instruction sets; "the compressed RISC ISAs reduced code size relative to their starting points by about 25-30%, yielding code that was significantly smaller than 80x86. This result surprised some, as their intuition was that the variable-length CISC ISA should be smaller." The first-generation versions (Arm Thumb, MIPS16) used only 16-bit instructions and "caused an increase in dynamic instruction count", which led to the second generation with mixed 16/32-bit lengths, including "ARM Thumb2". For RISC-V's own compressed extension the specification cites Waterman's measurement of "a 25%-30% reduction in static instruction bits, which reduces instruction cache misses by 20%-25%."</p>

<p>The conclusion for embedded work: code density is a property of the encoding, not of the RISC or CISC label. A mixed 16/32-bit RISC encoding is the density choice for microcontrollers, and it keeps the simple load-store core that fits in a small power and area budget.</p>

<h2>Worked example: the same C on x86-64, and what a load-store ISA must do instead</h2>

<p>Here are two small functions of the kind found in sensor firmware: accumulating a sample into an array slot, and summing a buffer of 16-bit ADC readings.</p>

<pre><code>#include &lt;stdint.h&gt;

void add_sample(uint32_t *acc, uint32_t i, uint32_t x)
{
    acc[i] += x;
}

uint32_t sum_u16(const uint16_t *buf, uint32_t n)
{
    uint32_t s = 0;
    for (uint32_t k = 0; k &lt; n; k++)
        s += buf[k];
    return s;
}</code></pre>

<p>Compiled with GCC 12.2.0 for x86-64 (<code>gcc -Wall -Wextra -std=c11 -O2 -fno-tree-vectorize -c</code>, no warnings) and disassembled with <code>objdump -d</code>, the output is:</p>

<pre><code>0000000000000000 &lt;add_sample&gt;:
   0:  89 f6                  mov    %esi,%esi
   2:  01 14 b7               add    %edx,(%rdi,%rsi,4)
   5:  c3                     ret
   6:  66 2e 0f 1f 84 00 00   cs nopw 0x0(%rax,%rax,1)
   d:  00 00 00

0000000000000010 &lt;sum_u16&gt;:
  10:  85 f6                  test   %esi,%esi
  12:  74 1c                  je     30 &lt;sum_u16+0x20&gt;
  14:  89 f6                  mov    %esi,%esi
  16:  31 c0                  xor    %eax,%eax
  18:  48 8d 0c 77            lea    (%rdi,%rsi,2),%rcx
  1c:  0f 1f 40 00            nopl   0x0(%rax)
  20:  0f b7 17               movzwl (%rdi),%edx
  23:  48 83 c7 02            add    $0x2,%rdi
  27:  01 d0                  add    %edx,%eax
  29:  48 39 cf               cmp    %rcx,%rdi
  2c:  75 f2                  jne    20 &lt;sum_u16+0x10&gt;
  2e:  c3                     ret</code></pre>

<p>What the listing shows, read directly from it:</p>

<ul>
  <li><strong>One instruction reads, modifies and writes memory.</strong> <code>add %edx,(%rdi,%rsi,4)</code> loads <code>acc[i]</code>, adds <code>x</code> and stores the result, in 3 bytes, using a base-plus-scaled-index address (<code>rdi + rsi*4</code>). That is the CISC memory-operand form Intel's manual describes micro-fusion as keeping efficient.</li>
  <li><strong>Instruction lengths vary.</strong> In these few lines there are 1-byte (<code>c3</code>), 2-byte, 3-byte, 4-byte and 10-byte (the padding <code>nopw</code> spanning offsets 0x6 to 0xf) instructions. The byte after <code>ret</code> at offset 5 begins a new instruction only because the decoder worked out the previous lengths.</li>
  <li><strong>Prefixes change meaning.</strong> The <code>48</code> byte before <code>8d 0c 77</code> and <code>83 c7 02</code> turns those into 64-bit operations; the <code>66</code> and <code>2e</code> bytes on the <code>nopw</code> are prefixes too.</li>
</ul>

<p>No Arm or RISC-V cross-compiler was available when this page was written, so no Thumb or RISC-V compiler output is shown here. What the architecture rules fix, without a compiler, is the shape: on RV32I, where "arithmetic instructions only operate on CPU registers", <code>acc[i] += x</code> cannot be one instruction. The address has to be computed in a register, then a load, an add and a store follow, because the ISA has no add-to-memory form. The same holds for Thumb, where memory is reached only through the load/store class. That is three or more instructions where x86 used one, and the reason compressed 16-bit encodings matter so much for embedded RISC code size. To see your own compiler's choices, compile the file above with <code>arm-none-eabi-gcc -mcpu=cortex-m4 -mthumb -O2 -c</code> and run <code>arm-none-eabi-objdump -d</code> on the result.</p>

<h3>Decoding lengths by hand</h3>

<p>The length rules above can be applied to raw halfwords without knowing what the instructions do. On Thumb, take bits [15:11] of each halfword:</p>

<table>
  <thead><tr><th>Halfword</th><th>Bits [15:11]</th><th>Result (ARMv7-M A5.1)</th></tr></thead>
  <tbody>
    <tr><td><code>0x4770</code></td><td><code>01000</code></td><td>16-bit instruction</td></tr>
    <tr><td><code>0xE92D</code></td><td><code>11101</code></td><td>First halfword of a 32-bit instruction</td></tr>
    <tr><td><code>0xF8D0</code></td><td><code>11111</code></td><td>First halfword of a 32-bit instruction</td></tr>
    <tr><td><code>0xE7FE</code></td><td><code>11100</code></td><td>16-bit instruction (not one of the three 32-bit prefixes)</td></tr>
  </tbody>
</table>

<p>On RISC-V, look only at the lowest two bits of the first parcel: <code>11</code> means a 32-bit instruction, anything else a 16-bit compressed one. On x86 there is no equivalent shortcut: the predecode stage has to parse prefixes and opcode bytes to find where each instruction ends, which is the work Intel's manual describes. This is why a disassembler, an emulator or a fault-analysis script for Cortex-M or RISC-V can resynchronise on instruction boundaries easily, and why x86 analysis tools work harder.</p>

<h2>Failure case: "RISC means fewer instructions"</h2>

<p>The most common misreading of the acronym is that a RISC architecture has a small instruction set. The original Berkeley constraints were about instruction <em>complexity</em> (one cycle each, same size, no memory operands in arithmetic), not count. Counting shows how far the misconception is from current practice:</p>

<ul>
  <li>RISC-V's RV32I base "contains 40 unique instructions". But RV32I is only the base: the specification adds standard extensions for multiply/divide, atomics, single and double floating point, compressed instructions, vectors, bit manipulation and scalar cryptography, each with its own instructions.</li>
  <li>The ARMv7-M manual says the profile "supports a large number of 32-bit instructions that Thumb-2 technology introduced into the Thumb instruction set", and adds optional floating-point instructions on top.</li>
  <li>Both include instructions that do more than one thing. ARMv7-M has load and store multiple (<code>LDM</code>, <code>STM</code>, <code>PUSH</code>, <code>POP</code>), which move several registers in one instruction.</li>
</ul>

<p>Where the misconception causes real mistakes is in reasoning about performance and timing. Assuming that "RISC instruction = one cycle" on a modern Cortex-M leads to wrong cycle estimates: an instruction that moves several registers, like <code>LDM</code>, does not do so for free, and per-instruction timings are a property of each core, documented in its technical reference manual. The RISC I paper's one-cycle rule was a design goal for a 1980s research chip, not a property of every RISC core since. For deadline-critical code, such as an <a href="/posts/interrupt-service-routine/">interrupt service routine</a>, measure cycles on the target with the core's cycle counter or a GPIO toggle instead of counting instructions. The RISC I paper's note that simple addressing "makes it easier to restart instructions" is also why load-store cores handle exceptions in the middle of a program cleanly, which is part of what makes their interrupt behaviour predictable.</p>

<h2>The security angle: encodings, gadgets and glitches</h2>

<p>The instruction encoding affects two attack classes that embedded security engineers deal with.</p>

<h3>Return-oriented programming and gadget supply</h3>

<p>Return-oriented programming (ROP) chains short instruction sequences already present in a binary, each ending in a return, to perform arbitrary computation without injecting code. Hovav Shacham's paper that introduced it, <a href="https://hovav.net/ucsd/dist/geometry.pdf">"The Geometry of Innocent Flesh on the Bone"</a> (CCS 2007), relied on x86's encoding: "the x86 ISA is extremely dense, meaning that a random byte stream can be interpreted as a series of valid instructions with high probability." Starting one byte into an instruction yields a different, unintended instruction stream, so a large x86 binary contains many more usable sequences than the compiler emitted. The paper contrasts this directly with MIPS: "on an architecture such as MIPS where all instructions are 32 bits long and 32-bit aligned there is no ambiguity about where instructions start or stop, and no unintended instructions of the sort we describe."</p>

<p>Fixed-length encoding does not stop the attack. Buchanan, Roemer, Shacham and Savage showed in <a href="https://hovav.net/ucsd/dist/sparc.pdf">"When Good Instructions Go Bad: Generalizing Return-Oriented Programming to RISC"</a> (CCS 2008) that "the vulnerability is not limited to the x86 architecture", by demonstrating ROP "on the SPARC, a fixed instruction length RISC architecture", building a Turing-complete gadget set from the intended instructions in Solaris libc. The encoding changes how many gadgets an attacker has; it does not remove them.</p>

<p>Mixed-length embedded encodings sit between the two. Because Thumb and compressed RISC-V instructions are aligned to 2 bytes, and a 32-bit instruction can itself start on any 2-byte boundary, it follows from the alignment rules that a branch into the second halfword of a 32-bit instruction is decoded as a different instruction. The unintended-sequence space is smaller than x86's byte-granular one but not empty. The defences that matter are the same on every ISA: a non-executable stack and data, stack protection, and control-flow integrity where the core supports it, plus memory isolation such as <a href="/posts/trustzone-m-tf-m-firmware/">TrustZone-M with TF-M</a> so that a compromised non-secure application cannot reach secure-world code and keys.</p>

<h3>Fault injection and instruction skips</h3>

<p>On microcontrollers, the more common low-level attack is not ROP but fault injection: a <a href="/posts/voltage-glitching-side-channel-attacks/">voltage or clock glitch</a> makes the core skip or corrupt the instruction that enforces a security check. Regular, fixed-size encodings make that analysis easier for the attacker as well as the defender: with a two-size instruction stream and a five-bit length rule, a script can list every branch in a verification routine and the halfword a glitch would have to corrupt. Firmware defences such as redundant checks, constant-time comparisons and verifying a result twice along different code paths do not depend on the ISA, and are worth applying on every core.</p>

<h2>Choosing and working with an ISA in embedded</h2>

<ul>
  <li><strong>For a microcontroller, the choice is between RISC families, not between RISC and CISC.</strong> Arm Cortex-M and RISC-V cores both use load-store designs with 16/32-bit encodings. Compare the core, the toolchain, the vendor ecosystem and the security features (TrustZone-M on Armv8-M parts, the memory-protection options of the RISC-V core you are evaluating), not the acronym.</li>
  <li><strong>Enable the compressed encoding.</strong> On RISC-V, confirm the core supports C (or Zca) and build with a <code>-march</code> string that includes it; on Cortex-M, Thumb is the only instruction set. The density gain is the 25-30% range the RISC-V specification cites, and on a flash-limited part that can decide the part number.</li>
  <li><strong>Read the disassembly of hot and security-critical paths.</strong> <code>objdump -d</code> on the release build shows exactly what a glitch or a ROP chain would target, and whether the compiler merged your redundant checks.</li>
  <li><strong>Don't port x86 intuitions.</strong> Code that relies on cheap unaligned access, read-modify-write memory instructions or a large number of complex addressing modes will be larger and slower on a load-store core. Keep hot data in local variables so the compiler can hold it in registers.</li>
  <li><strong>Don't count instructions to estimate time.</strong> Use the core's cycle counter or a scope. Instruction count tells you code size, not deadlines.</li>
</ul>

<p>For where the instruction set sits relative to the rest of the stack, from boot ROM to application, see <a href="/posts/firmware-vs-software/">firmware vs software</a>.</p>
`;
