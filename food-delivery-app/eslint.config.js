import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';

/**
 * The block rule: each block is reached only through its public file, `index.ts`.
 * Pages, program and shared words also keep to their own side.
 */
const intoABlock = {
  regex: 'blocks/[^/]+/(?!index\\.ts$)',
  message: 'Use the public file of the block (index.ts).',
};
const intoAnotherBlock = {
  regex: '^\\.\\./[^./][^/]*/(?!index\\.ts$)',
  message: 'A block may use another block only through its public file (index.ts).',
};
const side = (regex, message) => ({ regex, message });

const boundaries = (files, patterns) => ({
  files,
  rules: { '@typescript-eslint/no-restricted-imports': ['error', { patterns }] },
});

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.server.json', './tsconfig.web.json', './tsconfig.tests.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true, allowBoolean: true },
      ],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      eqeqeq: 'error',
      'no-console': 'error',
    },
  },
  {
    files: ['web/**/*.tsx', 'web/**/*.ts'],
    plugins: { 'react-hooks': reactHooks },
    extends: [jsxA11y.flatConfigs.strict],
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      // Text that people typed is only ever shown as text (BR5.3).
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'Typed text is only ever shown as text (BR5.3).',
        },
        {
          selector: "MemberExpression[property.name='innerHTML']",
          message: 'Typed text is only ever shown as text (BR5.3).',
        },
      ],
    },
  },
  boundaries(
    ['shared/**'],
    [side('/(server|web|hosting)/', 'Shared words know nothing of the program or the pages.')],
  ),
  boundaries(
    ['server/platform/**'],
    [side('/(blocks|http|commands|web)/', 'Shared pieces do not know the blocks that use them.')],
  ),
  boundaries(
    ['server/blocks/**'],
    [intoABlock, intoAnotherBlock, side('/(http|commands|web)/', 'Blocks do not know who asks.')],
  ),
  boundaries(
    ['server/http/**', 'server/commands/**', 'server/running/**', 'server/*.ts'],
    [intoABlock, side('/web/', 'The program does not use page code.')],
  ),
  boundaries(
    ['web/parts/**'],
    [side('/(server|customer|staff|hosting)/', 'Shared page parts know no single page.')],
  ),
  boundaries(
    ['web/customer/**'],
    [side('/(server|staff|hosting)/', 'A customer never downloads staff pages.')],
  ),
  boundaries(
    ['web/staff/**'],
    [side('/(server|customer|hosting)/', 'Staff pages and customer pages are kept apart.')],
  ),
  {
    // Programs that people start by hand talk to them through the terminal.
    files: ['server/commands/**', 'scripts/**', 'hosting/**'],
    rules: { 'no-console': 'off' },
  },
);
