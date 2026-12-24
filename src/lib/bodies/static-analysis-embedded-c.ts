// v3.B — Static analysis for embedded C. Primary keyword: "static analysis".
// Secondaries: "static code analysis".
// Sources fetched 2026-12-24:
//   GCC manual: Warning Options, Static Analyzer Options, Instrumentation Options, Common Attributes (tainted_args).
//   Cppcheck manual (manual.pdf), cppcheck.sourceforge.io home page, cli/cmdlineparser.cpp help text
//     (--enable, --error-exitcode, --platform), platforms/arm32-wchar_t4.xml.
//   clang-tidy documentation (clang.llvm.org/extra/clang-tidy/).
//   Clang Static Analyzer: Command Line Usage (scan-build), Available Checkers.
//   CMake: CMAKE_EXPORT_COMPILE_COMMANDS.
//   SEI CERT C Coding Standard: INT32-C, ARR30-C.
//   MISRA: misra.org.uk/misra-c/.
//   Regulation (EU) 2024/2847 (CRA), EUR-Lex full text — Annex I Part I (1), (2)(a), (j), (k); Part II (3).
//   ISA, ANSI/ISA-62443-4-1-2018 table of contents PDF — SI-1, SI-2 practice titles.
import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "static-analysis-embedded-c",
  title: "Static Analysis for Embedded C: GCC, Cppcheck, Clang-Tidy",
  excerpt:
    "Which compiler warnings and static analysis tools catch undefined behaviour, overruns and null derefs in firmware C, with exact invocations and CI setup.",
  date: "December 24, 2026",
  dateISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "Is -Wall -Wextra enough?",
      a: "It is the floor, not the ceiling. The GCC manual says some warning flags are not implied by -Wall, and -Wextra only adds some more. Flags such as -Wconversion, -Wformat=2, -Wshadow, -Wcast-align and -Wnull-dereference have to be enabled by name, and -Warray-bounds and -Wnull-dereference are more effective with optimisation on. After the compiler, add a dedicated analyser such as -fanalyzer, cppcheck or the Clang Static Analyzer.",
    },
    {
      q: "Can static analysis prove my firmware has no buffer overflows?",
      a: "Not with the tools on this page. The GCC manual says -fanalyzer is neither sound nor complete, so it has both false positives and false negatives, and the cppcheck manual says there are bugs it should find but fails to detect. Treat a clean run as one piece of evidence alongside tests, fuzzing and review, not as proof.",
    },
    {
      q: "Do I need MISRA C to do static analysis?",
      a: "No. MISRA C is a coding standard, and checking conformance to it is one use of static analysis. Bug-finding analysers such as cppcheck, GCC's -fanalyzer and the Clang Static Analyzer look for undefined behaviour and dangerous constructs whether or not you follow MISRA. If you want a named rule set without buying one, the SEI CERT C Coding Standard is free to read and organised around security.",
    },
    {
      q: "How do I adopt static analysis on a legacy codebase with thousands of warnings?",
      a: "Baseline it. Cppcheck's manual describes generating an XML suppressions file from today's results, keyed on a content hash rather than a line number, so CI reports only new warnings. Then drive the high-severity classes such as uninitialised variables and null pointer dereferences to zero first, and leave style findings for later.",
    },
    {
      q: "Does the Cyber Resilience Act require static analysis?",
      a: "It does not name a technique. Annex I requires products to be made available without known exploitable vulnerabilities, to limit attack surfaces and to use exploitation mitigation, and Part II requires effective and regular tests and reviews of the product's security. Static analysis results per release are one of the most direct ways to evidence those reviews in the technical documentation.",
    },
  ],
};

