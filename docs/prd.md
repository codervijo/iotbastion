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
| v2 | lead capture → product | CRA checklist converting to email list; build-in-public posts feeding a validated SaaS wedge |

## 5. Phases

| Phase | Theme | Features | Status |
|---|---|---|---|
| **v0.A** | scaffolded | `portfolio new bootstrap` ran; standard files written; git initialized | ✅ |
| **v1.A** | kickoff / decisions lock | retroactive row — no separate planning phase ran; v1 decisions (Astro over tanstack-start, CF Workers Static Assets, pnpm, v1 acceptance in §4) were locked during the port | ✅ |
| **v1.B** | Astro publication shipped | port tanstack-start → Astro; `index` / `about` / `cra-checklist` / `posts` / `posts/[slug]`; Header/Footer/EmailSignup/FAQ/ReadingProgress; `@astrojs/sitemap`; vitest smoke + seo suites; deployed to CF, 8/10 URLs indexed | ✅ |
| **v1.C** | real post bodies | 4 of 5 written (JTAG, CRA, SBOM, CAN); `teardown-badbox-2-botnet` still on `placeholderBody` pending sourced figures; 5 `fill-me` markers await operator bench detail; `readTime` now derived from body, not hand-written | 🚧 |
| **v1.D** | canonical + head surface | emit canonicals with trailing slash to match sitemap and served URL; hoist title/description/canonical/OG from the five pages into `Layout.astro` props | ✅ |
| **v1.E** | structured data + social | `Article` JSON-LD on `posts/[slug]` (headline, datePublished, author) joined to the existing Organization/WebSite graph; site-wide `og:image` | ✅ |
| **v1.F** | author entity | `Person` schema + bylined author page; E-E-A-T footing for regulatory content | planned |
| **v1.G** | testimonial integrity | removed three invented endorsements with bracketed placeholder attributions from `cra-checklist.astro`; replaced with true copy stating no testimonials exist yet and what the checklist is not; retensed the expired reporting-date bullet | ✅ |
| **v1.H** | revision tracking | regulatory posts get revised (the CRA post already has); add an `updated` field, surface it in the byline, and emit it as `dateModified`. Resolves the May-dated post whose body describes a September event as past | planned |
| **v1.I** | per-post FAQ | `FAQ_ITEMS` is hardcoded in `[slug].astro`, so all six posts repeat the same three Q&As. Move to per-post data; prerequisite for `FAQPage` schema, which is unsafe to add while the FAQs are identical across URLs | planned |
| **v1.J** | soft-404 fix | `wrangler.jsonc` `not_found_handling: "single-page-application"` (SPA-template leftover) serves the homepage with HTTP 200 for any unknown path — verified 2026-11-03 on `/zzz-nope`. Switch to `"404-page"`, add `src/pages/404.astro` (no 404 page exists today), assert a real 404 status in tests | planned |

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
