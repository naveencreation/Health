// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/*',
      'android/*',
      'ios/*',
      'scratch/*',
      '.expo/*',
      // generated training data (carries its own eslint-disable header)
      'src/features/training/data/bodyMapPaths.ts',
      'src/features/training/data/exerciseArtFrames.ts',
      'src/features/training/data/exerciseArtThumbs.ts',
      'src/features/training/data/exerciseManifest.ts',
    ],
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/globals': 'warn',
      'react-hooks/rules-of-hooks': 'warn',
    },
  },
  {
    // jest.mock factories use require(), and mocks must precede the imports they affect
    files: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      'import/first': 'off',
    },
  },
]);
