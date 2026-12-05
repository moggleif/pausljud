import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

// base './' gör att samma bygge fungerar både under /pausljud/ på GitHub Pages
// och på roten av en egen domän.
export default defineConfig({
  base: './',
  plugins: [preact()],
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
