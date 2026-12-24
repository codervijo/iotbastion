# Growth Log — iotbastion.com

> **What this file is for:** an honest, append-only log of growth experiments
> on this site — what was tried, what was measured, what happened. The data
> source is GSC; this file narrates *why*. Future-you (or future-Claude)
> reads this when deciding what to try next, both on this site and on
> related sister sites.

## How to use this (workflow — re-read this when you forget)

**Add an entry whenever you do something growth-relevant.** That includes:
shipping new content, structural SEO changes (sitemap, schema, redirects,
internal linking), tech changes that affect crawl/indexing, marketing
pushes, backlink campaigns. *Not* every code commit — just things you'd
want to point at when GSC numbers move (or fail to).

**Each entry is a hypothesis you can be wrong about.** Commit to a
measurable KPI and an observation window before acting — otherwise "did
this work?" is just a feeling.

### Lifecycle of one entry

1. **Day of action** — append a new dated H2 with `Status: active`, the
   hypothesis, the KPI you'll watch, current baseline numbers, what you
   did, and the date to review (default: today + 28 days, matching GSC's
   reporting window).
2. **Review day** — pull current GSC numbers, compute delta vs baseline.
   Fill in **Result** and **Learning**. Set **Status** to `shipped` (worked,
   keep going), `failed` (didn't pay off, abandon), or extend the review
   another window if results are ambiguous.
3. **Never rewrite older entries.** Wrong hypotheses are the most valuable
   data — they tell you what NOT to repeat on the next site. Append, don't
   edit.

### Where to get the numbers

```bash
cd ~/work/projects/sites/portfolio && make run ARGS="gsc sync"
```

Then read the row for `iotbastion.com`. Or pull from
https://search.google.com/search-console directly.

### Format

```
## YYYY-MM-DD — <one-line hypothesis or action>
- **Status:** active | testing | shipped | failed | abandoned
- **Hypothesis:** <what you're betting will work — only on initial / new-bet entries>
- **KPI:** <what GSC metric / query / page>
- **Baseline:** <numbers at start>
- **Action:** <what was done; 1-2 lines>
- **Result:** <numbers after window; "TBD — review YYYY-MM-DD" until then>
- **Learning:** <why it worked / didn't; what to try next; "TBD" until reviewed>
```

---

## 2026-06-09 — Engineering-depth content on IoT security is structurally underserved…
- **Status:** active
- **Hypothesis:** Engineering-depth content on IoT security is structurally underserved — vendors write marketing, academics write theory, and listicle sites write fluff — so a single credible engineer-voice publication can capture disproportionate attention from a high-budget B2B audience. The EU CRA's September 11, 2026 vulnerability reporting deadline creates a forced buying event in Q3 2026 that compounds search demand for compliance-related keywords. Compounding SEO from technical depth, plus weekly distribution to an owned email list, plus a thin product layer (build-in-public + lead-magnet conversion) produces a flywheel where each post grows the list, the list shapes the product, and the product retroactively validates the content. The growth bet is that 2,500 engaged technical subscribers in this niche is sufficient to launch a $99–$299/mo SaaS to first $1K MRR within 12 months.
- **KPI:** any GSC traffic — clicks, impressions, indexed-page count
- **Baseline:** 0 clicks / 0 impressions (just deployed)
- **Action:** project scaffolded via `portfolio new bootstrap`; first deploy pending. After deploy: verify in GSC as `sc-domain:iotbastion.com` and submit the sitemap.
- **Result:** reviewed late, 2026-12-24. Deployed and verified; sitemap 27 URLs, 25/27 indexed. GSC 28d to 2026-12-22: 898 impressions, 4 clicks, avg pos ~40. Pre-v2 (2026-11-25→12-08): 92 impressions/14d.
- **Learning:** Site is indexable and earning impressions; the volume came from the v2 content push (see 2026-12-08 entry), not from the original 9 posts. Kept active as the umbrella bet; per-push results tracked in their own entries.

## 2026-12-08 — v2 content clusters (17 new pages, 6 rewrites) lift impressions ~10× within 28 days
- **Status:** active
- **Hypothesis:** keyword-mapped clusters (JTAG, standards, CRA hub/SBOM, teardowns, bench) with one target term per URL, plus the v1.J soft-404 fix, raise impressions roughly an order of magnitude within one GSC window.
- **KPI:** GSC impressions per 14d; indexed share of the 27 sitemap URLs; positions on §10-locked terms.
- **Baseline:** 92 impressions / 0 clicks (2026-11-25→12-08, avg pos 53.8).
- **Action:** commits `ac6d82f`–`03a3a5b` (v1.J, v2.A–G) shipped 2026-12-08. Logged retroactively 2026-12-24.
- **Result:** interim 2026-12-24: 854 impressions / 4 clicks (2026-12-09→12-22, avg pos 38.1), ~9.3×. Daily rose from ~5 to 47–164 from 2026-12-13. Indexed 25/27; `teardown-krack-wpa2` and `teardown-braktooth-bluetooth-classic` are "crawled – currently not indexed". Top pages 28d: JTAG/SWD pinout 254 imp (pos 19), binwalk 125 (45.6), /cra-checklist/ 111 (71.0), CRA timeline 70 (79.1), EN 18031 69 (52.8). Final review 2027-01-05.
- **Learning:** TBD. Early read: the pinout reference (pos 19) and secure-boot post (pos 8.2) are the nearest page-1 candidates; CRA terms (`cra checklist` 67 imp, pos 76) still sit deep, consistent with §12's link-gated read.
