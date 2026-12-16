// Regenerate after changing an SVG: npm run icons
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const PUBLIC = new URL('../public/', import.meta.url);
const ICONS = new URL('icons/', PUBLIC);
const GREEN = '#1f4d3a';

const OUTPUTS = [
  { source: 'favicon.svg', file: 'favicon-16.png', size: 16 },
  { source: 'favicon.svg', file: 'favicon-32.png', size: 32 },
  { source: 'logo-mark.svg', file: 'icon-192.png', size: 192 },
  { source: 'logo-mark.svg', file: 'icon-512.png', size: 512 },
  { source: 'icon-maskable.svg', file: 'icon-maskable-192.png', size: 192, opaque: true },
  { source: 'icon-maskable.svg', file: 'icon-maskable-512.png', size: 512, opaque: true },
  // Full bleed, so no transparency: Android masks these to its own shape, and iOS rounds the Apple icon itself
  // and would show any transparency as black.
  { source: 'icon-maskable.svg', file: 'apple-touch-icon.png', size: 180, opaque: true },
];

async function render(source, size) {
  const svg = await readFile(fileURLToPath(new URL(source, PUBLIC)), 'utf8');
  return sharp(Buffer.from(svg.replace('<svg ', `<svg width="${size}" height="${size}" `)));
}

await mkdir(ICONS, { recursive: true });
for (const { source, file, size, opaque } of OUTPUTS) {
  let image = await render(source, size);
  if (opaque) image = image.flatten({ background: GREEN });
  await image.png({ compressionLevel: 9 }).toFile(fileURLToPath(new URL(file, ICONS)));
  console.log(`icons/${file} (${size}x${size}) from ${source}`);
}
