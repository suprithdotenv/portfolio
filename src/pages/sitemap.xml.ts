import type { APIRoute } from 'astro';

/** One page today. Add paths here if the site ever grows more routes (the 404 is deliberately excluded). */
const paths = ['/'];

export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL('https://www.suprithdotenv.in');
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = paths.map((p) => `  <url><loc>${new URL(p, base).href}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
