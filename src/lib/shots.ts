import type { ImageMetadata } from 'astro';

/** Every screenshot lives in src/assets/shots and is referenced by file name from the project data in site.ts. */
const files = import.meta.glob<ImageMetadata>('../assets/shots/*.{png,jpg,jpeg,webp}', { eager: true, import: 'default' });

export function shot(file: string): ImageMetadata {
  const hit = files[`../assets/shots/${file}`];
  if (!hit) throw new Error(`Screenshot not found in src/assets/shots: ${file}`);
  return hit;
}
