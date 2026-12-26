module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // Optimystic uses static class blocks, which React Native's preset does not transform.
  plugins: ['@babel/plugin-transform-class-static-block'],
};
