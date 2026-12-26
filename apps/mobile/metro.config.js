const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withCadreMetro } = require('@serfab/cadre-rn/metro');

const repoRoot = path.resolve(__dirname, '../..');
const packagesDir = path.join(repoRoot, 'packages') + path.sep;
const appOrigin = path.join(__dirname, 'index.js');
const escapeRegExp = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// `@score/core` is linked, so Metro sees it at its real path and would find the copy of the Sereus
// stack that the core's own tests use. Its peer dependencies must come from this app instead: two
// copies in one bundle break the stack silently.
const corePeers = Object.keys(require(path.join(packagesDir, 'core/package.json')).peerDependencies);
const isCorePeer = name => corePeers.some(peer => name === peer || name.startsWith(`${peer}/`));

/** @type {import('@react-native/metro-config').MetroConfig} */
const config = mergeConfig(getDefaultConfig(__dirname), {
  watchFolders: [path.join(repoRoot, 'packages')],
  resolver: {
    blockList: [new RegExp(`^${escapeRegExp(path.join(repoRoot, 'node_modules'))}/`)],
    unstable_conditionNames: ['import', 'require', 'default'],
    unstable_conditionsByPlatform: {
      ios: ['react-native', 'import', 'require', 'default'],
      android: ['react-native', 'import', 'require', 'default'],
    },
    resolveRequest: (context, moduleName, platform) => context.resolveRequest(
      context.originModulePath.startsWith(packagesDir) && isCorePeer(moduleName)
        ? { ...context, originModulePath: appOrigin, resolveRequest: undefined }
        : { ...context, resolveRequest: undefined },
      moduleName,
      platform,
    ),
  },
});

module.exports = withCadreMetro(config, { projectRoot: __dirname });
