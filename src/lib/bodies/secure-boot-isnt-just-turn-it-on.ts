import type { PostMeta } from "../posts";

export const meta: PostMeta = {
  slug: "secure-boot-isnt-just-turn-it-on",
  title: 'Secure Boot Isn\'t "Just Turn It On" — What Embedded Engineers Actually Miss',
  excerpt:
    "Secure boot is a chain of trust, not a checkbox. Most embedded teams implement the first link (ROM verifies the bootloader) and stop. Under the EU Cyber Resilience Act, a half-implemented secure boot won't just be a security problem — it'll be a compliance problem with a 24-hour reporting clock.",
  date: "April 14, 2026",
  dateISO: "2026-04-14",
  updated: "December 24, 2026",
  updatedISO: "2026-12-24",
  pillar: "Engineering",
  faq: [
    {
      q: "What is MCUboot?",
      a: "MCUboot is an open-source secure bootloader for 32-bit microcontrollers. It verifies a signed application image before booting it, manages two image slots so that updates can be tested and reverted, and optionally enforces rollback protection with a security counter. Zephyr, Trusted Firmware-M and several vendor SDKs use it.",
    },
    {
      q: "Which MCUboot upgrade mode should I pick?",
      a: "Swap modes (scratch, move or offset) give you a tested upgrade with automatic revert if the new image never confirms itself, at the cost of flash wear and swap time. Overwrite-only is simpler and is the mode MCUboot's software downgrade prevention requires, but it has no revert. Direct-XIP avoids copying but the images must be linked for the slot they run from.",
    },
    {
      q: "Is the MCUboot development key safe to ship?",
      a: "No. The repository ships sample keys for testing; the private halves are public. Generate your own with imgtool keygen, keep the private key in your release signing process, and build only the public key into the bootloader.",
    },
    {
      q: "Is a TPM required for secure boot to count under the CRA?",
      a: "No. The CRA is technology-neutral. What it requires is a verifiable chain of trust rooted in immutable hardware — an OTP-fused public key in MCU ROM satisfies that as well as a discrete TPM for most embedded products.",
    },
    {
      q: "What about products that can't fit asymmetric crypto on the part?",
      a: "Symmetric chain-of-trust with per-device key provisioning is acceptable if you can demonstrate the key management process. Document the threat model; an auditor will ask.",
    },
  ],
};

