---
project: iotbastion.com
prd_version: 2
project_version: v1.G
status: active
owner: Vijo
last_updated: 2026-11-03
---

# iotbastion.com — PRD

## 1. Problem

Senior and staff embedded firmware engineers being held to EU Cyber
Resilience Act deadlines cannot find engineering-depth answers: vendors
publish marketing, academics publish theory, and content farms publish
listicles. None of it is written by someone who has debugged firmware on
a bench. The gap matters commercially because these engineers are also
the buyers for CRA-compliance tooling.

## 2. Users

Senior/staff embedded firmware engineers, 5–15 years experience, at
50–500 person hardware companies shipping connected products into the EU
(primary: industrial and premium consumer IoT, which the CRA covers;
secondary: automotive ECUs and medical telemetry, which the CRA excludes
and which are reached via UN R155 / ISO 21434 and MDR / FDA content). They hold $50–500/yr personal tool budget and influence $5K–$50K
team purchases. Full ICP statement lives in `AI_AGENTS.md § ICP` and
`lamill.toml [content]` — this PRD does not duplicate it.

## 3. Goals & non-goals

**Goals:**
- 2,500 engaged email subscribers and $1,000 MRR from a validated
  microSaaS within 12 months, with this site as primary distribution.
- Every published post is content a content farm could not produce —
  target ≥30% requiring first-hand firmware experience.
- Indexed, ranking coverage for CRA-compliance queries while Article 14
  reporting applies (since 2026-09-11) and ahead of the 2027-12-11
  conformity deadline.
- 10,000 Google impressions/month (set 2026-12-07; baseline ~140/28d).
  CRA terms alone cap near ~3k (§9); the v3 plan and its arithmetic are in
  §12 (estimate range ~1.2k–8k, not a forecast).

**Non-goals:**
- Shallow beginner content. Fundamentals pages (embedded-systems terms
  such as UART, GPIO, LDO, EEPROM) are in scope, decided 2026-12-08,
  because the low-KD, high-volume pool needed for the 10k goal is mostly
  fundamentals. They must be written at practitioner depth: real
  register/bus/timing detail, failure modes, and a link into the
  security or compliance clusters where a genuine one exists (relaxed
  2027-01-01: pure-electronics pages such as MOSFET vs BJT skip it
  rather than carry a forced link). A definition with nothing beyond it
  does not ship.
- Paid acquisition. Growth is organic search + owned email list.
- Multi-author or guest-post operation. Single-byline credibility is
  the asset.

## 4. Versions

Two-level versioning convention (canonical: `sites/portfolio/AI_AGENTS.md`):

- `vN` = major capability tier; SemVer-MAJOR semantics.
- `vN.X` = phase letter within a tier; internal slicing.

| Version | Theme | Acceptance |
|---|---|---|
| v0 | scaffold | local builds, CF wrangler.jsonc + public/_headers in place, repo initialized |
| v1 | publication live and indexable | Astro site deployed, real post bodies on every sitemap URL, clean canonical/schema surface, GSC coverage ≥90% |
| v2 | lead capture → product | keyword-mapped content clusters (§8) driving CRA checklist sign-ups; build-in-public posts feeding a validated SaaS wedge |
| v3 | winnable breadth | pages only for keywords that pass the §12 winnability test (low KD **and** weak page 1), plus indexing as its own workstream; per-URL GSC review at 4/8/12 weeks decides what continues |

## 5. Phases

| Phase | Theme | Features | Status |
|---|---|---|---|
| **v0.A** | scaffolded | `portfolio new bootstrap` ran; standard files written; git initialized | ✅ |
| **v1.A** | kickoff / decisions lock | retroactive row — no separate planning phase ran; v1 decisions (Astro over tanstack-start, CF Workers Static Assets, pnpm, v1 acceptance in §4) were locked during the port | ✅ |
| **v1.B** | Astro publication shipped | port tanstack-start → Astro; `index` / `about` / `cra-checklist` / `posts` / `posts/[slug]`; Header/Footer/EmailSignup/FAQ/ReadingProgress; `@astrojs/sitemap`; vitest smoke + seo suites; deployed to CF, 8/10 URLs indexed | ✅ |
| **v1.C** | real post bodies | every post has a real body: BadBox 2.0 rewritten from primary sources (out of draft, 2026-12-07); `fill-me` prompts removed 2026-12-08 and preserved in §11; `readTime` derived from body | ✅ |
| **v1.D** | canonical + head surface | emit canonicals with trailing slash to match sitemap and served URL; hoist title/description/canonical/OG from the five pages into `Layout.astro` props | ✅ |
| **v1.E** | structured data + social | `Article` JSON-LD on `posts/[slug]` (headline, datePublished, author) joined to the existing Organization/WebSite graph; site-wide `og:image` | ✅ |
| **v1.F** | author entity | `Person` schema + bylined author page; E-E-A-T footing for regulatory content | planned |
| **v1.G** | testimonial integrity | removed three invented endorsements with bracketed placeholder attributions from `cra-checklist.astro`; replaced with true copy stating no testimonials exist yet and what the checklist is not; retensed the expired reporting-date bullet | ✅ |
| **v1.H** | revision tracking | optional `updated`/`updatedISO` on post meta; byline shows "Updated …", emits `dateModified` + `article:modified_time` only when set. Original `date` never bumped (listing order stable). CRA post carries its 2026-09-19 revision (commit `95c551e`) | ✅ |
| **v1.I** | per-post FAQ | posts moved to one module each (`src/lib/bodies/<slug>.ts`, auto-registered via `import.meta.glob`); optional per-post `faq`; no FAQ section when absent. The shared CRA/secure-boot Q&As now live only on those two posts. `FAQPage` schema not added | ✅ |
| **v1.J** | soft-404 fix | `not_found_handling` → `"404-page"`; noindex `src/pages/404.astro` (no canonical, kept out of sitemap); test asserts the config. Same pass: internal links now carry the trailing slash (no 308 hop), dropped the footer link to the nonexistent `/rss.xml`, `‹FILL›` prompts stripped from production builds, `/posts/` no longer ships every post body as island props | ✅ |
| **v1.K** | content-integrity tests | vitest over the built `dist/`: every internal `href` resolves to a built page and ends in `/`; no sentence (>60 chars) repeats verbatim across post bodies. Both caught only by manual review in v3.D (23 links missing `/posts/`, one shared sentence) | planned |
| **v2.A** | kickoff / keyword-map lock | research done 2026-11-03 (§8). Lock: final post list, one target keyword per URL (no two URLs on the same term), checklist CTA per post. Build phases gated on v1.C + v1.J landing — no new URLs beside duplicate/soft-404 pages **Locked 2026-12-08 — see §10.** Gate overridden by operator ("finish all of v2"); v1.C still open. | ✅ |
| **v2.B** | JTAG cluster | expand the JTAG post (`reading-jtag-output-locked-out`) to also own `jtag` / `jtag interface`; new JTAG/SWD connector & pinout reference (`jtag connector`, `jtag pinout`, `jtag cable`); `jtag programmer` folded into the JTAG post (SERP 2026-12-07: non-shop results are "what is it / do I need one" Q&A); `jtag debugger` dropped — SERP is shopping (product carousel, 6 of 8 organic are shops/vendors). One target keyword per URL. Existing JTAG post already ranks ~16, so this is the cheapest lift Shipped 2026-12-08; first-hand additions tracked in §11. | ✅ |
| **v2.C** | /cra-checklist/ fix | page ranks ~66 as a ~200-word gated page on a SERP shared with clinical-research-associate and Community Reinvestment Act results. Put the Annex I items on-page as HTML; spell out "Cyber Resilience Act" in title + H1; keep the PDF as the email incentive. Owns `cra compliance checklist` / `cra checklist`; `cra compliance` stays with the v2.F hub Rewritten 2026-12-07: full Annex I / Art 13–14 / Annex VII checklist on-page, ~5,600 words, sourced to EUR-Lex. | ✅ |
| **v2.D** | threat-teardown series | finish BadBox 2.0 (v1.C, `badbox` 5,400 WW, KD 14) then one sourced post per named threat: BlueBorne, KRACK, Ripple20, BrakTooth, SweynTooth, URGENT/11 (§9). Firmware-engineer angle: what failed, what would have caught it, CRA mapping. No unsourced figures Shipped 2026-12-08; first-hand additions tracked in §11. | ✅ |
| **v2.E** | standards cluster | new posts: EN 18031 / RED cybersecurity for firmware engineers; IEC 62443-4-1/4-2 for device firmware teams; ISO 21434 + UN R155 from the ECU side; EN 303 645 vs EN 18031 vs CRA Shipped 2026-12-08; first-hand additions tracked in §11. | ✅ |
| **v2.F** | CRA hub + SBOM | retarget the existing CRA post as hub for `cyber resilience act` / `cra compliance`; new dated CRA timeline post (depends on v1.H `updated`); ENISA Single Reporting Platform walkthrough; expand SBOM post for `cra sbom`; new CycloneDX vs SPDX for firmware Shipped 2026-12-08; first-hand additions tracked in §11. | ✅ |
| **v2.G** | bench cluster | new posts: firmware extraction with binwalk on a real image; voltage glitching / side-channel bench post; TF-M / TrustZone-M; expand secure-boot post (`mcuboot`) and CAN post (`can bus hacking/attack/security`). Requires operator bench material — no synthesized bench detail Shipped 2026-12-08; first-hand additions tracked in §11. | ✅ |
| **v3.A** | kickoff / winnability lock | lock §12 keyword → URL list. Fix existing targets: timeline post off `cra deadline` (SERP is Canada Revenue Agency) onto `cyber resilience act timeline`; add `bootloader` (secure-boot post) and `what is can bus` (CAN post) as secondaries. Set per-URL review dates Done 2026-12-24: timeline retargeted, `bootloader` / `what is can bus` / Cortex 10-pin sections added, v3.B URLs locked (§10), `rtos` rechecked (§12). `openocd` SERP still unsettled (third sample returned only google.com redirect rows) — recheck before writing it in v3.B | ✅ |
| **v3.B** | on-topic quick wins | openocd, buildroot, stride threat model, firmware vs software, checksum vs CRC vs signature, UART, ECC for embedded, static analysis (§12 table A). Practitioner depth, each linking into JTAG / secure-boot / CRA clusters. OpenOCD + Buildroot need operator bench material Written 2026-12-24: 8 pages, 2,500–3,400 words each, every claim linked to a fetched primary source; first-hand additions in §11 | ✅ |
| **v3.C** | fundamentals I | volatile, ring buffer, ISR, SPI vs I2C, decoupling caps, SAR ADC, HIL, RISC vs CISC (§12 table B). 8 pages, published 2027-01-01 — URLs §10, first-hand additions §11. Scope for v3.C–v3.K: pages from §12 table B (24) and table C (49 kept from the extension sweep, 2026-12-24), 2k–10k-volume terms first (best measured ratio, §12); §3 depth rule applies. | ✅ |
| **v3.D** | fundamentals II | CAN FD, LIN, bitwise operators, bit masking, Matter over Thread, STM32 vs ESP32, LoRaWAN, Zigbee. 8 pages, published 2027-01-01 — URLs §10, first-hand additions §11. | ✅ |
| **v3.E** | fundamentals III | MOSFET switch, MOSFET vs BJT, NPN vs PNP, latch vs flip-flop, ASIC vs FPGA, 3D NAND, ESP32 vs Arduino, LoRaWAN range. 8 pages, published 2027-01-01 — URLs §10, first-hand additions §11. | ✅ |
| **v3.F** | op-amp + oscillator clusters | op-amp circuits hub, inverting/non-inverting, buffer, gain formula, integrator, summing; crystal (hub) + Colpitts. Standardised on MCP6002. 8 pages, published 2027-01-01 — URLs §10, first-hand additions §11. | ✅ |
| **v3.G** | security-adjacent + hubs | TRNG, ring oscillator, HMAC, Hamming code, endianness, pull-up/pull-down, PWM hub, RS-232 hub. 8 pages, published 2027-01-01 — URLs §10, first-hand additions §11. | ✅ |
| **v3.H** | fundamentals (remaining) | 8 pages from the 33 left in §12 tables B/C (incl. `arduino pwm`, `servo pwm`, `rs232 vs rs485` now that their hubs exist); URLs locked in §10 at phase start | planned |
| **v3.I** | fundamentals (remaining) | 8 pages from the 33 left in §12 tables B/C (incl. `arduino pwm`, `servo pwm`, `rs232 vs rs485` now that their hubs exist); URLs locked in §10 at phase start | planned |
| **v3.J** | fundamentals (remaining) | 8 pages from the 33 left in §12 tables B/C (incl. `arduino pwm`, `servo pwm`, `rs232 vs rs485` now that their hubs exist); URLs locked in §10 at phase start | planned |
| **v3.K** | fundamentals (remaining) | 9 pages from the 33 left in §12 tables B/C (incl. `arduino pwm`, `servo pwm`, `rs232 vs rs485` now that their hubs exist); URLs locked in §10 at phase start | planned |
| **v3.L** | indexing + links | request indexing per new URL; weekly coverage check. Gate: if <40% of v3 URLs indexed at 4 weeks, pause v3.H–v3.K and pursue relevant links (weak page-1 sites sit at DR 0–16 with ~50–130 referring domains). 4/8/12-week per-URL review: pos 11–20 → refresh + internal links; zero impressions at 12 weeks → stop that cluster | planned |

