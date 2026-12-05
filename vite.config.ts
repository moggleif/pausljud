import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

// base './' gör att samma bygge fungerar både under /pausljud/ på GitHub Pages
// och på roten av en egen domän.
export default defineConfig({
  base: './',
  plugins: [preact()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    passWithNoTests: true,
    setupFiles: ['src/test/setup.ts'],
  },
});
