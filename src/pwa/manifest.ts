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
  icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
};
