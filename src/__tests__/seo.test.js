// src/__tests__/seo.test.js
// Technical-SEO regression check for Astro.
//
// The shared head (title/description/canonical/OG/Twitter/favicon) lives in
// src/layouts/Layout.astro as of v1.D - pages pass props rather than repeating
// the tags. Page-specific structured data still lives on the page, so this
// suite reads both files.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...p) => readFileSync(join(process.cwd(), ...p), 'utf8');
const stripFrontmatter = (raw) => raw.replace(/^---[\s\S]*?---\n/, '');

const layoutRaw = read('src', 'layouts', 'Layout.astro');
const layout = stripFrontmatter(layoutRaw);
const index = read('src', 'pages', 'index.astro');

describe('SEO baseline (src/layouts/Layout.astro)', () => {
  it('has a <title>', () => {
    expect(layout).toMatch(/<title>/);
  });

  it('has <meta name="description">', () => {
    expect(layout).toMatch(/<meta\s+name="description"/);
  });

  it('has <link rel="canonical">', () => {
    expect(layout).toMatch(/<link\s+rel="canonical"/);
  });

  it('has Open Graph tags', () => {
    expect(layout).toMatch(/property="og:title"/);
    expect(layout).toMatch(/property="og:url"/);
  });

  it('has Twitter card meta', () => {
    expect(layout).toMatch(/name="twitter:card"/);
  });

  it('has favicon link', () => {
    expect(layout).toMatch(/<link\s+rel="icon"[^>]*href="\/favicon\.svg"/);
  });

  // v1.E
  it('has an og:image with explicit dimensions', () => {
    expect(layout).toMatch(/property="og:image"/);
    expect(layout).toMatch(/property="og:image:width"\s+content="1200"/);
    expect(layout).toMatch(/property="og:image:height"\s+content="630"/);
  });

  // v1.D - the canonical must be normalised to a trailing slash, because the
  // host 308-redirects the slash-less form and the sitemap lists the slash one.
  it('normalises the canonical path to a trailing slash', () => {
    expect(layoutRaw).toMatch(/const canonicalPath\s*=/);
    expect(layoutRaw).toMatch(/replace\(\/\^\\\/\+\|\\\/\+\$\/g, ""\)/);
  });
});

describe('Structured data', () => {
  it('homepage has JSON-LD Organization + WebSite', () => {
    expect(index).toMatch(/application\/ld\+json/);
    expect(index).toMatch(/"@type":\s*"Organization"/);
    expect(index).toMatch(/"@type":\s*"WebSite"/);
  });

  // v1.E
  it('post pages emit BlogPosting structured data', () => {
    const slug = read('src', 'pages', 'posts', '[slug].astro');
    expect(slug).toMatch(/application\/ld\+json/);
    expect(slug).toMatch(/"@type":\s*"BlogPosting"/);
    expect(slug).toMatch(/"datePublished"/);
    expect(slug).toMatch(/"publisher"/);
  });

  it('emits dateModified only from a recorded revision (v1.H)', () => {
    const slug = read('src', 'pages', 'posts', '[slug].astro');
    expect(slug).toMatch(/post\.updatedISO \? \{ "dateModified": post\.updatedISO \}/);
  });
});

// v1.J — unknown paths must 404, not fall back to the homepage with 200.
describe('404 handling (v1.J)', () => {
  it('wrangler serves the 404 page, not the SPA fallback', () => {
    const wrangler = read('wrangler.jsonc');
    expect(wrangler).toMatch(/"not_found_handling":\s*"404-page"/);
    expect(wrangler).not.toMatch(/single-page-application/);
  });

  it('has a noindex 404 page', () => {
    const page = read('src', 'pages', '404.astro');
    expect(page).toMatch(/\bnoindex\b/);
  });
});

// v1.I — FAQ is per-post data, never a shared hardcoded block.
describe('per-post FAQ (v1.I)', () => {
  it('has no shared FAQ_ITEMS in the post template', () => {
    const slug = read('src', 'pages', 'posts', '[slug].astro');
    expect(slug).not.toMatch(/FAQ_ITEMS/);
    expect(slug).toMatch(/post\.faq/);
  });
});
