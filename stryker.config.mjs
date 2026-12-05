// Mutationstestning av kärnlogiken (#92). Körs med `npm run mutation`.
export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vite.config.ts' },
  mutate: [
    'src/{spotify,audio,model}/**/*.ts',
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
