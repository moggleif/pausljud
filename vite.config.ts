import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MANIFEST, PNG_ICONS } from './src/pwa/manifest';
import { withCsp } from './src/security/csp';
import { readFileSync } from 'node:fs';
import { localVersion } from './scripts/version/version';

/**
 * Versionen som visas under namnet (#226). Publiceringen skickar den i BUILD_VERSION.
 * Ett lokalt bygge visar versionen och tiden. I CI utan version visas ingenting,
 * hellre det än en fel version.
 */
function versionString(): string {
  if (process.env.BUILD_VERSION) return process.env.BUILD_VERSION;
  if (process.env.CI) return '';
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  return localVersion(readFileSync('VERSION', 'utf8'), stamp);
}

/**
 * Lägger Content-Security-Policy i den byggda sidan (#28). Bara i bygget, eftersom
 * utvecklingsservern behöver kod som policyn stoppar.
 */
const contentSecurityPolicy = (): Plugin => ({
  name: 'pausljud-csp',
  apply: 'build',
  transformIndexHtml: (html) => withCsp(html),
});

const SW_SOURCE = fileURLToPath(new URL('./src/pwa/sw.ts', import.meta.url));
const SW_FILE = 'sw.js';
const MANIFEST_FILE = 'manifest.webmanifest';
const BUILD_PLACEHOLDER = '__PAUSLJUD_BUILD__';
const ICON_SOURCE = fileURLToPath(new URL('./public/icon.svg', import.meta.url));

/** En PNG-ikon ritad från icon.svg på appens bakgrund, så att repot förblir text (#278). */
async function renderIcon(svg: Buffer, size: number, padding: number): Promise<Buffer> {
  const inner = Math.round(size * (1 - 2 * padding));
  const offset = Math.round((size - inner) / 2);
  const art = await sharp(svg, { density: 384 }).resize(inner, inner).png().toBuffer();
  return sharp({
    create: { width: size, height: size, channels: 4, background: MANIFEST.background_color },
  })
    .composite([{ input: art, top: offset, left: offset }])
    .png()
    .toBuffer();
}

/**
 * Installerbar app som startar utan internet (#34): manifestet, länken till det och
 * service workern, som får versionen och listan över appens filer från bygget.
 */
const progressiveWebApp = (): Plugin => ({
  name: 'pausljud-pwa',
  apply: 'build',
  async buildStart() {
    this.emitFile({ type: 'chunk', id: SW_SOURCE, fileName: SW_FILE });
    const svg = readFileSync(ICON_SOURCE);
    for (const { file, size, padding } of PNG_ICONS) {
      this.emitFile({
        type: 'asset',
        fileName: file,
        source: await renderIcon(svg, size, padding),
      });
    }
    this.emitFile({
      type: 'asset',
      fileName: MANIFEST_FILE,
      source: JSON.stringify(MANIFEST, null, 2),
    });
  },
  transformIndexHtml: (html) =>
    html.replace(
      '</head>',
      `  <link rel="manifest" href="./${MANIFEST_FILE}" />\n    <meta name="theme-color" content="${MANIFEST.theme_color}" />\n  </head>`,
    ),
  generateBundle(_options, bundle) {
    const files = Object.keys(bundle).filter((name) => name !== SW_FILE && name !== 'index.html');
    const assets = ['./', 'icon.svg', ...files].sort();
    const version = createHash('sha256').update(assets.join('\n')).digest('hex').slice(0, 12);
    const worker = bundle[SW_FILE];
    if (worker?.type !== 'chunk') throw new Error('Service workern saknas i bygget.');
    const build = JSON.stringify(JSON.stringify({ version, assets })).slice(1, -1);
    worker.code = worker.code.replace(BUILD_PLACEHOLDER, build);
  },
});

// base './' gör att samma bygge fungerar både under /pausljud/ på GitHub Pages
// och på roten av en egen domän.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(versionString()) },
  plugins: [preact(), contentSecurityPolicy(), progressiveWebApp()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    passWithNoTests: true,
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'scripts/**/*.ts'],
      // main.tsx kopplar bara ihop delarna och röktestas i webbläsaren.
      exclude: [
        'src/main.tsx',
        // Kopplar ihop Spotify-delen, precis som main.tsx gör för resten (#105).
        'src/spotifyParts.ts',
        // Kopplar ihop service workern med logiken i worker.ts (#34).
        'src/pwa/sw.ts',
        'src/test/**',
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
        // Skriptens kommandorad läser git och GitHub. Logiken bakom testas för sig.
        'scripts/**/cli.ts',
      ],
      reporter: ['text', 'html', 'json-summary'],
      // Golv för täckningen (#88). Höjs när täckningen ökar, sänks aldrig.
      thresholds: {
        statements: 95,
        branches: 88,
        functions: 92,
        lines: 97,
      },
    },
  },
});
