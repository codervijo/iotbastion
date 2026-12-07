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
(industrial IoT, automotive ECUs, medical telemetry, premium consumer
IoT). They hold $50–500/yr personal tool budget and influence $5K–$50K
team purchases. Full ICP statement lives in `AI_AGENTS.md § ICP` and
`lamill.toml [content]` — this PRD does not duplicate it.

## 3. Goals & non-goals

**Goals:**
- 2,500 engaged email subscribers and $1,000 MRR from a validated
  microSaaS within 12 months, with this site as primary distribution.
- Every published post is content a content farm could not produce —
  target ≥30% requiring first-hand firmware experience.
- Indexed, ranking coverage for CRA-compliance queries ahead of the
  2026-09-11 reporting deadline and 2027-12-11 conformity deadline.

**Non-goals:**
- Beginner or explainer content. Posts assume a practicing engineer.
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
| **v1.H** | revision tracking | regulatory posts get revised (the CRA post already has); add an `updated` field, surface it in the byline, and emit it as `dateModified`. Resolves the May-dated post whose body describes a September event as past | planned |
| **v1.I** | per-post FAQ | `FAQ_ITEMS` is hardcoded in `[slug].astro`, so all six posts repeat the same three Q&As. Move to per-post data; prerequisite for `FAQPage` schema, which is unsafe to add while the FAQs are identical across URLs | planned |
| **v1.J** | soft-404 fix | `not_found_handling` → `"404-page"`; noindex `src/pages/404.astro` (no canonical, kept out of sitemap); test asserts the config. Same pass: internal links now carry the trailing slash (no 308 hop), dropped the footer link to the nonexistent `/rss.xml`, `‹FILL›` prompts stripped from production builds, `/posts/` no longer ships every post body as island props | ✅ |
| **v2.A** | kickoff / keyword-map lock | research done 2026-11-03 (§8). Lock: final post list, one target keyword per URL (no two URLs on the same term), checklist CTA per post. Build phases gated on v1.C + v1.J landing — no new URLs beside duplicate/soft-404 pages | 🚧 |
| **v2.B** | JTAG cluster | expand the JTAG post (`reading-jtag-output-locked-out`) to also own `jtag` / `jtag interface`; new JTAG/SWD connector & pinout reference (`jtag connector`, `jtag pinout`, `jtag cable`); new debugger/programmer guide (`jtag debugger`, `jtag programmer`) unless the SERP shows the JTAG post can own it. One target keyword per URL. Existing JTAG post already ranks ~16, so this is the cheapest lift | planned |
| **v2.C** | standards cluster | new posts: EN 18031 / RED cybersecurity for firmware engineers; IEC 62443-4-1/4-2 for device firmware teams; ISO 21434 + UN R155 from the ECU side; EN 303 645 vs EN 18031 vs CRA | planned |
| **v2.D** | CRA hub + SBOM | retarget the existing CRA post as hub for `cyber resilience act` / `cra compliance`; new dated CRA timeline post (depends on v1.H `updated`); ENISA Single Reporting Platform walkthrough; expand SBOM post for `cra sbom`; new CycloneDX vs SPDX for firmware | planned |
| **v2.E** | bench cluster | new posts: firmware extraction with binwalk on a real image; voltage glitching / side-channel bench post; TF-M / TrustZone-M; expand secure-boot post (`mcuboot`) and CAN post (`can bus hacking/attack/security`). Requires operator bench material — no synthesized bench detail | planned |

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
  which renders in array order. Drives v1.H.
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
| RED / EN 18031 | en 18031 | 1,600 / 110 | 0 | v2.C |
| | en 18031-1 | 590 / 50 | 0 | v2.C |
| | red cybersecurity | 390 / 40 | 0 | v2.C |
| | etsi en 303 645 | 1,000 / 70 | 4 | v2.C |
| Industrial | iec 62443-4-1 | 1,900 / 140 | 11 | v2.C |
| | iec 62443-4-2 | 1,900 / 170 | 11 | v2.C |
| Automotive | iso 21434 | 5,400 / 480 | 0 | v2.C |
| | un r155 | 880 / 50 | 0 | v2.C |
| CRA | cyber resilience act | 27,100 / 1,300 | 32 | v2.D |
| | cra compliance | 1,600 / 390 | 22 | v2.D |
| | cra sbom | 390 / 30 | 9 | v2.D |
| | cyber resilience act timeline | 170 / 40 | 16 | v2.D |
| | enisa single reporting platform | 210 / 20 | – | v2.D |
| SBOM | cyclonedx | 6,600 / 880 | 19 | v2.D |
| | spdx vs cyclonedx | 210 / 50 | 0 | v2.D |
| Bench | binwalk | 8,100 / 1,300 | 13 | v2.E |
| | side channel attack | 6,600 / 1,600 | 10 | v2.E |
| | voltage glitching | 320 / 90 | 0 | v2.E |
| | fault injection attack | 260 / 50 | 5 | v2.E |
| | arm trustzone | 1,600 / 260 | 14 | v2.E |
| | trusted firmware-m | 210 / 20 | 14 | v2.E |
| | mcuboot | 1,600 / 260 | 21 | v2.E |
| | can bus hacking | 320 / 90 | 10 | v2.E |
| | can bus attack | 170 / 40 | 0 | v2.E |
| | can bus security | 70 / 20 | 9 | v2.E |

**Rejected:** `hardware security module` (90,500 / 18,100, KD 30 —
enterprise/payments HSM intent); `vulnerability disclosure policy` (KD 67);
`psa certified` (volume is trading-card grading); `eu cra` (KD 40,
ambiguous acronym).
