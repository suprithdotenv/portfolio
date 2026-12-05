// @ts-check
import { defineConfig } from 'astro/config';

// The canonical URL is the production domain. Override with PUBLIC_SITE_URL (e.g. for a preview build).
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://suprithdotenv.in',
  server: { host: true, port: 4321 },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'auto' },
});