export const body = `
<p>Static analysis examines source code without running it, looking for defects such as undefined behaviour, out-of-bounds accesses, null pointer dereferences, uninitialised reads and integer overflow. For embedded C, the practical stack is three layers: the compiler's own warnings (<code>-Wall -Wextra</code> plus flags those two do not enable), a path-sensitive analyser (GCC's <code>-fanalyzer</code> or the Clang Static Analyzer), and an independent checker such as <a href="https://cppcheck.sourceforge.io/">Cppcheck</a> or clang-tidy, all run on every build in CI. None of them proves code correct; together they catch a large class of memory-safety bugs before the firmware reaches hardware.</p>

<p>This page covers what each tool documents that it catches, the invocations that work on a cross-compiled firmware tree, a worked example including what a silent tool means, and how to keep false positives from turning the whole exercise into noise.</p>

<h2>Static analysis vs dynamic testing</h2>

<p>Dynamic tools watch the program run. GCC's <a href="https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html"><code>-fsanitize=undefined</code></a> instruments "various computations ... to detect undefined behavior at runtime", and <code>-fsanitize=address</code> instruments memory accesses "to detect out-of-bounds and use-after-free bugs". They report only on paths a test actually exercised, and they need a target that can carry the instrumentation. On a small MCU that usually means running the code on the host instead.</p>

<p>Static analysis reasons about paths without executing them, so it reaches error paths, rare branches and inputs nobody wrote a test for. The cost is precision. The GCC manual says of its analyzer that "it is neither sound nor complete: it can have false positives and false negatives". The <a href="https://cppcheck.sourceforge.io/manual.pdf">Cppcheck manual</a> is equally plain: static analysis tools "do not have human knowledge about what your program is intended to do", and static analysis "does not replace" careful design, testing, dynamic analysis or fuzzing. It finds code that is <em>wrong by the rules of C</em>, not code that does the wrong thing correctly.</p>

<h2>What static analysis catches in embedded C</h2>

<p>The <a href="https://cppcheck.sourceforge.io/manual.pdf">Cppcheck manual</a> sums up the bug kinds static analysis finds as undefined behaviour, dangerous code patterns and coding style. Mapped to the diagnostics each tool documents:</p>

<table>
  <thead><tr><th>Defect class</th><th>Why it matters on a device</th><th>GCC</th><th>Cppcheck check IDs</th><th>Clang Static Analyzer</th></tr></thead>
  <tbody>
    <tr><td>Out-of-bounds read/write</td><td>Parser of radio or USB input overruns a fixed buffer: code execution</td><td><code>-Warray-bounds</code>, <code>-Wstringop-overflow</code>, <code>-Wanalyzer-out-of-bounds</code></td><td><code>arrayIndexOutOfBounds</code>, <code>bufferAccessOutOfBounds</code>, <code>negativeIndex</code></td><td><code>security.ArrayBound</code></td></tr>
    <tr><td>Attacker-controlled size or index</td><td>Length byte from the wire used directly in <code>memcpy</code></td><td><code>-Wanalyzer-tainted-size</code>, <code>-Wanalyzer-tainted-array-index</code></td><td>—</td><td><code>optin.taint.*</code> (opt-in)</td></tr>
    <tr><td>Null pointer dereference</td><td>A driver handle that was never initialised on an error path</td><td><code>-Wnull-dereference</code>, <code>-Wanalyzer-null-dereference</code>, <code>-Wanalyzer-possible-null-dereference</code></td><td><code>nullPointer</code>, <code>nullPointerRedundantCheck</code></td><td><code>core.NullDereference</code></td></tr>
    <tr><td>Uninitialised value</td><td>Stack garbage used as a length or key byte</td><td><code>-Wanalyzer-use-of-uninitialized-value</code></td><td><code>uninitvar</code></td><td><code>core.uninitialized.*</code></td></tr>
    <tr><td>Use-after-free, double free, leak</td><td>Heap use in RTOS tasks and network stacks</td><td><code>-Wanalyzer-use-after-free</code>, <code>-Wanalyzer-double-free</code>, <code>-Wanalyzer-malloc-leak</code></td><td><code>doubleFree</code>, <code>deallocuse</code></td><td><code>unix.Malloc</code></td></tr>
    <tr><td>Integer conversion, sign, shift and divide errors</td><td>Truncated length passes a bounds check; shift by a register width</td><td><code>-Wconversion</code>, <code>-Wsign-conversion</code>, <code>-Wanalyzer-shift-count-overflow</code>, <code>-Wanalyzer-div-by-zero</code></td><td><code>zerodiv</code></td><td><code>core.DivideZero</code>, <code>core.UndefinedBinaryOperatorResult</code></td></tr>
  </tbody>
</table>

<p>Signed integer overflow deserves its own line because it is the one people assume is harmless. The SEI CERT C rule <a href="https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/rules/integers-int/int32-c">INT32-C</a> states it directly: "Signed integer overflow is undefined behavior", and rates the rule high severity, likely, priority P18, level L1. The compiler is allowed to assume it never happens, which is how an overflow check written after the addition gets optimised away.</p>

<h2>Start with the compiler: GCC warnings that matter for firmware</h2>

<p>The cheapest static analysis is the one already in your toolchain. The <a href="https://gcc.gnu.org/onlinedocs/gcc/Warning-Options.html">GCC Warning Options</a> page says <code>-Wall</code> "enables all the warnings about constructions that some users consider questionable, and that are easy to avoid", and immediately adds that "some warning flags are not implied by <code>-Wall</code>". <code>-Wextra</code> "enables some extra warning flags that are not enabled by <code>-Wall</code>". The rest you name yourself:</p>

<table>
  <thead><tr><th>Flag</th><th>What the GCC manual says it does</th><th>Why on firmware</th></tr></thead>
  <tbody>
    <tr><td><code>-Wconversion</code></td><td>"Warn for implicit conversions that may alter a value." In C it also enables <code>-Wsign-conversion</code>.</td><td>A <code>uint32_t</code> length silently truncated into a <code>uint8_t</code> field</td></tr>
    <tr><td><code>-Wformat=2</code></td><td><code>-Wformat</code> plus <code>-Wformat-nonliteral</code>, <code>-Wformat-security</code> and <code>-Wformat-y2k</code></td><td>Debug <code>printf</code> on a UART with a non-literal format string</td></tr>
    <tr><td><code>-Wnull-dereference</code></td><td>Warns on paths that dereference a null pointer; "only active when <code>-fdelete-null-pointer-checks</code> is active, which is enabled by optimizations in most targets"</td><td>Only useful in optimised builds; check it is on in the configuration you ship</td></tr>
    <tr><td><code>-Warray-bounds</code></td><td>Out-of-bounds subscripts; in <code>-Wall</code>, and "more effective when <code>-ftree-vrp</code> is active (the default for <code>-O2</code> and above)"</td><td>Run analysis builds with the optimisation level you ship, not <code>-O0</code></td></tr>
    <tr><td><code>-Wshadow</code></td><td>A local declaration shadows another variable, parameter or type</td><td>Inner <code>len</code> shadows the checked outer <code>len</code></td></tr>
    <tr><td><code>-Wcast-align</code></td><td>A pointer cast increases the required alignment</td><td>Casting a byte buffer to a <code>uint32_t *</code> on a core that faults on unaligned word access</td></tr>
    <tr><td><code>-Wcast-qual</code></td><td>A cast removes a type qualifier</td><td>Casting away <code>const</code> or <code>volatile</code> from a register or flash pointer</td></tr>
    <tr><td><code>-Wvla</code></td><td>A variable-length array is used</td><td>Stack size that depends on input</td></tr>
    <tr><td><code>-Wstack-usage=<em>bytes</em></code></td><td>"Warn if the stack usage of a function might exceed" the given size</td><td>Task stacks are fixed and small; catch a big local array at build time</td></tr>
    <tr><td><code>-Wundef</code></td><td>An undefined identifier is evaluated in an <code>#if</code></td><td>A misspelt board or feature macro silently selects the wrong code</td></tr>
  </tbody>
</table>

<p>Two details from the same page matter for CI. <code>-Werror</code> turns all warnings into errors, while <code>-Werror=<em>name</em></code> turns only the named one into an error. And <code>-Wstrict-overflow</code>, still found in old makefiles, now "does nothing" and is kept for backward compatibility.</p>

<pre><code class="language-bash">arm-none-eabi-gcc -std=c11 -O2 -g \\
  -Wall -Wextra -Wconversion -Wformat=2 -Wshadow \\
  -Wcast-align -Wcast-qual -Wundef -Wvla \\
  -Wnull-dereference -Wstack-usage=1024 \\
  -Werror=array-bounds -Werror=stringop-overflow \\
  -c src/radio.c -o build/radio.o</code></pre>

<p><code>1024</code> is an example; set <code>-Wstack-usage</code> to the per-task budget your RTOS configuration actually allocates. Promoting only the memory-safety warnings with <code>-Werror=</code> lets you turn the build red on overruns while <code>-Wconversion</code> findings, which tend to be numerous in existing code, are worked down separately.</p>

<h2>GCC's static analyzer: -fanalyzer</h2>

<p><a href="https://gcc.gnu.org/onlinedocs/gcc/Static-Analyzer-Options.html"><code>-fanalyzer</code></a> adds a path-sensitive, interprocedural analysis to a normal compile. The manual notes it "is much more expensive than other GCC warnings", is "only suitable for use on C code in this release", and is available only if GCC was configured with analyzer support. It enables a family of <code>-Wanalyzer-*</code> warnings, among them:</p>

<ul>
  <li><code>-Wanalyzer-null-dereference</code> — "a value known to be NULL is dereferenced"; the <code>possible-</code> variant covers a possibly-NULL value.</li>
  <li><code>-Wanalyzer-out-of-bounds</code> — a buffer "is definitely read or written out-of-bounds", where the analyzer can determine a constant offset, with limited checking when offset and capacity are symbolic.</li>
  <li><code>-Wanalyzer-use-of-uninitialized-value</code>, <code>-Wanalyzer-use-after-free</code>, <code>-Wanalyzer-double-free</code>, <code>-Wanalyzer-malloc-leak</code>.</li>
  <li><code>-Wanalyzer-tainted-size</code> and <code>-Wanalyzer-tainted-array-index</code> — "a value that could be under an attacker's control" used as a size or index "without being sanitized".</li>
</ul>

<p>The taint diagnostics are the ones that matter most on a connected device, and they need you to say where the attacker's data comes in. GCC's <a href="https://gcc.gnu.org/onlinedocs/gcc/Common-Attributes.html"><code>tainted_args</code></a> function attribute marks a function as "called in a way that requires sanitization of its arguments" — part of the attack surface — and with <code>-fanalyzer</code> enabled the analyzer pays particular attention to such functions. On firmware, that means the radio receive handler, the USB class request handler and the UART command parser. Each diagnostic is reported with a path of events leading to it; <code>-fanalyzer-verbosity=</code> controls how much of that path is printed, with level 2 the default.</p>

<h2>Cppcheck</h2>

<p>Cppcheck <a href="https://cppcheck.sourceforge.io/">focuses on</a> "detecting undefined behaviour and dangerous coding constructs", with the goal of "very few false positives". Its manual says it is designed to analyse code "even if it has non-standard syntax, as is common in for example embedded projects", which is why it copes with vendor compiler extensions that make other front ends fail. The smallest run, from the manual:</p>

<pre><code class="language-bash">cppcheck file1.c</code></pre>

<p>On the manual's example, where <code>char a[10];</code> is followed by <code>a[10] = 0;</code>, the documented output is <code>[file1.c:4]: (error) Array 'a[10]' index 10 out of bounds</code>. On a real tree, feed it the build's compile database and tell it about the target:</p>

<pre><code class="language-bash">cppcheck --project=build/compile_commands.json \\
  --std=c11 \\
  --platform=/path/to/cppcheck/platforms/arm32-wchar_t4.xml \\
  --enable=warning,portability \\
  --inline-suppr \\
  --error-exitcode=1</code></pre>

<ul>
  <li><strong><code>--platform</code></strong> sets type sizes. By default Cppcheck uses the host's, which is wrong for a 32-bit MCU checked on a 64-bit workstation. Built-in names include <code>unix32</code>, <code>avr8</code>, <code>pic8</code>, <code>pic16</code> and <code>mips32</code>, and the repository's <code>platforms/</code> directory has XML files such as <code>arm32-wchar_t4.xml</code> (4-byte <code>int</code>, <code>long</code>, pointer and <code>size_t</code>; <code>char</code> unsigned) and <code>riscv32.xml</code>. You can write your own in the same format.</li>
  <li><strong><code>--std</code></strong> — Cppcheck assumes the latest standard (C23) unless told otherwise.</li>
  <li><strong><code>--enable</code></strong> adds severities beyond errors: <code>warning</code>, <code>style</code>, <code>performance</code>, <code>portability</code>, <code>information</code>, <code>unusedFunction</code>, <code>missingInclude</code>, or <code>all</code>. The manual defines <code>error</code> as code that has undefined behaviour or another error when executed, and <code>warning</code> as code that <em>might</em> have undefined behaviour.</li>
  <li><strong><code>--error-exitcode=1</code></strong> makes the process return non-zero when errors are found; the default exit code is 0, which would let CI pass silently.</li>
</ul>

<p>The manual also recommends against passing system include paths: Cppcheck is meant to work without seeing every header, and library behaviour is better described through its <code>.cfg</code> files.</p>

<h2>Clang-Tidy and the Clang Static Analyzer</h2>

<p>The <a href="https://clang.llvm.org/docs/analyzer/checkers.html">Clang Static Analyzer</a> is a path-sensitive engine whose default checkers include <code>core.NullDereference</code>, <code>core.DivideZero</code>, <code>core.uninitialized.*</code>, <code>unix.Malloc</code> ("memory leaks, double free, and use-after-free"), <code>security.ArrayBound</code> (formerly <code>alpha.security.ArrayBoundV2</code>) and <code>security.insecureAPI.*</code>. Taint checking is in <code>optin.taint.*</code> and must be turned on. Alpha checkers are experimental and off by default.</p>

<p>There are two ways to drive it. <a href="https://clang.llvm.org/docs/analyzer/user-docs/CommandLineUsage.html">scan-build</a> wraps your build by "overriding the <code>CC</code> and <code>CXX</code> environment variables" so a fake compiler runs the analyzer alongside the real one, writing HTML or SARIF reports:</p>

<pre><code class="language-bash">scan-build -sarif -o reports make</code></pre>

<p>The same page notes that CodeChecker "is more actively maintained" and comes with a web GUI, if you want result tracking. The other route is <a href="https://clang.llvm.org/extra/clang-tidy/">clang-tidy</a>, which exposes the analyzer as its <code>clang-analyzer-*</code> checks alongside its own groups — <code>bugprone-</code> ("checks that target bug-prone code constructs"), <code>cert-</code> (CERT Secure Coding Guidelines), <code>misc-</code>, <code>readability-</code> and others. The <code>-checks=</code> value is an ordered list of globs, with a leading <code>-</code> disabling:</p>

<pre><code class="language-bash">clang-tidy -p build/ src/radio.c \\
  -checks='-*,clang-analyzer-*,bugprone-*,cert-*' \\
  -warnings-as-errors='clang-analyzer-*'</code></pre>

<p><code>-p</code> points clang-tidy at the build's compile database; without one, compiler options go after <code>--</code> (for example <code>clang-tidy src/radio.c -- -Iinclude -DBOARD_REV2</code>). <code>-warnings-as-errors</code> upgrades warnings from enabled checks to errors but does not enable anything itself. Keep the check list in a <code>.clang-tidy</code> YAML file at the repository root, which clang-tidy picks up from the closest parent directory of each source file, so developers and CI run the same set.</p>

<h2>Worked example: a radio frame handler</h2>

<p>Two short functions with the two bugs most often found in firmware input handling:</p>

<pre><code class="language-c">#include &lt;stddef.h&gt;
#include &lt;stdint.h&gt;
#include &lt;string.h&gt;

#define PAYLOAD_MAX 32u

struct frame {
    uint8_t len;
    uint8_t payload[PAYLOAD_MAX];
};

/* Called by the radio driver with bytes straight off the air. */
__attribute__((tainted_args))
int handle_frame(struct frame *out, const uint8_t *rx, size_t rx_len)
{
    if (rx_len &lt; 1u) {
        return -1;
    }
    out-&gt;len = rx[0];                          /* 0..255, from the sender */
    memcpy(out-&gt;payload, &amp;rx[1], out-&gt;len);    /* payload holds 32 */
    return 0;
}

static const int16_t cal_table[16];

int16_t cal_lookup(int idx)
{
    if (idx &lt; 16) {          /* negative idx is not rejected */
        return cal_table[idx];
    }
    return 0;
}</code></pre>

<p><strong><code>handle_frame</code></strong> copies up to 255 bytes into a 32-byte array, and also reads past the end of <code>rx</code> whenever the length byte claims more than was received. It is the pattern <code>-Wanalyzer-tainted-size</code> is documented for: a value under an attacker's control used as the size of a memory operation without being sanitised. The <code>tainted_args</code> attribute is what tells GCC this function is attack surface. In Clang, taint checking lives in the opt-in <code>optin.taint</code> checkers. The fix bounds the length against both buffers before using it:</p>

<pre><code class="language-c">    size_t n = rx[0];
    if (n &gt; PAYLOAD_MAX || n &gt; rx_len - 1u) {
        return -1;
    }
    out-&gt;len = (uint8_t)n;
    memcpy(out-&gt;payload, &amp;rx[1], n);</code></pre>

<p><strong><code>cal_lookup</code></strong> is, almost line for line, the noncompliant example in CERT rule <a href="https://cmu-sei.github.io/secure-coding-standards/sei-cert-c-coding-standard/rules/arrays-arr/arr30-c">ARR30-C</a> ("Do not form or use out-of-bounds pointers or array subscripts"): the check rejects large values but not negative ones. CERT's compliant version adds the lower bound: <code>if (idx &gt;= 0 &amp;&amp; idx &lt; 16)</code>. CERT lists Cppcheck checkers for this rule including <code>negativeIndex</code>, <code>arrayIndexOutOfBoundsCond</code> and <code>arrayIndexThenCheck</code>.</p>

<p><strong>The failure case: the tool stays silent.</strong> Whether a given analyzer reports either bug depends on the tool, its version, and whether it can see a call that makes the bad value concrete. <code>cal_lookup</code> has no caller in this file, so a checker that needs a concrete negative argument has nothing to report. GCC calls its analyzer "neither sound nor complete" for exactly this reason. Do not read a clean report as proof the bug is absent. Keep a small file of seeded defects — the Cppcheck manual's <code>a[10] = 0;</code> example, an unbounded <code>memcpy</code> through a <code>tainted_args</code> function, a null path — and run every tool against it in CI. When a toolchain upgrade or a flag change stops a seeded bug being reported, the build should fail.</p>

<h2>False positives and suppression discipline</h2>

<p>An analyser that cries wolf gets switched off. The way to keep it on is to make every suppression narrow, named and reviewable.</p>

<ul>
  <li><strong>Suppress by ID, at the line.</strong> Cppcheck's inline form is <code>// cppcheck-suppress arrayIndexOutOfBounds</code> on or before the line, enabled with <code>--inline-suppr</code>. It also has <code>-begin</code>/<code>-end</code> block and <code>-file</code> forms; prefer the line form. Clang-tidy uses <code>// NOLINT(check-name)</code>, <code>// NOLINTNEXTLINE(check-name)</code> and <code>NOLINTBEGIN</code>/<code>NOLINTEND</code>. A bare <code>NOLINT</code> without a check list hides everything on the line, including findings you have not seen yet.</li>
  <li><strong>Say why.</strong> Cppcheck accepts a comment after the ID (<code>// cppcheck-suppress warningid ; some comment</code>). Use it to say what makes this instance safe — "length bounded by caller, see radio_rx()" — so a reviewer can check the claim.</li>
  <li><strong>Report real false positives.</strong> The Cppcheck manual asks for them to be reported to the project so the check can be fixed.</li>
  <li><strong>Baseline legacy code instead of blanket-suppressing.</strong> Cppcheck can turn today's <code>--xml</code> results into a suppressions file keyed on check ID, file and a content hash, so warnings stay suppressed when unrelated lines move but reappear when the code they point at changes. Run with <code>--suppress-xml=suppressions.xml</code> and CI shows only new findings. The manual's advice for shrinking it: clear high-value checks such as <code>uninitvar</code> and <code>nullPointer</code> first.</li>
  <li><strong>Catch dead suppressions.</strong> Cppcheck's <code>unmatchedSuppression</code> check, part of <code>--enable=all</code>, warns about suppressions that never matched anything. Baseline entries carrying a hash are exempt by design.</li>
</ul>

<h2>Running static analysis in CI</h2>

<p>All three tool families read a <code>compile_commands.json</code>, which is what makes them see the same defines and include paths as the real cross build. CMake writes one when <a href="https://cmake.org/cmake/help/latest/variable/CMAKE_EXPORT_COMPILE_COMMANDS.html"><code>CMAKE_EXPORT_COMPILE_COMMANDS</code></a> is on; only the Makefile and Ninja generators support it.</p>

<pre><code class="language-bash">set -e
cmake -S . -B build -G Ninja \\
  -DCMAKE_TOOLCHAIN_FILE=cmake/arm-none-eabi.cmake \\
  -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
cmake --build build                       # warnings flags + -Werror= set in CMakeLists

cppcheck --project=build/compile_commands.json --std=c11 \\
  --platform=/path/to/cppcheck/platforms/arm32-wchar_t4.xml \\
  --enable=warning,portability --inline-suppr \\
  --suppress-xml=suppressions.xml --error-exitcode=1

clang-tidy -p build/ src/*.c</code></pre>

<p>A few rules keep the pipeline honest:</p>

<ul>
  <li><strong>Fail the build.</strong> Cppcheck's default exit code is 0 even with errors; <code>--error-exitcode</code> is not optional in CI. For clang-tidy, set <code>WarningsAsErrors</code> in <code>.clang-tidy</code> for the check groups you have cleaned.</li>
  <li><strong>Analyse the configuration you ship.</strong> GCC's <code>-Warray-bounds</code> and <code>-Wnull-dereference</code> depend on optimisation passes. A debug-only analysis build misses what the release build would have warned about.</li>
  <li><strong>Keep the reports.</strong> <code>scan-build -sarif</code> and <code>cppcheck --xml</code> produce machine-readable results; archive them per release. That archive is the evidence an assessor asks for.</li>
  <li><strong>Run the expensive passes where they fit.</strong> <code>-fanalyzer</code> is, in GCC's words, much more expensive than other warnings. If it slows every build too much, run it on merge requests that touch input-handling code and nightly on the full tree.</li>
</ul>

<h2>MISRA C and CERT C rule checking</h2>

<p>Bug finding and rule checking are different jobs. A coding standard restricts the language to a subset where whole classes of defect are harder to write, and static analysis then checks conformance.</p>

<ul>
  <li><strong>MISRA C</strong> is published by <a href="https://misra.org.uk/misra-c/">MISRA</a>; the current edition is MISRA C:2025, published March 2025, supporting C11, C18 and earlier. MISRA notes that the 2012 edition "identified decidability so users can better interpret the output of checking tools" — some rules can be checked mechanically, and others cannot be fully decided by any tool. The documents are sold, not free. Open-source Cppcheck's <code>misra.py</code> addon checks MISRA C 2012 but "does not provide rule texts", which you load from MISRA's own file through a JSON config (<code>cppcheck --addon=misra.json --enable=style somefile.c</code>). The Cppcheck home page shows its MISRA C 2012 coverage as partial.</li>
  <li><strong>SEI CERT C</strong> is free to read and organised around security, with a risk rating per rule — INT32-C and ARR30-C above are two of them. Clang-tidy has a <code>cert-</code> check group for the CERT Secure Coding Guidelines; Cppcheck's CERT checking is listed under its commercial Premium edition.</li>
</ul>

<p>Neither standard is required for a static analysis programme to be useful. Picking one gives reviewers and assessors a named reference to measure the code against, which is the part a compliance file needs.</p>

<h2>The security and compliance angle</h2>

<p>The Cyber Resilience Act does not name tools, but its essential requirements read like a list of what static analysis is for. Annex I Part I of <a href="https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng">Regulation (EU) 2024/2847</a> requires products to be "designed, developed and produced in such a way that they ensure an appropriate level of cybersecurity based on the risks" (point 1), to be made available "without known exploitable vulnerabilities" (point 2(a)), to "limit attack surfaces, including external interfaces" (2(j)) and to use "appropriate exploitation mitigation mechanisms and techniques" (2(k)). Part II point (3) requires manufacturers to "apply effective and regular tests and reviews of the security of the product". A buffer overrun in a radio handler is a vulnerability you could have known about. Per-release analysis reports with a documented triage of every suppression are direct evidence for the "regular tests and reviews" requirement. The <a href="/posts/eu-cra-what-every-embedded-engineer-should-know/">CRA overview for embedded engineers</a> covers how those requirements fit together.</p>

<p>The analysis is most useful when it is aimed. A <a href="/posts/stride-threat-model-embedded/">STRIDE threat model</a> tells you which functions are attack surface. Those are the ones that get <code>tainted_args</code>, the strictest check set and the closest review of every suppression. Static analysis then complements the controls that limit what a missed bug can do, such as a verified boot chain (see <a href="/posts/secure-boot-isnt-just-turn-it-on/">secure boot isn't just "turn it on"</a>).</p>

<p>For industrial products, the published table of contents of <a href="https://www.isa.org/getmedia/99afef02-46b1-4d75-9b46-4c4531fd1c34/isa-62443-4-1-toc.pdf">ANSI/ISA-62443-4-1-2018</a> places "SI-1: Security implementation review" and "SI-2: Secure coding standards" under Practice 4 – Secure implementation. The requirement text itself is paywalled. Static analysis results and a declared coding standard such as MISRA or CERT C are the natural artefacts for those two practices. <a href="/posts/iec-62443-4-1-4-2-device-firmware/">IEC 62443-4-1 and 4-2 for device firmware</a> covers the surrounding lifecycle.</p>
`;
