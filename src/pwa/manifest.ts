/**
 * PNG-ikonerna som bygget gör av icon.svg, som i Libell (#278). Chrome på Android behöver dem
 * för att erbjuda installation. Den maskbara har marginal, så att bilden klarar beskärningen.
 */
export const PNG_ICONS = [
  { file: 'icon-192.png', size: 192, padding: 0, purpose: 'any' },
  { file: 'icon-512.png', size: 512, padding: 0, purpose: 'any' },
  { file: 'icon-maskable-512.png', size: 512, padding: 0.1, purpose: 'maskable' },
] as const;

/** Webbappens manifest (#34). Byggs till manifest.webmanifest av vite.config.ts. */
export const MANIFEST = {
  name: 'Pausljud',
  short_name: 'Pausljud',
  description: 'Musik från sekretariatet, med ett knapptryck.',
  lang: 'sv',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#0d1117',
  theme_color: '#0d1117',
  icons: PNG_ICONS.map(({ file, size, purpose }) => ({
    src: file,
    sizes: `${size}x${size}`,
    type: 'image/png',
    purpose,
  })),
};
