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
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx kopplar bara ihop delarna och röktestas i webbläsaren.
      exclude: ['src/main.tsx', 'src/test/**', 'src/**/*.test.{ts,tsx}', 'src/**/*.d.ts'],
      reporter: ['text', 'html', 'json-summary'],
      // Golv för täckningen (#88). Höjs när täckningen ökar, sänks aldrig.
      thresholds: {
        statements: 94,
        branches: 84,
        functions: 90,
        lines: 97,
      },
    },
  },
});
