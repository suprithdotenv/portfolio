// @ts-check
import { defineConfig } from 'astro/config';

// The canonical URL is the production host. The apex domain (suprithdotenv.in) redirects to www on Vercel, so the
// canonical, sitemap and Open Graph URLs must all use www. Override with PUBLIC_SITE_URL for a preview build.
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://www.suprithdotenv.in',
  server: { host: true, port: 4321 },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'auto' },
});
