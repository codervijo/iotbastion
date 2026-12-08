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
  CRA terms alone cap near ~3k (§9), so this needs the v2.B/v2.D clusters
  and the v3 breadth tier.

**Non-goals:**
- Beginner or explainer content. Posts assume a practicing engineer.
  A short definitional section is allowed where a post must answer a
  head term (e.g. "What JTAG is" in the v2.B JTAG post); the post's
  purpose stays practitioner-level.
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
| v3 | breadth | topic clusters beyond CRA (§9) taking the site toward 10k impressions/month: tool pages, secure-dev + disclosure, root of trust, non-EU device laws |

## 5. Phases

| Phase | Theme | Features | Status |
|---|---|---|---|
| **v0.A** | scaffolded | `portfolio new bootstrap` ran; standard files written; git initialized | ✅ |
| **v1.A** | kickoff / decisions lock | retroactive row — no separate planning phase ran; v1 decisions (Astro over tanstack-start, CF Workers Static Assets, pnpm, v1 acceptance in §4) were locked during the port | ✅ |
| **v1.B** | Astro publication shipped | port tanstack-start → Astro; `index` / `about` / `cra-checklist` / `posts` / `posts/[slug]`; Header/Footer/EmailSignup/FAQ/ReadingProgress; `@astrojs/sitemap`; vitest smoke + seo suites; deployed to CF, 8/10 URLs indexed | ✅ |
| **v1.C** | real post bodies | 4 of 5 written (JTAG, CRA, SBOM, CAN); `teardown-badbox-2-botnet` still on `placeholderBody` pending sourced figures — marked `draft`, so it is out of production (404) since 2026-12-07; 5 `fill-me` markers await operator bench detail; `readTime` now derived from body, not hand-written | 🚧 |
| **v1.D** | canonical + head surface | emit canonicals with trailing slash to match sitemap and served URL; hoist title/description/canonical/OG from the five pages into `Layout.astro` props | ✅ |
| **v1.E** | structured data + social | `Article` JSON-LD on `posts/[slug]` (headline, datePublished, author) joined to the existing Organization/WebSite graph; site-wide `og:image` | ✅ |
| **v1.F** | author entity | `Person` schema + bylined author page; E-E-A-T footing for regulatory content | planned |
| **v1.G** | testimonial integrity | removed three invented endorsements with bracketed placeholder attributions from `cra-checklist.astro`; replaced with true copy stating no testimonials exist yet and what the checklist is not; retensed the expired reporting-date bullet | ✅ |
| **v1.H** | revision tracking | optional `updated`/`updatedISO` on post meta; byline shows "Updated …", emits `dateModified` + `article:modified_time` only when set. Original `date` never bumped (listing order stable). CRA post carries its 2026-09-19 revision (commit `95c551e`) | ✅ |
| **v1.I** | per-post FAQ | posts moved to one module each (`src/lib/bodies/<slug>.ts`, auto-registered via `import.meta.glob`); optional per-post `faq`; no FAQ section when absent. The shared CRA/secure-boot Q&As now live only on those two posts. `FAQPage` schema not added | ✅ |
| **v1.J** | soft-404 fix | `not_found_handling` → `"404-page"`; noindex `src/pages/404.astro` (no canonical, kept out of sitemap); test asserts the config. Same pass: internal links now carry the trailing slash (no 308 hop), dropped the footer link to the nonexistent `/rss.xml`, `‹FILL›` prompts stripped from production builds, `/posts/` no longer ships every post body as island props | ✅ |
| **v2.A** | kickoff / keyword-map lock | research done 2026-11-03 (§8). Lock: final post list, one target keyword per URL (no two URLs on the same term), checklist CTA per post. Build phases gated on v1.C + v1.J landing — no new URLs beside duplicate/soft-404 pages **Locked 2026-12-08 — see §10.** Gate overridden by operator ("finish all of v2"); v1.C still open. | ✅ |
| **v2.B** | JTAG cluster | expand the JTAG post (`reading-jtag-output-locked-out`) to also own `jtag` / `jtag interface`; new JTAG/SWD connector & pinout reference (`jtag connector`, `jtag pinout`, `jtag cable`); `jtag programmer` folded into the JTAG post (SERP 2026-12-07: non-shop results are "what is it / do I need one" Q&A); `jtag debugger` dropped — SERP is shopping (product carousel, 6 of 8 organic are shops/vendors). One target keyword per URL. Existing JTAG post already ranks ~16, so this is the cheapest lift Written 2026-12-07/08; open ‹FILL› blocks (stripped in prod) await operator — see §10. | 🚧 |
| **v2.C** | /cra-checklist/ fix | page ranks ~66 as a ~200-word gated page on a SERP shared with clinical-research-associate and Community Reinvestment Act results. Put the Annex I items on-page as HTML; spell out "Cyber Resilience Act" in title + H1; keep the PDF as the email incentive. Owns `cra compliance checklist` / `cra checklist`; `cra compliance` stays with the v2.F hub Rewritten 2026-12-07: full Annex I / Art 13–14 / Annex VII checklist on-page, ~5,600 words, sourced to EUR-Lex. | ✅ |
| **v2.D** | threat-teardown series | finish BadBox 2.0 (v1.C, `badbox` 5,400 WW, KD 14) then one sourced post per named threat: BlueBorne, KRACK, Ripple20, BrakTooth, SweynTooth, URGENT/11 (§9). Firmware-engineer angle: what failed, what would have caught it, CRA mapping. No unsourced figures Written 2026-12-07/08; open ‹FILL› blocks (stripped in prod) await operator — see §10. | 🚧 |
| **v2.E** | standards cluster | new posts: EN 18031 / RED cybersecurity for firmware engineers; IEC 62443-4-1/4-2 for device firmware teams; ISO 21434 + UN R155 from the ECU side; EN 303 645 vs EN 18031 vs CRA Written 2026-12-07/08; open ‹FILL› blocks (stripped in prod) await operator — see §10. | 🚧 |
| **v2.F** | CRA hub + SBOM | retarget the existing CRA post as hub for `cyber resilience act` / `cra compliance`; new dated CRA timeline post (depends on v1.H `updated`); ENISA Single Reporting Platform walkthrough; expand SBOM post for `cra sbom`; new CycloneDX vs SPDX for firmware Written 2026-12-07/08; open ‹FILL› blocks (stripped in prod) await operator — see §10. | 🚧 |
| **v2.G** | bench cluster | new posts: firmware extraction with binwalk on a real image; voltage glitching / side-channel bench post; TF-M / TrustZone-M; expand secure-boot post (`mcuboot`) and CAN post (`can bus hacking/attack/security`). Requires operator bench material — no synthesized bench detail Written 2026-12-07/08; open ‹FILL› blocks (stripped in prod) await operator — see §10. | 🚧 |
| **v3.A** | kickoff / breadth lock | SERP-check every §9 v3 cluster before committing (tool names may be navigational to project docs/GitHub; `psti` acronym clash unchecked); lock one keyword per URL; order v3.B–E | planned |
| **v3.B** | tool pages | hands-on: OpenOCD (links JTAG cluster), Buildroot, flashrom, RAUC, hawkBit, JTAGulator, router UART, EMBA, EEPROM dump, Firmadyne. Requires operator bench material | planned |
| **v3.C** | secure development + disclosure | STRIDE threat modelling for devices, MISRA C, CERT C, SESIP, stack canaries; security.txt + coordinated disclosure as the CRA Annex I Part II mechanism | planned |
| **v3.D** | root-of-trust cluster | secure element, root of trust / hardware RoT, chain of trust, PSA API, ATECC608, SE050, anti-rollback, measured boot (TF-M stays with v2.G); links to the secure-boot post | planned |
| **v3.E** | non-EU device laws | UK PSTI, US Cyber Trust Mark, UL 2900, California SB-327, NISTIR 8259 — each framed against the CRA | planned |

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
| Tool pages | openocd 8,100 (25), buildroot 8,100 (14), flashrom 2,900 (7), rauc 1,900 (13), hawkbit 1,900 (14), jtagulator 1,000 (7), router uart 590 (10), emba firmware 480 (5), eeprom dump 390 (0), firmadyne 260 (0) | ~25,620 | v3.B |
| Secure dev + disclosure | stride threat model 6,600 (19), misra c 4,400 (14), sesip 2,400 (6), stack canary 1,300 (1), cert c 880 (7), security.txt 6,600 (–) | ~15,580 + security.txt | v3.C |
| Root of trust | secure element 1,000 (12), root of trust 1,000 (8), psa api 880 (10), chain of trust 720 (23), atecc608 720 (17), anti rollback 590 (0), measured boot 480 (2), hardware root of trust 480 (7), tf-m 480 (0), se050 390 (11) | ~6,740 | v3.D |
| Non-EU laws | psti 3,600 (12), cyber trust mark 590 (11), ul 2900 320 (0), uk psti 210 (10), sb-327 140 (0), nistir 8259 140 (0) | ~5,000 | v3.E |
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
| /posts/eu-cra-what-every-embedded-engineer-should-know/ | cra compliance | cyber resilience act, cra requirements, what is the cyber resilience act, cra article 14 | 1 |
| /posts/cyber-resilience-act-timeline/ | cra deadline | cyber resilience act timeline, cyber resilience act 2027 | 0 |
| /posts/enisa-single-reporting-platform-walkthrough/ | enisa single reporting platform | cra reporting obligations, cra vulnerability reporting | 1 |
| /posts/sbom-for-embedded-firmware/ | sbom tools | cra sbom, sbom meaning, sbom example, sbom for rtos | 1 |
| /posts/cyclonedx-vs-spdx-firmware/ | cyclonedx | spdx vs cyclonedx | 1 |
| /posts/en-18031-red-cybersecurity-firmware/ | en 18031 | en 18031-1, red cybersecurity | 1 |
| /posts/en-303-645-vs-en-18031-vs-cra/ | etsi en 303 645 | — | 1 |
| /posts/iec-62443-4-1-4-2-device-firmware/ | iec 62443-4-2 | iec 62443-4-1 | 1 |
| /posts/iso-21434-un-r155-ecu-firmware/ | iso 21434 | un r155 | 1 |
| /posts/reading-jtag-output-locked-out/ | jtag | jtag interface, jtag programmer | 3 |
| /posts/jtag-swd-connector-pinout-reference/ | jtag connector | jtag pinout, jtag cable | 2 |
| /posts/teardown-badbox-2-botnet/ | badbox | badbox 2.0 | 1 |
| /posts/teardown-blueborne-bluetooth/ | blueborne | — | 1 |
| /posts/teardown-krack-wpa2/ | krack attack | — | 1 |
| /posts/teardown-ripple20-treck/ | ripple20 | — | 1 |
| /posts/teardown-braktooth-bluetooth-classic/ | braktooth | — | 1 |
| /posts/teardown-sweyntooth-ble/ | sweyntooth | — | 1 |
| /posts/teardown-urgent-11-ipnet/ | urgent/11 | — | 1 |
| /posts/binwalk-firmware-extraction/ | binwalk | — | 3 |
| /posts/voltage-glitching-side-channel-attacks/ | side channel attack | voltage glitching, fault injection attack | 3 |
| /posts/trustzone-m-tf-m-firmware/ | arm trustzone | trusted firmware-m, tf-m | 2 |
| /posts/secure-boot-isnt-just-turn-it-on/ | mcuboot | secure boot linux | 1 |
| /posts/can-bus-security-weak-points/ | can bus hacking | can bus attack, can bus security | 3 |

Total open ‹FILL› blocks: 33. Pages with 3 (JTAG, binwalk, glitching, CAN)
lean hardest on operator bench material and should be filled first.
