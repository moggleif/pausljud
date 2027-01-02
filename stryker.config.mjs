// Mutationstestning av kärnlogiken (#92). Körs med `npm run mutation`.
// CI kör en del per jobb (#378). Golvet nedan gäller då för varje del för sig.
const part = process.env.MUTATION_PART ?? '{spotify,audio,model}';

export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.mutation.config.ts' },
  mutate: [
    `src/${part}/**/*.ts`,
    '!src/**/*.test.ts',
    // Bara typer, inget som kan muteras.
    '!src/spotify/sdkTypes.ts',
  ],
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  // Golv för mutationspoängen. Höjs när testerna blir bättre, sänks aldrig.
  thresholds: { high: 90, low: 80, break: 84 },
  tempDirName: '.stryker-tmp',
};
