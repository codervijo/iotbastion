# Server-side code dropped during the TanStack Start → Astro port

Astro is configured for **static output** (`output: 'static'`). The
following TanStack Start server-runtime files from `genai/` do **not**
translate to a static-output model and were intentionally dropped.
If/when this site needs server behavior, re-implement these as Astro
endpoints (`src/pages/**/*.ts`) or a server adapter — they are NOT
straight ports.

## Dropped files

- **`genai/src/server.ts`** — Cloudflare Workers `fetch` entry that
  lazy-imports `@tanstack/react-start/server-entry` and normalizes h3's
  swallowed 500 responses into a rendered error page.
  - TODO: if SSR/edge rendering is ever needed, replace with an Astro
    adapter (`@astrojs/cloudflare`) + middleware, not this file.

- **`genai/src/start.ts`** — `createStart()` config registering an
  error-handling `requestMiddleware`.
  - TODO: port to Astro middleware (`src/middleware.ts`) if request-time
    error handling is required.

- **`genai/src/lib/config.server.ts`** — server-only env config
  (`getServerConfig()` reading `process.env` per-request).
  - TODO: re-create as Astro server-only code reading `import.meta.env` /
    runtime env if server config is needed.

- **`genai/src/lib/api/example.functions.ts`** — example
  `createServerFn` (`getGreeting`) with a zod input validator.
  - TODO: re-implement as an Astro endpoint (`src/pages/api/greeting.ts`)
    with an explicit adapter if RPC-style server functions are needed.

## TanStack routing scaffolding (not server code, also dropped)

- `genai/src/router.tsx`, `genai/src/routeTree.gen.ts` — TanStack Router
  setup, replaced by Astro file-based routing under `src/pages/`.
- `genai/src/routes/__root.tsx` — root shell / head / providers, replaced
  by `src/layouts/Layout.astro` (head, fonts, theme init, Header/Footer).
- `genai/src/lib/error-capture.ts`, `error-page.ts`,
  `lovable-error-reporting.ts` — TanStack/Lovable error plumbing, not
  ported (no equivalent surface in static Astro).
