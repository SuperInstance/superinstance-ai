/**
 * SuperInstance.AI - ESLint Configuration
 *
 * This ESLint configuration enforces code quality standards across the project.
 * It extends recommended configurations and adds custom rules specific to our
 * coding standards and best practices.
 *
 * Usage:
 * ```bash
 * # Lint all TypeScript files
 * eslint "**/*.ts"
 *
 * # Lint and auto-fix
 * eslint "**/*.ts" --fix
 *
 * # Lint specific directory
 * eslint backend/workers/memory/src/
 * ```
 */

module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    project: './tsconfig.json',
  },
  plugins: [
    '@typescript-eslint',
    'import',
    'jsdoc',
  ],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:@typescript-eslint/recommended-requiring-type-checking',
    'plugin:import/recommended',
    'plugin:import/typescript',
  ],
  rules: {
    // TypeScript Specific Rules
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/explicit-function-return-type': ['warn', {
      allowExpressions: true,
      allowTypedFunctionExpressions: true,
    }],
    '@typescript-eslint/no-unused-vars': ['error', {
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
    }],
    '@typescript-eslint/no-floating-promises': 'error',
    '@typescript-eslint/no-misused-promises': 'error',
    '@typescript-eslint/await-thenable': 'error',
    '@typescript-eslint/no-unnecessary-type-assertion': 'error',
    '@typescript-eslint/prefer-nullish-coalescing': 'warn',
    '@typescript-eslint/prefer-optional-chain': 'warn',
    '@typescript-eslint/strict-boolean-expressions': 'warn',

    // General Code Quality
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    'no-debugger': 'error',
    'no-alert': 'error',
    'no-var': 'error',
    'prefer-const': 'error',
    'prefer-template': 'warn',
    'eqeqeq': ['error', 'always'],
    'curly': ['error', 'all'],
    'default-case': 'error',
    'default-case-last': 'error',
    'default-param-last': 'error',

    // Function Rules
    'func-style': ['warn', 'declaration', { allowArrowFunctions: true }],
    'no-param-reassign': 'error',
    'prefer-arrow-callback': 'warn',

    // Import Organization
    'import/order': ['error', {
      groups: [
        'builtin',
        'external',
        'internal',
        'parent',
        'sibling',
        'index',
      ],
      'newlines-between': 'always',
      alphabetize: {
        order: 'asc',
        caseInsensitive: true,
      },
    }],
    'import/no-unresolved': 'error',
    'import/no-cycle': 'warn',
    'import/no-duplicates': 'error',
    'import/no-unused-modules': 'warn',

    // JSDoc Rules
    'jsdoc/check-alignment': 'error',
    'jsdoc/check-indentation': 'error',
    'jsdoc/check-syntax': 'error',
    'jsdoc/require-jsdoc': ['warn', {
      contexts: [
        'FunctionDeclaration',
        'ClassDeclaration',
        'MethodDefinition',
        'TSInterfaceDeclaration',
        'TSTypeAliasDeclaration',
      ],
      checkGetters: true,
      checkSetters: true,
    }],
    'jsdoc/require-param': 'error',
    'jsdoc/require-param-description': 'error',
    'jsdoc/require-param-type': 'off', // TypeScript handles this
    'jsdoc/require-returns': 'error',
    'jsdoc/require-returns-check': 'error',
    'jsdoc/require-returns-description': 'error',
    'jsdoc/require-returns-type': 'off', // TypeScript handles this
    'jsdoc/require-description': 'error',
    'jsdoc/require-example': 'off', // Optional, enable for critical functions
    'jsdoc/require-throws': 'error',
    'jsdoc/valid-types': 'error',

    // Code Complexity
    'complexity': ['warn', 15],
    'max-depth': ['warn', 4],
    'max-nested-callbacks': ['warn', 4],
    'max-params': ['warn', 5],
    'max-lines-per-function': ['warn', 100],
    'max-statements': ['warn', 30],
  },
  overrides: [
    // Test files can have more relaxed rules
    {
      files: ['**/*.test.ts', '**/*.spec.ts'],
      env: {
        jest: true,
      },
      rules: {
        '@typescript-eslint/no-explicit-any': 'off',
        'max-lines-per-function': 'off',
        'max-statements': 'off',
      },
    },
    // Configuration files
    {
      files: ['*.config.js', '*.config.ts'],
      parserOptions: {
        project: null,
      },
    },
  ],
  settings: {
    'import/resolver': {
      typescript: {
        alwaysTryTypes: true,
        project: './tsconfig.json',
      },
    },
    jsdoc: {
      mode: 'typescript',
    },
  },
};