v1.D and v1.E shipped ahead of v1.C completing (commit `a9c2884`). The
original gating rule — fix the duplicate bodies before optimising how Google
reads them — still holds for the one post that remains duplicate, but the
canonical and schema work was independent of body content and there was no
reason to hold it. v1.F remains blocked on the byline question in §6.

## 6. Open questions

- *(append-only log; mark answered with date but never delete)*
- 2026-09-19 — `teardown-badbox-2-botnet` needs a device count with a source.
  Its own title says 10M and its excerpt says "a million"; both are unsourced
  and they contradict each other. Blocks the last `placeholderBody`.
  **Answered 2026-12-07:** both have primary sources measuring different
  things — HUMAN Satori ~1M (Mar 2025), Google's S.D.N.Y. complaint "more
  than ten million" (Apr 2025). The post tabulates both; the title carries
  no number.
- 2026-09-19 — Should a revised post keep its original `date` (and gain a
  separate `updated`), or have `date` bumped? Bumping reorders the listing,
  which renders in array order. Drives v1.H. **Answered 2026-12-07:** keep
  `date`, add `updated` (v1.H). Listing now sorts newest-first by `dateISO`.
- 2026-09-16 — Does the `lamill project seo` blocker list read a different
  inspection result than its coverage list? Coverage reports `/about/` and
  `/posts/` as `submitted_indexed` while the blocker list calls both
  "URL is unknown to Google" in the same run. Tooling question, not a
  site question — belongs to `sites/portfolio`, logged here because it
  affects how this site's SEO state is read.
- 2026-09-16 — Byline is "Vik Thomas" (`src/layouts/Layout.astro` author
  meta) while repo authorship is Vijo Cherian. Intentional pen name? v1.F
  needs the answer before a `Person` entity and author page are published.

## 7. SEO surface — 2026-09-16 audit

Verified against the live site and source on 2026-09-16. GSC 28d at time
of audit: 79 impressions, 1 click, 1.3% CTR, average position 67.1;
sitemap 10 URLs, 8/10 inspected URLs indexed.

**Status as of 2026-09-19:** the canonical finding and the structured-data /
og:image findings below are fixed in `a9c2884` and verified against emitted
HTML (10/10 canonicals now match their sitemap entry). The duplicate-content
finding is 4/5 fixed in `a03b643`. Findings are left as written — this is an
audit record, not a task list.

**Duplicate thin content (drives v1.C).** `src/lib/posts.ts:14` defines
`placeholderBody` (899 chars) and assigns it to five of six posts at
lines 118, 129, 140, 151, 162. Only `secure-boot-isnt-just-turn-it-on`
carries authored content (`secureBootBody`, 3736 chars). All five
placeholder pages serve the identical string "placeholder content below
so the template can be reviewed" in production. Rendered whole-page word
counts: secure-boot 833, jtag 429, `/posts/` 418, homepage 496 — the
placeholder posts are mostly shared chrome. The two
`discovered_not_indexed` URLs are a duplicate-content outcome, not
crawl-budget starvation as the GSC hint suggests.

**Canonical points at a redirect (drives v1.D).** Canonicals are emitted
without a trailing slash (`src/pages/posts/[slug].astro:35`,
`index.astro:16`, `about.astro:12`, `posts/index.astro:13`,
`cra-checklist.astro:27`), but the host 308-redirects the no-slash form
to the slash form and `@astrojs/sitemap` lists the slash form. Verified:
`/posts/sbom-for-embedded-firmware` → 308 →
`/posts/sbom-for-embedded-firmware/`, while that page's canonical is the
no-slash URL. Every page therefore self-canonicalizes to a redirect
target that disagrees with the sitemap.

