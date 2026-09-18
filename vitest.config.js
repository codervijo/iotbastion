// vitest.config.js
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // 'node', not 'jsdom': the suite declared jsdom but never depended on it,
    // so vitest failed at startup with ERR_MODULE_NOT_FOUND and no test ever
    // ran. Nothing here touches a DOM - smoke.test.js is arithmetic and
    // seo.test.js regexes index.astro off disk. Add jsdom (and switch back)
    // if React component tests land.
    environment: 'node',
    globals: true,
  },
});
