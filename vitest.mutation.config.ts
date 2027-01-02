import { defineConfig } from 'vitest/config';
import base from './vite.config';

// Mutationstestningen kör bara kärnlogikens egna tester (#378). Mutationer i konstanter
// kör om alla tester, och med gränssnittstesterna tog det över 20 minuter i CI.
export default defineConfig({
  ...base,
  test: { ...base.test, include: ['src/{spotify,audio,model}/**/*.test.{ts,tsx}'] },
});
