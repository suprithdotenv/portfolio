# Deploying to Vercel (static Astro) with suprithdotenv.in on Hostinger

Build command: `npm run build` · Output directory: `dist` · Framework preset: Astro · No environment variables required
(optional `PUBLIC_SITE_URL`, default `https://suprithdotenv.in`). No `vercel.json` is needed.

## 1. Push to GitHub
The folder is not a git repository yet.
```bash
cd /home/suprithshetty/builds/portfolio
git init -b main
git add .
git status            # confirm no .env, node_modules or dist are listed
git commit -m "Portfolio"
# create an EMPTY repo on github.com (no README/licence), then:
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

## 2. Vercel
1. vercel.com > Add New > Project > import the GitHub repo.
2. Framework Preset: Astro. Build Command `npm run build`. Output Directory `dist`. Install Command `npm install`.
3. Deploy. Open the `*.vercel.app` URL and check it before touching the domain.
4. Project > Settings > Domains > add `suprithdotenv.in` and `www.suprithdotenv.in`. Vercel then shows the exact DNS
   records for each. Use the values Vercel shows (typically an A record for the apex and a CNAME for `www`).

## 3. Hostinger DNS
hPanel > Domains > suprithdotenv.in > DNS / Nameservers > DNS records. Keep the Hostinger nameservers.
Delete the existing parking A / AAAA record on `@` and the `www` CNAME if present, then add the records Vercel displays.
Propagation takes minutes to a few hours; Vercel's Domains page shows "Valid Configuration" and issues HTTPS itself.