**Missing structured data and social image (drives v1.E).** Zero
`og:image` occurrences across the four pages probed; `public/` holds only
`favicon.svg`. JSON-LD exists on the homepage only (Organization +
WebSite) — posts expose no author or date entity.

**Ruled out.** The React `client:load` header still emits nav links into
static HTML (13 internal links on the homepage), so crawlability is not a
factor.

## 8. Keyword map — 2026-11-03

Pulled via treg on 2026-11-03. Volume = DataForSEO Google Ads monthly
searches (worldwide English / US). KD = DataForSEO Labs organic keyword
difficulty, US, 0–100. KD 0 or `–` often means insufficient SERP data, not
a guaranteed easy ranking. Feeds v2.A; re-pull before locking if stale.
JTAG rows pulled 2026-12-07 (DataForSEO Labs related_keywords, US only — `–` = WW not pulled).

| Cluster | Keyword | Vol WW / US | KD | Phase |
|---|---|---|---|---|
| JTAG | jtag | – / 5,400 | 17 | v2.B |
| | jtag interface | – / 210 | 14 | v2.B |
| | jtag connector | – / 880 | 8 | v2.B |
| | jtag pinout | – / 390 | 9 | v2.B |
| | jtag cable | – / 210 | 10 | v2.B |
| | jtag debugger | – / 390 | 13 | v2.B |
| | jtag programmer | – / 390 | 9 | v2.B |
| RED / EN 18031 | en 18031 | 1,600 / 110 | 0 | v2.E |
| | en 18031-1 | 590 / 50 | 0 | v2.E |
| | red cybersecurity | 390 / 40 | 0 | v2.E |
| | etsi en 303 645 | 1,000 / 70 | 4 | v2.E |
| Industrial | iec 62443-4-1 | 1,900 / 140 | 11 | v2.E |
| | iec 62443-4-2 | 1,900 / 170 | 11 | v2.E |
| Automotive | iso 21434 | 5,400 / 480 | 0 | v2.E |
| | un r155 | 880 / 50 | 0 | v2.E |
| CRA | cyber resilience act | 27,100 / 1,300 | 32 | v2.F |
| | cra compliance | 1,600 / 390 | 22 | v2.F |
| | cra sbom | 390 / 30 | 9 | v2.F |
| | cyber resilience act timeline | 170 / 40 | 16 | v2.F |
| | enisa single reporting platform | 210 / 20 | – | v2.F |
| SBOM | cyclonedx | 6,600 / 880 | 19 | v2.F |
| | spdx vs cyclonedx | 210 / 50 | 0 | v2.F |
| Bench | binwalk | 8,100 / 1,300 | 13 | v2.G |
| | side channel attack | 6,600 / 1,600 | 10 | v2.G |
| | voltage glitching | 320 / 90 | 0 | v2.G |
| | fault injection attack | 260 / 50 | 5 | v2.G |
| | arm trustzone | 1,600 / 260 | 14 | v2.G |
| | trusted firmware-m | 210 / 20 | 14 | v2.G |
| | mcuboot | 1,600 / 260 | 21 | v2.G |
| | can bus hacking | 320 / 90 | 10 | v2.G |
| | can bus attack | 170 / 40 | 0 | v2.G |
| | can bus security | 70 / 20 | 9 | v2.G |

**Rejected:** `hardware security module` (90,500 / 18,100, KD 30 —
enterprise/payments HSM intent); `vulnerability disclosure policy` (KD 67);
`psa certified` (volume is trading-card grading); `eu cra` (KD 40,
ambiguous acronym).

## 9. Breadth research — 2026-12-07

Pulled via treg (DataForSEO Labs related_keywords + Google Ads volume).
Volume = WW monthly searches; KD = US Labs difficulty (0 / blank often =
insufficient data). Sample terms only — upper bound, not an impression
forecast. Raw JSON was kept in session scratch, not the repo.

**CRA family sizing.** 94 terms, ~37,320 WW/mo; 82% is two head terms —
`cyber resilience act` 27,100 (KD 32; US 1,300 + UK 1,600, rest mostly
non-English) and `eu cyber resilience act` 3,600 (KD 33). KD ≤ 25 share is
only ~3,220 (cra compliance 1,900/KD 19, cra deadline 480/20, cra sbom
390/9, timeline 170/16, requirements 140/25, risk assessment 140/0). CRA
alone cannot reach 10k impressions/month.

| Cluster | Sample terms — WW vol (KD) | KD≤25 sum | Phase |
|---|---|---|---|
| Threat teardowns | badbox 5,400 (14), blueborne 1,600 (8), krack attack 1,000 (14), ripple20 210 (0), braktooth 210 (11), sweyntooth 140 (0), urgent/11 70 (4) | ~8,630 | v2.D |
| Tool pages | openocd 8,100 (25), buildroot 8,100 (14), flashrom 2,900 (7), rauc 1,900 (13), hawkbit 1,900 (14), jtagulator 1,000 (7), router uart 590 (10), emba firmware 480 (5), eeprom dump 390 (0), firmadyne 260 (0) | ~25,620 | openocd, buildroot → v3.B; rest deferred (§12) |
| Secure dev + disclosure | stride threat model 6,600 (19), misra c 4,400 (14), sesip 2,400 (6), stack canary 1,300 (1), cert c 880 (7), security.txt 6,600 (–) | ~15,580 + security.txt | stride → v3.B; rest deferred (§12) |
| Root of trust | secure element 1,000 (12), root of trust 1,000 (8), psa api 880 (10), chain of trust 720 (23), atecc608 720 (17), anti rollback 590 (0), measured boot 480 (2), hardware root of trust 480 (7), tf-m 480 (0), se050 390 (11) | ~6,740 | deferred (§12) |
| Non-EU laws | psti 3,600 (12), cyber trust mark 590 (11), ul 2900 320 (0), uk psti 210 (10), sb-327 140 (0), nistir 8259 140 (0) | ~5,000 | deferred (§12) |
| Checklist | cra checklist 70, cyber resilience act checklist 40, cra compliance checklist 30 | ~140 | v2.C |

**Rejected (no demand):** CRA × Annex III product-category pages (0–30
each), per-country market-surveillance/CSIRT pages (0–20), article-by-article
explainers beyond Art 14 (210) / Annex I (140), per-component CVE pages
(0–10). **Wrong intent:** `secure boot` / `tpm 2.0` (Windows), `puf`
(Ads grouping artefact), st-link / j-link / saleae (navigational),
`jtag debugger` (shopping SERP). `nis2` 74,000 (KD 24) governs
organisations, not products — off-audience unless the operator decides
otherwise.

## 10. Keyword → URL lock (v2.A) — 2026-12-08

One primary target per URL; secondaries listed must not be primary anywhere
else. ‹FILL› = operator-owed bench/first-hand blocks (stripped in production
builds, so pages ship complete without them).

| URL | Primary | Secondaries | ‹FILL› |
|---|---|---|---|
| /cra-checklist/ | cra compliance checklist | cra checklist, cyber resilience act checklist | 0 |
| /posts/eu-cra-what-every-embedded-engineer-should-know/ | cra compliance | cyber resilience act, cra requirements, what is the cyber resilience act, cra article 14 | 0 |
| /posts/cyber-resilience-act-timeline/ | cyber resilience act timeline | cra timeline, eu cra timeline, cyber resilience act 2027 (`cra deadline` dropped v3.A: Canada Revenue Agency SERP) | 0 |
| /posts/enisa-single-reporting-platform-walkthrough/ | enisa single reporting platform | cra reporting obligations, cra vulnerability reporting | 0 |
| /posts/sbom-for-embedded-firmware/ | sbom tools | cra sbom, sbom meaning, sbom example, sbom for rtos | 0 |
| /posts/cyclonedx-vs-spdx-firmware/ | cyclonedx | spdx vs cyclonedx | 0 |
| /posts/en-18031-red-cybersecurity-firmware/ | en 18031 | en 18031-1, red cybersecurity | 0 |
| /posts/en-303-645-vs-en-18031-vs-cra/ | etsi en 303 645 | — | 0 |
| /posts/iec-62443-4-1-4-2-device-firmware/ | iec 62443-4-2 | iec 62443-4-1 | 0 |
| /posts/iso-21434-un-r155-ecu-firmware/ | iso 21434 | un r155 | 0 |
| /posts/reading-jtag-output-locked-out/ | jtag | jtag interface, jtag programmer | 0 |
| /posts/jtag-swd-connector-pinout-reference/ | jtag connector | jtag pinout, jtag cable, arm cortex 10-pin swd connector (v3.A) | 0 |
| /posts/teardown-badbox-2-botnet/ | badbox | badbox 2.0 | 0 |
| /posts/teardown-blueborne-bluetooth/ | blueborne | — | 0 |
| /posts/teardown-krack-wpa2/ | krack attack | — | 0 |
| /posts/teardown-ripple20-treck/ | ripple20 | — | 0 |
| /posts/teardown-braktooth-bluetooth-classic/ | braktooth | — | 0 |
| /posts/teardown-sweyntooth-ble/ | sweyntooth | — | 0 |
| /posts/teardown-urgent-11-ipnet/ | urgent/11 | — | 0 |
| /posts/binwalk-firmware-extraction/ | binwalk | — | 0 |
| /posts/voltage-glitching-side-channel-attacks/ | side channel attack | voltage glitching, fault injection attack | 0 |
| /posts/trustzone-m-tf-m-firmware/ | arm trustzone | trusted firmware-m, tf-m | 0 |
| /posts/secure-boot-isnt-just-turn-it-on/ | mcuboot | secure boot linux, bootloader (v3.A) | 0 |
| /posts/can-bus-security-weak-points/ | can bus hacking | can bus attack, can bus security, what is can bus (v3.A) | 0 |

