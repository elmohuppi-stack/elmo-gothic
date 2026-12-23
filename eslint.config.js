import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    // Abhängigkeitsregel aus docs/BAU.md §3: Spiellogik kennt weder Babylon noch Darstellung.
    files: ['src/core/**/*.ts', 'src/game/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@babylonjs/*', '**/engine/**', '**/view/**', '**/ui/**', '**/input/**', '**/debug/**'],
              message: 'core/ und game/ bleiben frei von Babylon und Darstellung (BAU.md §3).',
            },
          ],
        },
      ],
    },
  },
);