export const body = `
<p>Secure boot gets pitched as a single switch in the reference manual. It isn't. It's a chain — every link verifies the next one, and the chain only matters if it terminates at something you actually trust. Most embedded teams I've worked with implement the first link, get a green build, and ship.</p>

<p>That worked, professionally and legally, for about fifteen years. Under the EU Cyber Resilience Act, it won't.</p>

<h2>The chain, in order</h2>

<p>A correct secure boot does four things, in this sequence, with no gaps:</p>

<ol>
  <li>Immutable ROM verifies the first-stage bootloader against a public key fused into the silicon.</li>
  <li>First-stage bootloader verifies the second-stage / RTOS image against a key it carries — not the same key.</li>
  <li>The application image is verified before its reset vector executes.</li>
  <li>Anti-rollback counters prevent a signed-but-vulnerable older image from being re-flashed.</li>
</ol>

<p>If any link is missing, the chain isn't broken — it's absent. A signed bootloader that boots an unsigned application is a wrapper around an attack surface, not a defense.</p>

<h2>What a bootloader does on a microcontroller</h2>

<p>A bootloader is the code that runs after reset and before your application. It decides which firmware image runs, and usually also how a new one gets written. On a microcontroller there are often two of them, and the difference matters for everything below.</p>

<ul>
  <li><strong>The ROM bootloader</strong> is the vendor's, in mask ROM or factory-locked flash. You cannot change it. On many parts it is also a programming path, accepting new firmware over UART, USB or CAN when a boot pin is strapped. ST documents its STM32 version in application note AN2606, for example. If secure boot is enabled at this stage, this ROM is the first link of the chain.</li>
  <li><strong>Your own bootloader</strong> lives in ordinary flash, typically in the first sector. MCUboot is one. It owns the image slots, applies updates, can revert a bad one, and checks the signature before jumping to the application's reset vector. This is where most of the chain-of-trust decisions on this page get made.</li>
</ul>

<p>If you came here from a phone or PC context, the word means the same thing at a different scale. "Unlocking the bootloader" on an Android phone means telling it to boot images the vendor did not sign. Shipping a microcontroller whose bootloader does not check signatures leaves it in that unlocked state permanently, from the factory.</p>

<p>Two failure modes come from confusing the two bootloaders. The first: a team signs images for their own bootloader but leaves the ROM's serial programming path open, so anyone with the boot pin and a UART adapter can replace the bootloader itself. The second: the bootloader verifies the application but is not itself verified by the ROM, so the check can be removed by reflashing one sector.</p>

<h2>Where teams actually stop</h2>

<p>In my experience reviewing field firmware for motor-control and gateway products, the cutoff is almost always between step 2 and step 3. The reasoning sounds familiar:</p>

<blockquote>"The bootloader is signed and the bootloader will only flash signed images, so the application is implicitly trusted."</blockquote>

<p>Implicit trust is the entire problem. The application sits in the same flash region the bootloader does. Anything with JTAG, a flash programmer, or an unbounded firmware-update path writes there directly. The bootloader's signature check on incoming updates is irrelevant to a write that bypasses the bootloader.</p>

<h3>A minimal verification</h3>

<pre><code class="language-c">// In the bootloader, BEFORE jumping to app_entry()
if (!verify_signature(APP_FLASH_BASE, app_header.length,
                      app_header.signature, &app_pubkey)) {
    enter_recovery_mode();
    // do not return
}

// Anti-rollback: app version must be >= fused minimum
if (app_header.version < otp_read_min_app_version()) {
    enter_recovery_mode();
}

jump_to(app_entry);
</code></pre>

<p>Two checks. Both have to be present. Both have to be in the bootloader, not in the application. An application cannot prove its own integrity for the same reason a person cannot prove they aren't lying.</p>

<h2>Doing this with MCUboot</h2>

<p>You can write that bootloader yourself. Most teams should not. <a href="https://github.com/mcu-tools/mcuboot">MCUboot</a> is an open-source secure bootloader for 32-bit MCUs that implements links 2 to 4 of the chain above — image verification, safe upgrade and rollback protection — and it is what Zephyr and Trusted Firmware-M use. It does not replace link 1: something immutable still has to verify MCUboot itself, which is the ROM's job or your silicon vendor's secure-boot feature.</p>

<h3>The image format</h3>

<p>MCUboot does not boot a raw binary. A signed image has three parts:</p>

<ul>
  <li><strong>A header</strong> at the start of the slot: magic <code>0x96f3b83d</code>, header and image sizes, load address, flags (for example encrypted or RAM-load), and the image version.</li>
  <li><strong>The image body</strong> — your application, linked to run at slot start plus the header size.</li>
  <li><strong>TLVs</strong> (type-length-value records) after the body: the image hash (SHA-256/384/512), the public-key hash, the signature (RSA-2048/3072 PSS, ECDSA P-256, or Ed25519), and in a <em>protected</em> TLV area covered by the signature, values such as the security counter and image dependencies.</li>
</ul>

<p>At the end of each slot sits the <strong>image trailer</strong>, which is not part of the signed image. It is the bootloader's state: swap-status records that let an interrupted swap resume after a power cut, the swap size and swap info, a <em>copy done</em> byte, an <em>image OK</em> byte (0x01 when the image has confirmed itself, 0xff when not), and a 16-byte magic marking the trailer as valid. The update logic is nothing more than flash writes to that trailer.</p>

<h3>Keys and signing with imgtool</h3>

<p>Signing is done by <code>imgtool</code>, the Python tool in MCUboot's <code>scripts/</code> directory (also published as the <code>imgtool</code> package):</p>

<pre><code class="language-bash"># once: generate the signing key (rsa-2048, rsa-3072, ecdsa-p256 or ed25519)
imgtool keygen -k signing-key.pem -t ecdsa-p256

# emit the public key as C, to build into the bootloader
imgtool getpub -k signing-key.pem

# every release: sign the application
imgtool sign \\
  --key signing-key.pem \\
  --header-size 0x200 --pad-header \\
  --align 4 \\
  --slot-size 0x60000 \\
  --version 1.4.0 \\
  --security-counter 3 \\
  app.bin app.signed.bin
</code></pre>

<p>The header size, alignment and slot size are properties of your bootloader configuration and flash map, not choices you make per release — the values above are placeholders showing the shape, so copy yours from the bootloader build. <code>--pad</code> fills the image to the slot size and writes trailer magic; <code>--confirm</code> marks it as already confirmed, which is what you want for the factory image in the primary slot; <code>--test</code> marks it for a test swap.</p>

<p>Two mistakes recur. The first is shipping with the sample keys from MCUboot's repository; their private halves are public, so anyone can sign images for your device. The second is keeping the production private key on a developer laptop. <code>imgtool</code> supports producing the digest for external signing (<code>--vector-to-sign</code>) and inserting a signature made elsewhere, which lets the private key live in an HSM or a locked-down signing service.</p>

<h3>Upgrade modes</h3>

<p>MCUboot manages a primary slot (the image that runs) and a secondary slot (where the update client stages a new image). The strategy is fixed at bootloader build time:</p>

<table>
  <thead><tr><th>Mode</th><th>How it upgrades</th><th>Revert?</th><th>Trade-off</th></tr></thead>
  <tbody>
    <tr><td>Swap using scratch</td><td>Swaps slots sector by sector through a scratch area</td><td>Yes</td><td>Needs a scratch area; extra flash wear on it</td></tr>
    <tr><td>Swap using move (<code>MCUBOOT_SWAP_USING_MOVE</code>)</td><td>Shifts the primary up a sector, then swaps, without scratch</td><td>Yes</td><td>Primary slot needs one spare sector</td></tr>
    <tr><td>Swap using offset (<code>MCUBOOT_SWAP_USING_OFFSET</code>)</td><td>Secondary image stored at a sector offset; swaps without scratch</td><td>Yes</td><td>Newer; check support in your MCUboot version and port</td></tr>
    <tr><td>Overwrite only (<code>MCUBOOT_OVERWRITE_ONLY</code>)</td><td>Copies secondary over primary</td><td>No</td><td>Simplest; required for software downgrade prevention</td></tr>
    <tr><td>Direct-XIP</td><td>Runs the newest valid image in whichever slot it sits</td><td>Optional</td><td>Images linked per slot; no on-the-fly encryption</td></tr>
    <tr><td>RAM load</td><td>Copies the chosen image into RAM and runs it there</td><td>Optional</td><td>Needs RAM for the whole image</td></tr>
  </tbody>
</table>

<p>Swap modes are what make an over-the-air update safe to brick-test in the field. MCUboot boots a new image as a <em>test</em> swap; the new firmware must mark itself OK (in Zephyr, <code>boot_write_img_confirmed()</code>) after its own self-test. If it crashes before doing so, the next reset performs a <em>revert</em> swap back to the old image. Confirm only after the things that can fail have been exercised — network up, update server reachable — or the revert protection is theatre.</p>

<h3>Rollback protection and downgrade prevention</h3>

<p>Link 4 of the chain. MCUboot offers two mechanisms, and the documentation is careful to separate them:</p>

<ul>
  <li><strong>Software downgrade prevention</strong> (<code>MCUBOOT_DOWNGRADE_PREVENTION</code>) compares the image version in the header and refuses an older one. It is only available with the overwrite-only strategy, and the version it compares lives in flash an attacker with write access can change.</li>
  <li><strong>Hardware rollback protection</strong> (<code>MCUBOOT_HW_ROLLBACK_PROT</code>) compares the security counter from the signed, protected TLV area (<code>imgtool sign --security-counter</code>) against a counter held in trusted non-volatile storage — OTP fuses or a monotonic counter — which you implement through MCUboot's security-counter interface. Because the counter is independent of the version number, you bump it only for releases that fix something worth not going back from, and older images with the same counter value can still be installed.</li>
</ul>

<p>The second is the one that matches the anti-rollback check in the code above. The first is a convenience.</p>

<h3>Turn on the options that close the gaps</h3>

<ul>
  <li><strong>Validate the primary slot on every boot</strong> (<code>MCUBOOT_VALIDATE_PRIMARY_SLOT</code>). Without it, MCUboot verifies an image when it is installed and trusts the primary slot afterwards — exactly the "implicitly trusted" application from earlier in this post, written directly to flash by a debugger.</li>
  <li><strong>Fault-injection hardening</strong> (MCUboot's FIH profiles), if physical attacks are in scope. A single glitched branch in the signature check is the classic bypass; see <a href="/posts/voltage-glitching-side-channel-attacks/">voltage glitching and side-channel attacks</a>.</li>
  <li><strong>Encrypted images</strong>, if the image must stay confidential on external flash or in transit. Signing stops modification; it does not stop someone running <a href="/posts/binwalk-firmware-extraction/">binwalk</a> on your update file.</li>
  <li><strong>Lock the debug port</strong> once the chain is in place, or a debugger bypasses all of it.</li>
</ul>

<p>On Armv8-M parts, Trusted Firmware-M uses MCUboot as its BL2 to verify both the secure and non-secure images; <a href="/posts/trustzone-m-tf-m-firmware/">TrustZone-M and TF-M</a> covers how that chain extends into runtime isolation and attestation.</p>

<h2>The CRA reporting clock</h2>

<p>Under Article 14 of the CRA, a manufacturer has <strong>24 hours</strong> to send an early-warning notification of an actively exploited vulnerability to ENISA and the CSIRT of the member state where the manufacturer is established. Seventy-two hours for the full notification. Fourteen days to confirm whether mitigation is available.</p>

<p>A half-implemented secure boot turns one CVE into a fleet-wide reporting event. If your update channel is the only verification surface and that channel is bypassable, every device with the affected image is in scope.</p>

<h2>What to do on Monday</h2>

<ul>
  <li>Diagram your chain of trust. ROM → BL1 → BL2 → app. Mark every link with the key it uses and where that key lives.</li>
  <li>For every link without a verification step, write down the threat model that justifies skipping it. If you can't, it's a gap.</li>
  <li>Add anti-rollback. OTP fuses or a monotonic counter — pick one and burn it.</li>
  <li>Test the failure path. A debugger-attached flash write of a tampered image must drop you into recovery, not into a brick and not into the tampered image.</li>
</ul>

<p>Secure boot isn't "turn it on." It's "build the chain, test the chain, and accept that the chain is now part of your bill of materials."</p>
`;