**v3.B URLs (locked 2026-12-24, published 2026-12-24):**

| URL | Primary | Secondaries |
|---|---|---|
| /posts/stride-threat-model-embedded/ | stride threat model | stride threat modeling |
| /posts/openocd-guide/ | openocd | openocd jtag, openocd swd |
| /posts/buildroot-embedded-linux/ | buildroot | buildroot vs yocto |
| /posts/firmware-vs-software/ | firmware vs software | firmware, what is firmware |
| /posts/checksum-vs-crc-vs-signature/ | checksum | crc, checksum vs crc |
| /posts/uart-explained/ | uart what is | uart, uart protocol |
| /posts/elliptic-curve-cryptography-embedded/ | elliptic curve cryptography | ecc, ecdsa |
| /posts/static-analysis-embedded-c/ | static analysis | static code analysis |

**v3.C URLs (locked 2027-01-01).** Picked from §12 table B, WW
2k–10k band first (best measured ratio).

| URL | Primary | Secondaries |
|---|---|---|
| /posts/volatile-keyword-in-c/ | volatile keyword in c | volatile in c |
| /posts/ring-buffer-embedded-c/ | ring buffer | circular buffer |
| /posts/interrupt-service-routine/ | what is an interrupt service routine | isr, interrupt handler |
| /posts/spi-vs-i2c/ | spi vs i2c | what is spi |
| /posts/decoupling-capacitors/ | decoupling capacitor | bypass capacitor |
| /posts/sar-adc-successive-approximation/ | successive approximation adc | sar adc |
| /posts/hardware-in-the-loop-testing/ | hardware in the loop | hil testing |
| /posts/risc-vs-cisc/ | risc vs cisc | — |

**v3.D URLs (locked 2027-01-01).** 2k–10k WW band, embedded/security-adjacent first; `rs232 vs rs485` held back so it doesn't pre-empt the RS-232 page.

| URL | Primary | Secondaries |
|---|---|---|
| /posts/can-fd/ | can fd | can and can fd |
| /posts/lin-bus/ | lin bus | what is lin bus |
| /posts/bitwise-operators-in-c/ | bitwise operators in c | bitwise in c, bitwise xor in c |
| /posts/bit-masking-in-c/ | bitwise mask | bit masking |
| /posts/matter-over-thread/ | matter over thread | — |
| /posts/stm32-vs-esp32/ | stm32 vs esp32 | — |
| /posts/what-is-lorawan/ | lorawan meaning | what is lorawan |
| /posts/what-is-zigbee/ | what is zigbee | — |

**v3.E URLs (locked 2027-01-01).** §12 table C, 2k–10k WW band (table B has no band terms left). PWM variants (`arduino pwm`, `servo pwm`) held until the PWM head page exists; op-amp pages held to ship as one cluster.

| URL | Primary | Secondaries |
|---|---|---|
| /posts/mosfet-as-a-switch/ | mosfet as a switch | mosfet switch, mosfet as switch circuit |
| /posts/mosfet-vs-bjt/ | mosfet vs bjt | mosfet vs transistor |
| /posts/npn-vs-pnp-transistor/ | pnp vs npn transistor | pnp transistor |
| /posts/latch-vs-flip-flop/ | latches vs flip flop | — |
| /posts/asic-vs-fpga/ | asic vs fpga | — |
| /posts/3d-nand-flash/ | 3d nand flash | — |
| /posts/esp32-vs-arduino/ | esp32 vs arduino | — |
| /posts/lorawan-range/ | lorawan range | — |

**v3.F URLs (locked 2027-01-01).** The held op-amp cluster shipped together (hub: op-amp-circuits), plus the oscillator pair with crystal-oscillator as hub. `op amp gain formula` and `summing op amp` sit below the 2k band but complete the cluster.

| URL | Primary | Secondaries |
|---|---|---|
| /posts/op-amp-circuits/ | op amp circuits | op amp configurations |
| /posts/inverting-vs-non-inverting-op-amp/ | inverting and non inverting op amp | non inverting op amp, inverting op amp |
| /posts/op-amp-buffer/ | buffer op amp | voltage follower op amp |
| /posts/op-amp-integrator/ | op amp integrator | — |
| /posts/summing-op-amp/ | summing op amp | — |
| /posts/op-amp-gain-formula/ | op amp gain formula | — |
| /posts/crystal-oscillator/ | crystal oscillator | oscillator circuit |
| /posts/colpitts-oscillator/ | colpitts oscillator | — |

**v3.G URLs (locked 2027-01-01).** Security-adjacent pages first (TRNG, HMAC, Hamming, ring oscillator as the TRNG entropy source), plus the two hubs that unblock held pages: PWM (then `arduino pwm`, `servo pwm`) and RS-232 (then `rs232 vs rs485`). Table C `crc` is **not** a separate page: `crc` is already a secondary of /posts/checksum-vs-crc-vs-signature/ (§10), so a second URL would cannibalise it.

| URL | Primary | Secondaries |
|---|---|---|
| /posts/true-random-number-generator/ | true random number generator | trng |
| /posts/hmac/ | hmac hash | hmac-sha-256 |
| /posts/hamming-code/ | hamming code | — |
| /posts/ring-oscillator/ | ring oscillator | — |
| /posts/endianness/ | little endian big endian | little endian, big endian |
| /posts/pull-up-vs-pull-down-resistor/ | pull up pull down resistor | pull down resistor, pull-up vs pull-down resistor, pull-up resistor arduino |
| /posts/pwm-pulse-width-modulation/ | pwm pulse width modulation | pwm |
| /posts/rs-232/ | rs232 | rs-232 |

Review dates for every v3 URL: 4, 8 and 12 weeks after its publish date
(v3.L). v3.A retargets above: 2027-01-21 / 02-18 / 03-18.

All ‹FILL› blocks removed 2026-12-08 (operator decision); the prompts are
preserved in §11 for adding the bench detail back later.

## 11. First-hand additions backlog — removed ‹FILL› prompts (2026-12-08)

The operator chose to ship v2 without first-person bench detail rather than
leave placeholders. Each prompt below marks where the author's own
experience would make the page something a content farm could not produce
(§3 goal: ≥30% first-hand). To add one back: write it into the post body at
the matching section, set `updated` / `updatedISO` on the post (v1.H), and
delete the line here. Never synthesize these — they are the author's only.

