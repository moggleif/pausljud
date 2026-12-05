// Arkitekturregler (#91). Körs med `npm run arch` och i CI.
// Att ui/ inte använder fetch, localStorage eller window direkt kontrolleras
// av no-restricted-globals i eslint.config.js, eftersom det inte är importer.

const TESTS = '(^src/test/|\\.test\\.tsx?$)';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Cirkulära beroenden gör modulerna svåra att förstå och testa var för sig.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'core-not-to-ui',
      severity: 'error',
      comment:
        'Logiken (spotify/, audio/, model/, io/ med flera) får inte bero på gränssnittet. Bara ui/ och main.tsx får importera från ui/.',
      from: { path: '^src/', pathNot: ['^src/ui/', '^src/main\\.tsx$', TESTS] },
      to: { path: '^src/ui/' },
    },
    {
      name: 'concrete-only-in-main',
      severity: 'error',
      comment:
        'Konkreta implementationer mot webbläsaren (lagring, SDK-laddning) kopplas ihop bara i main.tsx och i spotifyParts.ts, som main.tsx laddar när Spotify behövs (#105). Övrig kod får dem injicerade.',
      from: { path: '^src/', pathNot: ['^src/main\\.tsx$', '^src/spotifyParts\\.ts$', TESTS] },
      to: { path: ['^src/platform/localStore\\.ts$', '^src/spotify/sdk\\.ts$'] },
    },
    {
      name: 'tests-not-in-production',
      severity: 'error',
      comment: 'Förfalskningar och testhjälpare får bara användas av tester.',
      from: { path: '^src/', pathNot: TESTS },
      to: { path: TESTS },
    },
    {
      name: 'no-unresolvable',
      severity: 'error',
      comment: 'Importer som inte går att lösa upp är fel i koden.',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.d.ts'],
    },
  },
};
