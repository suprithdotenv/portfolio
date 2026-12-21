# Deploying to Vercel (static Astro) with suprithdotenv.in on Hostinger

Build command: `npm run build` · Output directory: `dist` · Framework preset: Astro · No environment variables required
(optional `PUBLIC_SITE_URL`, default `https://www.suprithdotenv.in`; it drives the canonical URL, Open Graph URLs, `sitemap.xml` and `robots.txt`). No `vercel.json` is needed.

## 1. GitHub
The repository is `suprithdotenv/portfolio` and Vercel deploys every push to `main`.
```bash
npm ci && npm run build      # must pass before pushing
git push origin main         # never force-push
```
`.env*`, `node_modules` and `dist` are ignored; run `git status` before committing.

## 2. Vercel
1. vercel.com > Add New > Project > import the GitHub repo.
2. Framework Preset: Astro. Build Command `npm run build`. Output Directory `dist`. Install Command `npm install`.
3. Deploy. Open the `*.vercel.app` URL and check it before touching the domain.
4. Project > Settings > Domains > add `suprithdotenv.in` and `www.suprithdotenv.in`; the canonical host is `www`, so the apex should redirect to it. Vercel then shows the exact DNS
   records for each. Use the values Vercel shows (typically an A record for the apex and a CNAME for `www`).

## 3. Hostinger DNS
hPanel > Domains > suprithdotenv.in > DNS / Nameservers > DNS records. Keep the Hostinger nameservers.
Delete the existing parking A / AAAA record on `@` and the `www` CNAME if present, then add the records Vercel displays.
Propagation takes minutes to a few hours; Vercel's Domains page shows "Valid Configuration" and issues HTTPS itself.

## 4. After a deploy
- `curl -sI https://www.suprithdotenv.in/` returns 200, and the apex redirects to `www`.
- `/sitemap.xml` and `/robots.txt` load, and the canonical `<link>` in the page source is `https://www.suprithdotenv.in/`.
- `/og.png` loads (1200x630); paste the URL into a social-preview debugger to refresh any cache.
- A missing path returns the custom 404, which is `noindex` and has no canonical.
