// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// https://astro.build/config
export default defineConfig({
  output: "static",
  site: "https://noahairmet.com",
  // the share card's stage is a page, but not one to list; nor are the redesign prototypes
  integrations: [sitemap({ filter: (page) => !page.endsWith("/card/") && !page.includes("/proto/") })],
  devToolbar: { enabled: false },
  build: {
    // The CSP allows only same-origin files: no inline styles or scripts.
    inlineStylesheets: "never",
  },
  vite: {
    // Astro inlines small scripts under this limit; 0 keeps every script a file.
    build: { assetsInlineLimit: 0 },
  },
});