**/posts/binwalk-firmware-extraction/**
- [ ] Run steps 1–3 on one real image you are allowed to publish output from (your own product's update file, or a vendor image whose licence allows redistribution — name it, with version and download URL). Paste the actual binwalk scan table, the actual entropy PNG, and the top-level tree -L 2 of the extraction directory. Note the binwalk version (binwalk --version). Do not reconstruct any of it.
- [ ] One real flash read from your bench: the board (or a generic description if under NDA), the flash part number, the programmer and clip, the exact flashrom command line you ran, and whether you had to hold the SoC in reset. A photo of the clip on the chip. Then the binwalk scan of that dump next to the scan of the same product's update file, and what the dump contained that the update file did not.
- [ ] From your own work: one thing binwalk found in a shipping (or near-shipping) image that should not have been there — the category of finding, how it got into the build, and the build-system change that stopped it recurring. Anonymise as needed. This is the paragraph a content farm cannot write.

**/posts/can-bus-security-weak-points/**
- [ ] The two paragraphs above are drawn from what you already state publicly on /about (motor control and connected industrial gear, Cortex-M class, RTOS or bare metal, about ten years, last four spent adding connectivity to existing products) — check they are right, then add the part only you have: the bus topologies you actually shipped, and one incident where CAN's trust model caused a real problem on the bench or in the field. One or two paragraphs. The analysis below is generic without it.
- [ ] A real capture from your bench: the setup (adapter, bitrate, which product bus), a short candump -tA excerpt pasted verbatim, and what you learned from cansniffer about which identifiers carry which signals. Then one controlled experiment you actually ran on the bench — injection, replay or a flood — and exactly what the receiving node did, with the log. Anonymise identifiers if needed; do not reconstruct.
- [ ] Your view on what is actually deployable on a constrained part: where the MAC cost landed in your timing budget, or why you concluded monitoring was the pragmatic answer instead. One or two paragraphs, concrete about the part and the loop rate.

**/posts/cyclonedx-vs-spdx-firmware/**
- [ ] Which format you chose for your own firmware and the one thing that decided it (a customer requirement, Dependency-Track, your build system's default). One short paragraph; readers want to know which way a practitioner actually went.

**/posts/en-18031-red-cybersecurity-firmware/**
- [ ] A real EN 18031 assessment you have been through or watched: which mechanism took the longest to document, which decision-tree branch the lab challenged, and what you would inventory earlier next time.

**/posts/en-303-645-vs-en-18031-vs-cra/**
- [ ] If you have taken a product from an EN 303 645 assessment to EN 18031: which provisions mapped cleanly, which needed rework, and roughly how much of the original evidence survived.

**/posts/enisa-single-reporting-platform-walkthrough/**
- [ ] — If you have registered as an Assigned Representative or filed a notification on the SRP, describe it: how long EU Login + registration took, which screens or fields slowed you down, and anything the AR manual did not prepare you for. Only first-hand detail; leave this out if you have not used the platform.

**/posts/eu-cra-what-every-embedded-engineer-should-know/**
- [ ] — How this actually landed in your organisation: who first raised the CRA internally, whether it came from engineering or from sales losing an EU deal, and what the first concrete change was. One or two paragraphs. Readers are trying to calibrate whether their own company's reaction is normal.

**/posts/iec-62443-4-1-4-2-device-firmware/**
- [ ] A concrete account from your own bench of mapping a real device to 62443-4-2: which EDR requirement was hardest on the MCU you used (boot authenticity, tamper detection, key provisioning), what it cost in flash, cycles or BOM, and what you told the assessor where you fell short.

**/posts/iso-21434-un-r155-ecu-firmware/**
- [ ] From your own ECU work: the clause of a real cybersecurity interface agreement that caused the most argument (who owns vulnerability monitoring after SOP, who pays for the penetration test, which TARA assumptions the supplier was asked to accept), and how it was resolved.

**/posts/jtag-swd-connector-pinout-reference/**
- [ ] One real header hunt from your own bench: the device (or class of device), what the pads looked like, which of the steps above identified it, and what the probe saw on first connect. Two short paragraphs. Real details only, no invented part numbers or readings.
- [ ] Your actual cable kit: which adapters and flying-lead sets you keep with the probe, and the one cable mistake that has cost you the most time. One or two sentences each, no prices.

**/posts/reading-jtag-output-locked-out/**
- [ ] Paste real chain-scan output from one of your own boards (OpenOCD or your probe's tool): the detected IDCODEs and IR lengths, with the board and parts named. Real output only. One or two sentences on what it told you.
- [ ] Which probe(s) you actually keep on the bench for this kind of recovery work, and the one reason you reach for each. One or two sentences, no prices.
- [ ] One concrete brick from your own bench: which part, which lock state you were actually in, what you tried in what order, and what finally told you the answer. Two or three paragraphs. This is the section a reader cannot get anywhere else, and the reason the post exists.

**/posts/sbom-for-embedded-firmware/**
- [ ] Your own toolchain reality: which build system you generate from, what your worst undocumented component actually was, and how long the first honest inventory of a shipping image took you. Two paragraphs. The concrete number is what makes the argument land, because every reader is quietly guessing at their own.

**/posts/secure-boot-isnt-just-turn-it-on/**
- [ ] Your MCUboot bring-up on a real part: the MCU, MCUboot version, upgrade mode and why you chose it, your actual flash map (slot sizes, scratch), the exact imgtool sign line from your build, and the UART log of a test swap, a deliberate crash before confirmation, and the revert on the next boot — verbatim. If you implemented the security counter, say where it lives (which OTP / counter) and how you tested that an older image is refused.

**/posts/teardown-badbox-2-botnet/**
- [ ] one or two paragraphs from your own bench: how images actually got onto boards at a contract manufacturer you've worked with (who held the image, who held signing keys, what end-of-line test ran), and whether that process would have noticed a substituted image. Skip it if you have nothing first-hand; the post stands without it.

**/posts/teardown-blueborne-bluetooth/**
- [ ] if you've shipped or maintained an embedded Linux product with Bluetooth: which kernel version the vendor BSP was pinned to, and what it actually took to get a stack fix like this into a field update (backport vs. kernel bump, who owned it, how long). One paragraph. Optional.

**/posts/teardown-braktooth-bluetooth-classic/**
- [ ] If you have integrated an ESP32 or another Bluetooth Classic part, describe whether you could tell which controller firmware version your shipped units were running, and how you would have pushed the BrakTooth fix to them. One paragraph.

**/posts/teardown-krack-wpa2/**
- [ ] if you were on a product team in October 2017: how you found out which Wi-Fi stack and version your products used, whether a module/SoC vendor fix existed, and how long it took to reach devices. One paragraph. Optional.

**/posts/teardown-ripple20-treck/**
- [ ] If you have ever had to answer "are we affected by Ripple20?" (or an equivalent stack CVE) for a real product line, describe how long it took and where the answer actually came from: SBOM, supplier email, or grepping a binary. One paragraph.

**/posts/teardown-sweyntooth-ble/**
- [ ] If you have shipped a BLE product on one of these SoC families, say what your path from "vendor posts a new SDK" to "devices in the field run it" actually looked like: how often you rebased, and whether a ROM-resident stack ever forced a workaround. One paragraph.

**/posts/teardown-urgent-11-ipnet/**
- [ ] If you have shipped on VxWorks, INTEGRITY or another commercial RTOS, describe how your team would have learned which network stack (and which version) was in a given product line in 2019. One paragraph; the honest answer is the useful one.

**/posts/trustzone-m-tf-m-firmware/**
- [ ] Your bring-up: the board and TF-M version (tag), the exact build commands that worked, the isolation level and profile you chose, and the UART boot log from BL2 through TF-M to the non-secure application, pasted verbatim. Then the measured footprint from your build (flash and RAM for BL2, SPE and NSPE, from the map files) — your numbers only.
- [ ] One integration problem you actually hit (a peripheral left on the wrong side of the PPC, a DMA that could reach secure SRAM, an RTOS context-switch issue with secure calls, a NS pointer the secure side trusted) and how you found it.

**/posts/voltage-glitching-side-channel-attacks/**
- [ ] Your bench run. The target (part number and board), what you glitched (a password loop, an RDP check, a signature-check branch), the rig (ChipWhisperer model or custom; which supply rail; decoupling removed or not), and a photo. The parameter region where you observed faults and the outcome counts from your own log — successes, resets, no-effect — exactly as recorded, with the number of attempts. A screenshot of the result plot. If you did not get a successful glitch, say so; that is useful data too.
- [ ] If you ran CPA: the target, the number of traces captured, and the trace count at which the correct key byte became distinguishable in your run, with the correlation plot. Your numbers only.
- [ ] Your judgement call from real products: where you have drawn the line between "physical attacks are in scope" and "out of scope", and what made the difference (asset value, field access, fleet key versus per-device key). One paragraph.

**/posts/openocd-guide/** (v3.B)
- [ ] A real start-up log from your probe and board, with `openocd --version`.
- [ ] One real connection failure: exact log line and the fix.
- [ ] Photo of SWD wiring with reset, illustrating `connect_assert_srst`.
- [ ] `program` time on a named part at two `adapter speed` values.
- [ ] Your production debug-lock policy and how field returns are analysed.

**/posts/buildroot-embedded-linux/** (v3.B)
- [ ] Clean-build time and image size for one defconfig on your hardware.
- [ ] Real `make legal-info` warnings and a trimmed `pkg-stats` CVE excerpt.
- [ ] A real `_IGNORE_CVES` justification.
- [ ] Why you chose Buildroot or Yocto for a real product.

**/posts/stride-threat-model-embedded/** (v3.B)
- [ ] Photo of a real DFD whiteboard session.
- [ ] A real STRIDE finding on a shipped device (e.g. external SPI flash dumped with a clip).
- [ ] Redacted excerpt of a real CRA technical-file risk table.

**/posts/static-analysis-embedded-c/** (v3.B)
- [ ] Real `-fanalyzer` / Cppcheck / clang-tidy output on the example, with versions.
- [ ] Warning counts before/after a baseline on a real firmware tree.
- [ ] Common false positives on vendor HAL code and how they were suppressed.

**/posts/firmware-vs-software/** (v3.B)
- [ ] A real firmware SBOM excerpt (RTOS, HAL, TLS, bootloader) next to the app-only SBOM it replaced.
- [ ] Flash-map numbers from a real A/B OTA layout.
- [ ] A logged rollback event.
- [ ] A `dfu-util -l` listing from a real device.

**/posts/uart-explained/** (v3.B)
- [ ] Logic-analyzer capture of a real boot console, baud derived from the narrowest pulse.
- [ ] Finding TX on a real product's unlabeled pads.
- [ ] A real U-Boot autoboot banner, then the same board with `bootdelay=-2`.
- [ ] Measured baud error, RC oscillator vs crystal.

**/posts/checksum-vs-crc-vs-signature/** (v3.B)
- [ ] Measured cycles, bitwise vs table CRC-32 on a named MCU.
- [ ] Hardware CRC peripheral config matching CRC-32/ISO-HDLC on a specific part.
- [ ] Bench demo of a forged-CRC update passing a CRC-only bootloader.

**/posts/elliptic-curve-cryptography-embedded/** (v3.B)
- [ ] Measured P-256 vs Ed25519 verify time and code size on a named Cortex-M (software vs hardware PKA).
- [ ] An HSM-backed imgtool signing setup.
- [ ] A trace of a non-constant-time scalar multiplication.

**/posts/volatile-keyword-in-c/** (v3.C)
- [ ] The -O2 flag hang reproduced on a real Cortex-M board with arm-none-eabi-gcc.
- [ ] A logic-analyzer capture of the register read-modify-write race.

**/posts/ring-buffer-embedded-c/** (v3.C)
- [ ] Measured worst-case main-loop latency on a target, replacing the 10 ms sizing example.
- [ ] Drop counts at 115200 baud with a deliberately slow consumer.

**/posts/interrupt-service-routine/** (v3.C)
- [ ] Scope capture of an ISR re-entering when its flag is cleared last.
- [ ] Measured entry latency and tail-chain savings on a real Cortex-M4.
- [ ] The 64-bit tick tear forced by pre-loading the counter near 0xFFFFFFFF.

**/posts/spi-vs-i2c/** (v3.C)
- [ ] Logic-analyzer capture of a mode-0 device read in mode 1.
- [ ] Rise time vs the 300 ns limit for several pull-up values.
- [ ] A real SDA-stuck-low recovery trace; a flashrom in-circuit SPI flash read.

**/posts/decoupling-capacitors/** (v3.C)
- [ ] Scope capture of VDD droop with the 100 nF fitted vs removed.
- [ ] An ESP32 brownout on TX with an undersized bulk cap.
- [ ] LCR reading of a 4.7 µF 0402 at 3.3 V bias.

**/posts/sar-adc-successive-approximation/** (v3.C)
- [ ] Measured divider readings at 3, 15 and 28 sampling cycles.
- [ ] VREF ripple vs code spread; aliasing with and without the RC filter.

**/posts/hardware-in-the-loop-testing/** (v3.C)
- [ ] Measured trip latency from fault injection to gates-safe.
- [ ] Scope capture of a flaky plant-model staircase; a real BKIN nuisance-trip profile.

**/posts/risc-vs-cisc/** (v3.C)
- [ ] Real arm-none-eabi-gcc (Thumb) and rv32imc disassembly of the worked example, with byte sizes.

**/posts/can-fd/** (v3.D)
- [ ] Scope capture of the FDF→res loop delay and SSP with TDC on/off at 5 Mbit/s.
- [ ] Analyzer traces of an ISO vs non-ISO CRC failure and a Classical node destroying an FD frame.

**/posts/lin-bus/** (v3.D)
- [ ] Logic-analyzer capture of a real break, sync and PID decode.
- [ ] Measured responder RC drift against the 11-bit break threshold; a spoofed go-to-sleep demo.

**/posts/bitwise-operators-in-c/** (v3.D)
- [ ] arm-none-eabi-gcc output for `1u << n` with n=32 on a Cortex-M4; target-side UBSan output.

**/posts/bit-masking-in-c/** (v3.D)
- [ ] Scope capture of a BSRR write vs an ODR read-modify-write.
- [ ] Real-hardware demo of an RMW lost to an ISR; a bit-band alias write toggling PA5.

**/posts/matter-over-thread/** (v3.D)
- [ ] chip-tool log of commissioning stalling without a border router.
- [ ] Measured current at 5 s vs 60 min slow poll; BDX OTA transfer time on a real mesh.

**/posts/stm32-vs-esp32/** (v3.D)
- [ ] Measured deep-sleep current, S3/C6 vs U585 Stop 2.
- [ ] SPI-clip dump of an unencrypted ESP32 module through binwalk; ADC noise histograms; `idf.py efuse-summary` before/after release mode.

**/posts/what-is-lorawan/** (v3.D)
- [ ] Measured airtime vs the derived table; a network-server log rejecting frames after an ABP counter reset.

**/posts/what-is-zigbee/** (v3.D)
- [ ] Sniffer capture of a default-key join vs an install-code join; packet loss on ch 18 vs 25 near a busy AP.

**/posts/mosfet-as-a-switch/** (v3.E)
- [ ] Scope capture of the gate edge through 470 Ω; drain spike with and without the flyback diode.
- [ ] Measured FDN337N temperature at 1.5 A; PA13 load current during reset.

**/posts/mosfet-vs-bjt/** (v3.E)
- [ ] Measured VCE with 220 Ω vs 4.7 kΩ base resistors; relay release time, BJT vs MOSFET.

**/posts/npn-vs-pnp-transistor/** (v3.E)
- [ ] Scope of the PNP base with a 3.3 V GPIO high on a 5 V rail; turn-off time with and without the base-emitter resistor.

**/posts/latch-vs-flip-flop/** (v3.E)
- [ ] Logic-analyzer capture of a '373 race-through; RP2040 PIO synchronizer latency with bypass on/off.

**/posts/asic-vs-fpga/** (v3.E)
- [ ] Dump an unencrypted 7-series bitstream from SPI flash with flashrom and load it on a second board; confirm readback blocked at Level1.

**/posts/3d-nand-flash/** (v3.E)
- [ ] `mtdinfo` / `ubinfo` from a real board; kernel ECC stats after an accelerated read-disturb run.

**/posts/esp32-vs-arduino/** (v3.E)
- [ ] Measured ESP32-S3 VOH into an Uno input; esptool dump of an Arduino-built image showing plaintext credentials; Nano ESP32 deep-sleep current.

**/posts/lorawan-range/** (v3.E)
- [ ] RSSI/SNR drive test at SF7 vs SF12 from one gateway; basement vs ground-floor packet success; PCB antenna VSWR in and out of the enclosure.

**/posts/op-amp-circuits/** (v3.F)
- [ ] Scope capture of an LM358B follower clipping on 3.3 V vs the MCP6002; comparator-mode delay vs a real comparator; transimpedance ringing with and without CF.

**/posts/inverting-vs-non-inverting-op-amp/** (v3.F)
- [ ] Measured −3 dB point at gain −1 vs +2 on an MCP6002; measured offset of the gain-1001 stage.

**/posts/op-amp-buffer/** (v3.F)
- [ ] Scope the ADC-pin kickback with and without the buffer at 15 and 84 cycles; step into 150 nF with/without RISO; MCP6002 output floor on 3.3 V.

**/posts/op-amp-gain-formula/** (v3.F)
- [ ] Measured ×1000 single-stage response at 1 kHz and 10 kHz and its output offset on an MCP6002.

**/posts/op-amp-integrator/** (v3.F)
- [ ] Scope capture of the power-up rail run; dielectric-absorption step after reset, X7R vs C0G.

**/posts/summing-op-amp/** (v3.F)
- [ ] Measured GPIO-DAC staircase and INL on an RP2040; MCP6002 output swing limit at 3.3 V.

**/posts/crystal-oscillator/** (v3.F)
- [ ] Measured frequency offset with wrong vs correct load caps; RADD negative-resistance test on a Nucleo HSE/LSE; CSS trip by pulling the HSE crystal.

**/posts/colpitts-oscillator/** (v3.F)
- [ ] Build the 1 MHz design and record frequency and amplitude vs the derived 1.023 MHz / 2.2 V; find the emitter resistor where it stops starting.

**/posts/true-random-number-generator/** (v3.G)
- [ ] Misconfigure the RNG clock on a real STM32F4 and capture CECS/CEIS; time the CTR_DRBG seed.

**/posts/ring-oscillator/** (v3.G)
- [ ] Measure a 5-stage 74HC04 ring at 4.5 V against the derived 4.2–11.1 MHz; drift with heat; FPGA netlist with and without DONT_TOUCH.

**/posts/hmac/** (v3.G)
- [ ] Time HMAC-SHA-256 on a real MCU with/without precomputed ipad/opad or hardware SHA; memcmp vs constant-time compare timing on target.

**/posts/hamming-code/** (v3.G)
- [ ] Trigger a real STM32G4 FLASH_ECCR ECCC event and capture it; software SECDED overhead on a target MCU.

**/posts/endianness/** (v3.G)
- [ ] Run the struct and get_be32 examples under arm-none-eabi-gcc on a Cortex-M4; read AIRCR bit 15 on an STM32.

**/posts/pull-up-vs-pull-down-resistor/** (v3.G)
- [ ] Scope rise time with internal pull-up vs 10 kΩ on a real cable; capture an ESP32 GPIO12-high boot failure.

**/posts/pwm-pulse-width-modulation/** (v3.G)
- [ ] Scope the CCR glitch with/without OC1PE; measured ripple on the 10 kΩ/1 µF filter; 500 ns dead-time gate waveforms; BKIN trip latency.

**/posts/rs-232/** (v3.G)
- [ ] Measure idle voltages on DB9 pins 2/3 for a PC/adapter and a MAX3232 board; scope the same byte at logic and RS-232 level; photo of a null-modem adapter.

## 12. Winnability plan (v3) — 2026-12-08

Replaces the §9 v3 clusters, which were sized by volume and KD only. Data
pulled 2026-12-07/08 via treg (DataForSEO SERP + Labs, Ahrefs DR) and the
portfolio GSC client; raw files were session scratch, not the repo.

**Why low KD is not enough.** All seven v2.D teardowns have KD 0–14, but
the weakest page-1 domain on each is DR 41–78. Our domain: Ahrefs DR 0,
57 referring domains. A keyword counts as winnable only when it has low KD
**and** page 1 shows ≥2 UGC (Reddit, forums, social) or small-site (DR ≲ 20)
results.

**Measured conversion (fleet GSC, impressions ÷ WW volume, positions 4–10):**

| Slice | Ratio | n |
|---|---|---|
| All fleet | 0.192 median | — (driven by montereybayevents) |
| Excluding montereybayevents | 0.027 median | 42 |
| Keyword volume ≥ 1,000 | ~0.004 | 33 |
| Keyword volume ≥ 100 | 0.041 | — |

**Measured indexing (fleet):** 24% of URLs that started non-indexed became
indexed; median ~40 days (upper bound); "discovered – not indexed" ~93 days.

**Estimate (synthesized, not a forecast).** Impressions/mo ≈ pool WW volume
× conversion × indexed share. Pool ≈ 600k WW (on-topic winnable ~37k + wide
~565k). Pessimistic 600k × 0.004 × 0.5 ≈ 1,200; middle 600k × 0.027 × 0.5 ≈
8,000. The 50% indexed share is a target, above the fleet's measured 24%.
10k needs the middle ratio at ~60% indexed, or ~20% more pool.

**Table A — on-topic, winnable now (v3.A/v3.B).** Volumes WW from §9 /
sweep; weakest non-UGC page-1 domain from the SERP pull.

| Keyword | Weakest page-1 domain (DR) | Target |
|---|---|---|
| cra compliance checklist | threatstealth.com (0) | /cra-checklist/ (live) |
| cra compliance | norppa.io (0.1) | CRA hub (live) |
| enisa single reporting platform | fortitude-omnis (2.6) | ENISA SRP post (live) |
| en 18031 | secuvise.com (2.6) | EN 18031 post (live) |
| mcuboot | iandmorris.com (0) | secure-boot post (live) |
| binwalk | erhanbirol.com (4.2) | binwalk post (live) |
| jtag | circuits-central.com (12) | JTAG post (live) |
| sbom tools | deepbits.com (17) | SBOM post (live) |
| stride threat model | alamzaib.ca (0) | new (v3.B) |
| openocd | rau-deaver.org (11) — SERP unstable across two samples | new (v3.B) |
| buildroot | e-ale.org (22), 3 UGC | new (v3.B) |
| firmware vs software (+ `firmware`) | 4 UGC/small | new (v3.B) |
| checksum | 2 UGC/small | new: checksum vs CRC vs signature (v3.B) |
| uart what is | 2 UGC/small | new: UART explained (v3.B) |
| elliptic curve cryptography | 7 UGC/small | new: ECC for embedded (v3.B) |
| static analysis | 7 UGC/small | new (v3.B) |
| bootloader | 7 small (Android/Windows intent mix) | secure-boot post secondary (v3.A) |
| what is can bus | 7 UGC/small | CAN post secondary (v3.A) |

**Table B — wide sweep, fundamentals (v3.C–v3.K).** Filter: KD ≤ 20, US volume
≥ 500, ≥2 UGC/small results on page 1.

| Page | Keyword(s) | US vol | WW vol | KD |
|---|---|---|---|---|
| FSMs in firmware | finite state machines; moore vs mealy | 33,100; 1,600 | 165,000; 3,600 | 12; 0 |
| What is an RTOS | rtos | 22,200 | 450,000* | 20 |
| RS-232 | rs232 | 12,100 | 90,500 | 16 |
| LDO | low-dropout regulator | 12,100 | 49,500 | 0 |
| What is an embedded system | embedded system; what is an embedded system | 9,900; 4,400 | 74,000; 22,200 | 17; 9 |
| DMA | what is dma direct memory access | 8,100 | 12,100 | 4 |
| EEPROM vs flash | eeprom | 5,400 | 40,500 | 20 |
| Wireless sensor networks | wireless sensor network | 5,400 | 22,200 | 8 |
| I3C | i3c | 4,400 | 27,100 | 10 |
| Reed-Solomon | reed solomon | 3,600 | 14,800 | 19 |
| GPIO | gpios | 3,600 | 27,100 | 5 |
| Yocto | yocto project | 2,900 | 22,200 | 16 |
| ISR | what is an interrupt service routine | 2,400 | 4,400 | 3 |
| Ring buffer | ring buffer | 2,400 | 9,900 | 13 |
| CoAP | coap | 2,400 | 33,100 | 6 |
| Decoupling capacitors | decoupling capacitor | 2,400 | 8,100 | 12 |
| SPI vs I2C | spi vs i2c; what is spi | 1,600; 1,900 | 4,400; 4,400 | 0; 14 |
| MCU vs MPU | microcontroller vs microprocessor | 1,600 | 18,100 | 3 |
| RISC vs CISC | risc vs cisc | 1,600 | 9,900 | 5 |
| Matter over Thread | matter over thread | 1,600 | 8,100 | 4 |
| HIL testing | hardware in the loop | 1,600 | 6,600 | 7 |
| SAR ADC | successive approximation adc | 1,600 | 5,400 | 0 |
| volatile in C | volatile keyword in c | 1,300 | 8,100 | 2 |
| STM32 vs ESP32 | stm32 vs esp32 | 880 | 4,400 | 0 |

\* `rtos` 450,000 reproduced 2026-12-24 but is a Google Ads close-variant grouping artefact: `what is rtos` 4,400, `real time operating system` 12,100, `freertos` 27,100. The RTOS page targets `real time operating system` + `what is rtos`; estimates exclude the 450k.

**Needs links first (not in v3):** cyclonedx, iso 21434, etsi en 303 645,
security.txt, jtag connector, side channel attack — live pages stay, no new
work until DR moves. **Not realistic now:** the seven teardowns, iec
62443-4-2, arm trustzone, can bus hacking, misra c. **Wrong intent:** `cra
deadline` (Canada Revenue Agency), `psti` (acronym/ticker mix).
**Deferred from the old v3:** flashrom, RAUC, hawkBit, JTAGulator, router
UART, EMBA, EEPROM dump, Firmadyne, CERT C, SESIP, stack canaries, the
root-of-trust cluster, non-EU device laws — not SERP-checked; revisit after
the 12-week review.

**Own-site measurement — 2026-12-24.** 25/27 sitemap URLs indexed, v2 pages
within ~2 days of crawl (fleet: 24%). Impressions/mo ÷ WW target volume (28d
impressions × 2, pages live ~14d; DataForSEO Google Ads volume):

| Target volume | Ratio/mo | Pages |
|---|---|---|
| < 2,000 | 0.024–0.146 | ENISA SRP, timeline, EN 303 645, secure boot, SBOM, EN 18031 |
| 2,000–10,000 | 0.031–0.086 | binwalk, JTAG pinout |
| > 20,000 | 0.001–0.005 | JTAG post, CRA hub |

Winnability test check: 8/8 "winnable" pages earned impressions; 3/10 "not
realistic" did. Re-estimate (synthesized: ratio 0.07 / 0.04 / 0.004 by band ×
volume): today ~2,200/mo + table A ~1,800 + table B without `rtos` ~5,400 ≈
~9,400/mo. 10× (~22k) needs the extension sweep (table C).

**Table C — extension sweep (v3.C–v3.K), 2026-12-24.** Same filter as table B (Labs KD ≤ 20, US ≥ 500, ≥2 UGC/small on page 1). 120 candidates → 79 SERP-checked → 60 passed → 59 pages. Spend $1.01. Primaries only: US 166,860 / WW 856,900 (variants share volume clusters, so summed variants overstate). Estimate (same band ratios): ~8,600/mo for the 49 kept pages. **10 weak passes dropped 2026-12-24 (operator):** resistor symbol, mosfet symbol (image intent); zigbee vs z-wave, thread vs zigbee (consumer); lorawan gateway, ble beacon (commercial); 741 op amp, mosfet amplifier (shopping on p1); sha256 checksum (overlaps checksum page); buck-boost converter (weak UGC only). Families with no survivors: embedded Linux (device tree KD 32, initramfs KD 28), original C-idiom seeds (linker script, startup code, bit fields: volume < 500), watchdog timer (failed SERP).

| Page | Primary (secondaries) | US | WW | KD | UGC/small | Note |
|---|---|---|---|---|---|---|
| what-is-an-fpga | field programmable gate array fpga (fpga design) | 27,100 | 135,000 | 14 | 2 |  |
| pwm | pwm pulse width modulation | 18,100 | 110,000 | 18 | 2 |  |
| buck-converter | buck converter (dc-dc buck converter, buck converter circuit, what is a buck converter, mosfet buck converter) | 12,100 | 74,000 | 8 | 2 |  |
| trng | true random number generator trng | 8,100 | 9,900 | 14 | 2 |  |
| resistors-in-parallel | parallel resistor equation (resistor parallel calculator) | 6,600 | 18,100 | 9 | 2 |  |
| endianness | little endian big endian (little endian, big endian) | 6,600 | 33,100 | 16 | 5 |  |
| pull-up-vs-pull-down-resistor | pull up pull down resistor (pull down resistor, pull-up vs pull-down resistor, pull-up resistor arduino) | 5,400 | 22,200 | 14 | 5 |  |
| optocoupler | optocoupler | 5,400 | 40,500 | 12 | 2 |  |
| hmac | hmac hash (hmac-sha-256) | 5,400 | 27,100 | 19 | 5 |  |
| arduino-vs-raspberry-pi | arduino vs raspberry pi | 4,400 | 12,100 | 4 | 6 |  |
| schmitt-trigger | schmitt trigger | 3,600 | 22,200 | 19 | 5 |  |
| t-flip-flop | t flip flop | 3,600 | 27,100 | 11 | 4 |  |
| crystal-oscillator | crystal oscillator (oscillator circuit) | 2,900 | 14,800 | 12 | 2 |  |
| inverting-vs-non-inverting-op-amp | inverting and non inverting op amp (non inverting op amp, inverting op amp) | 2,900 | 9,900 | 3 | 2 |  |
| op-amp-circuits | op amp circuits (op amp configurations) | 2,900 | 9,900 | 18 | 2 |  |
| crc | crc cyclic redundancy check | 2,400 | 12,100 | 15 | 2 |  |
| hamming-code | hamming code | 1,900 | 18,100 | 9 | 4 |  |
| can-fd | can fd (can and can fd) | 1,600 | 9,900 | 7 | 3 |  |
| bitwise-operators-in-c | bitwise operators in c (bitwise in c, bitwise xor in c) | 1,600 | 9,900 | 15 | 3 |  |
| bit-masking | bitwise mask | 1,600 | 6,600 | 4 | 7 |  |
| op-amp-integrator | op amp integrator | 1,300 | 6,600 | 1 | 2 |  |
| npn-vs-pnp-transistor | pnp vs npn transistor (pnp transistor) | 1,300 | 3,600 | 0 | 2 |  |
| what-is-zigbee | what is zigbee | 1,300 | 4,400 | 19 | 2 |  |
| mosfet-vs-bjt | mosfet vs bjt (mosfet vs transistor) | 1,000 | 2,900 | 0 | 6 |  |
| op-amp-buffer | buffer op amp (voltage follower op amp) | 1,000 | 3,600 | 7 | 4 |  |
| sr-flip-flop | sr flip flop | 1,000 | 22,200 | 0 | 2 |  |
| rs232-vs-rs485 | rs232 vs rs485 | 1,000 | 3,600 | 0 | 5 |  |
| lin-bus | lin bus (what is lin bus) | 1,000 | 5,400 | 4 | 4 |  |
| nand-flash-vs-dram | nand flash vs dram | 1,000 | 1,900 | 4 | 5 |  |
| colpitts-oscillator | colpitts oscillator | 880 | 6,600 | 7 | 3 |  |
| rs485-wiring | rs485 wiring | 880 | 1,900 | 11 | 3 |  |
| asic-vs-fpga | asic vs fpga | 880 | 2,400 | 0 | 2 |  |
| n-vs-p-channel-mosfet | n channel vs p channel mosfet (n channel mosfet, mosfet p-channel) | 720 | 1,600 | 0 | 5 |  |
| mosfet-as-a-switch | mosfet as a switch (mosfet as switch circuit, mosfet transistor as a switch, mosfet switch) | 720 | 4,400 | 0 | 6 |  |
| ring-oscillator | ring oscillator | 720 | 2,900 | 0 | 2 |  |
| arduino-pwm | arduino pwm (arduino hardware pwm) | 720 | 5,400 | 8 | 5 |  |
| servo-pwm | servo pwm control | 720 | 3,600 | 3 | 3 |  |
| latch-vs-flip-flop | latches vs flip flop | 720 | 2,900 | 6 | 5 |  |
| rs485-modbus | rs485 modbus | 720 | 12,100 | 0 | 6 |  |
| nand-vs-nor-flash | nand vs nor flash | 720 | 1,900 | 7 | 5 |  |
| 3d-nand-flash | 3d nand flash | 720 | 5,400 | 11 | 4 |  |
| esp32-vs-arduino | esp32 vs arduino | 720 | 2,900 | 0 | 5 |  |
| lorawan-range | lorawan range | 720 | 2,400 | 12 | 2 |  |
| what-is-lorawan | lorawan meaning | 720 | 3,600 | 12 | 3 |  |
| op-amp-gain | op amp gain formula | 590 | 1,300 | 9 | 4 |  |
| summing-op-amp | summing op amp | 590 | 1,600 | 4 | 5 |  |
| modbus-rtu-vs-tcp | modbus rtu vs tcp | 590 | 1,900 | 0 | 3 |  |
| risc-v-vs-arm | risc-v vs arm | 590 | 1,900 | 0 | 3 |  |
| sha1-vs-sha256 | sha1 vs sha256 | 590 | 1,600 | 8 | 3 |  |

Volume artefacts: `field programmable gate array fpga` shares the `fpga` cluster (KD 38) — target `what is an fpga`; `pwm pulse width modulation` shares `pwm` (Portland airport noise). Excluded: `local oscillator` 246k / KD 0, `numerically-controlled oscillator` 18.1k (artefacts).
