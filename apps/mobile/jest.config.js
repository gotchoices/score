module.exports = {
  preset: '@react-native/jest-preset',
  // Linked packages use this app's copy of the Sereus stack, as in metro.config.js.
  resolver: './jest.resolver.js',
  setupFiles: ['./jest.setup.js'],
  // The Sereus stack and its libraries are published as ES modules only.
  transformIgnorePatterns: [],
  testTimeout: 30000,
};
