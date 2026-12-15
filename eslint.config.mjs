import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const IGNORES = [
  '**/node_modules/**',
  '**/dist/**',
  '**/coverage/**',
  '**/.turbo/**',
  '**/src/generated/**',
  'apps/api/storage/**',
  'apps/web/public/**',
  'scripts/**',
];

const prismaClientPath = {
  name: '@prisma/client',
  message: 'Import Prisma only from @repo/db (packages/db).',
};

const noWebInApi = {
  group: ['**/apps/web/**', '../../web/**'],
  message: 'apps/api must never import from apps/web.',
};

const routeRestrictions = [
  prismaClientPath,
];
const routePatterns = [
  noWebInApi,
  { group: ['@repo/db'], message: 'Routes must not import @repo/db; call a service instead.' },
  { group: ['**/*.repository', '**/*.repository.*'], message: 'Routes must not import repositories; call a service instead.' },
];

const serviceRestrictions = [prismaClientPath, { name: 'fastify', message: 'Services must not depend on Fastify.' }];
const servicePatterns = [
  noWebInApi,
  { group: ['@repo/db'], message: 'Services must not import @repo/db; repositories own Prisma access.' },
  { group: ['fastify*', '@fastify/*'], message: 'Services must not depend on Fastify.' },
];

const crossModuleRepoPattern = {
  group: ['../*/*.repository.*', '../../modules/*/*.repository.*'],
  message: 'Modules may only use another module through its service, never its repository.',
};

const deprecatedZodSelectors = [
  {
    selector:
      'CallExpression[callee.type="MemberExpression"][callee.property.name=/^(email|uuid|url)$/][callee.object.type="CallExpression"]',
    message: 'Use Zod 4 top-level helpers (z.email(), z.uuid(), z.url()), not chained string validators.',
  },
  {
    selector: 'TSEnumDeclaration',
    message: 'Use string unions or z.enum([...]) instead of TypeScript enums.',
  },
];

const contractsImportSelector = {
  selector: 'ImportDeclaration[source.value=/^(?!zod$|\\.{1,2}\\/)/]',
  message: 'Contracts may only depend on zod and relative files.',
};

const tsBaseRules = {
  'no-var': 'error',
  'prefer-const': 'error',
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'no-restricted-exports': ['error', { restrictDefaultExports: { direct: true } }],
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/no-misused-promises': 'error',
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/consistent-type-imports': [
    'error',
    { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
  ],
  '@typescript-eslint/no-unused-vars': [
    'error',
    {
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
      caughtErrorsIgnorePattern: '^_',
      destructuredArrayIgnorePattern: '^_',
    },
  ],
  'no-restricted-syntax': ['error', ...deprecatedZodSelectors],
  'no-console': 'error',
};

export default tseslint.config(
  { ignores: IGNORES },
  js.configs.recommended,
  tseslint.configs.base,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
      globals: { ...globals.node },
    },
    rules: {
      ...tsBaseRules,
      'no-undef': 'off',
      'no-unused-vars': 'off',
    },
  },
  {
    files: ['eslint.config.mjs'],
    languageOptions: { globals: { ...globals.node } },
    rules: { 'no-undef': 'off' },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/consistent-type-assertions': 'off',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            prismaClientPath,
            { name: '@repo/db', message: 'Web never imports server-only @repo/db.' },
            { name: '@repo/redis', message: 'Web never imports server-only @repo/redis.' },
            { name: '@repo/config', message: 'Web never imports server-only @repo/config.' },
            { name: '@repo/logger', message: 'Web never imports server-only @repo/logger.' },
            { name: 'ioredis', message: 'Web never imports Redis clients.' },
            { name: 'bullmq', message: 'Web never imports queues.' },
          ],
          patterns: [
            { group: ['fastify*'], message: 'Web never imports server frameworks.' },
            { group: ['@prisma/*'], message: 'Web never imports Prisma.' },
            { group: ['**/apps/api/**'], message: 'Web never imports from the API app.' },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/**/*.ts'],
    rules: {
      '@typescript-eslint/consistent-type-assertions': 'off',
      'no-restricted-imports': [
        'error',
        {
          paths: [prismaClientPath],
          patterns: [
            { group: ['apps/*', '**/apps/*'], message: 'Packages never import from apps/*.' },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/contracts/src/**/*.ts'],
    rules: {
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-syntax': ['error', ...deprecatedZodSelectors, contractsImportSelector],
    },
  },
  {
    files: ['apps/api/src/**/*.ts'],
    rules: {
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read configuration through @repo/config; process.env is only allowed there.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [prismaClientPath],
          patterns: [
            noWebInApi,
            { group: ['**/apps/web/**'], message: 'apps/api must never import from apps/web.' },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/modules/*/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [prismaClientPath],
          patterns: [noWebInApi, crossModuleRepoPattern],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/modules/*/*.routes.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: routeRestrictions,
        patterns: [...routePatterns, crossModuleRepoPattern],
      }],
    },
  },
  {
    files: ['apps/api/src/modules/*/*.service.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: serviceRestrictions,
        patterns: [...servicePatterns, crossModuleRepoPattern],
      }],
    },
  },
  {
    files: ['apps/api/src/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [prismaClientPath],
          patterns: [
            noWebInApi,
            { group: ['fastify*', '@repo/db', '@repo/redis'], message: 'shared/ must stay pure: errors and pure utils only.' },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/logger/src/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['apps/web/src/**/*.tsx'],
    rules: { 'no-restricted-exports': 'off' },
  },
  {
    files: ['apps/web/**/*.{js,jsx,ts,tsx}'],
    rules: { 'no-console': 'off' },
  },
  prettier,
);
