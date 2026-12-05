import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import globals from 'globals';

// Gränser för läsbar kod (#89). Tester undantas från funktionslängden,
// eftersom ett beskrivande testfall får vara långt.
const CLEAN_CODE_RULES = {
  complexity: ['error', 8],
  'max-depth': ['error', 3],
  'max-params': ['error', 3],
  'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
};

// innerHTML och dangerouslySetInnerHTML öppnar för XSS. Bygg DOM via Preact i stället.
const UNSAFE_HTML_RULES = {
  'no-restricted-syntax': [
    'error',
    {
      selector: 'MemberExpression[property.name=/^(innerHTML|outerHTML)$/]',
      message: 'Använd inte innerHTML eller outerHTML. Låt Preact bygga DOM.',
    },
    {
      selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
      message: 'Använd inte dangerouslySetInnerHTML. Låt Preact bygga DOM.',
    },
    {
      selector: 'Property[key.name="dangerouslySetInnerHTML"]',
      message: 'Använd inte dangerouslySetInnerHTML. Låt Preact bygga DOM.',
    },
  ],
};

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'reports', '.stryker-tmp', 'playwright-report', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  comments.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      ...CLEAN_CODE_RULES,
      ...UNSAFE_HTML_RULES,
      '@eslint-community/eslint-comments/require-description': 'error',
      '@eslint-community/eslint-comments/no-unused-disable': 'error',
      // Korta pilfunktioner som () => stop() är tydligast i händelsehanterare.
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // Tom sträng ska kunna falla tillbaka på nästa värde, som i a || b.
      '@typescript-eslint/prefer-nullish-coalescing': [
        'error',
        { ignorePrimitives: { string: true } },
      ],
    },
  },
  {
    // Arkitekturregel (#91): gränssnittet når nätverk, lagring och fönster bara via
    // injicerade beroenden, så att komponenterna går att testa med förfalskningar.
    files: ['src/ui/**/*.{ts,tsx}'],
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['fetch', 'localStorage', 'sessionStorage', 'window'].map((name) => ({
          name,
          message: `Använd inte ${name} direkt i ui/. Injicera beroendet från main.tsx.`,
        })),
      ],
    },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx', 'src/test/**', 'e2e/**'],
    // Förfalskningar implementerar asynkrona gränssnitt utan att vänta på något,
    // och tester får läsa värden som de själva just har lagt dit.
    rules: {
      'max-lines-per-function': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: ['**/*.js', '**/*.cjs', '**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } },
  },
);
