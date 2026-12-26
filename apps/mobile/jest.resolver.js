/**
 * Linked code resolves the app's copy: Jest's half (Metro's is in metro.config.js, which says
 * why). A module under packages/* that imports one of @score/core's
 * peer dependencies, or a Babel helper this app's transform inserted into it, resolves
 * as if this app had imported it. Everything else resolves normally.
 */
const path = require('path');

const appRoot = __dirname;
const packagesDir = path.resolve(appRoot, '../../packages') + path.sep;
const corePeers = Object.keys(
  require(path.join(packagesDir, 'core/package.json')).peerDependencies ?? {},
);
const fromApp = name =>
  name.startsWith('@babel/runtime/') || corePeers.some(p => name === p || name.startsWith(p + '/'));

/** The Sereus stack and its libraries declare only an `import` entry, which Jest doesn't ask for. */
const resolve = (request, options) => {
  try {
    return options.defaultResolver(request, options);
  } catch (error) {
    try {
      return options.defaultResolver(request, { ...options, conditions: ['import', 'node', 'default'] });
    } catch {
      throw error;
    }
  }
};

module.exports = (request, options) =>
  resolve(request, options.basedir.startsWith(packagesDir) && fromApp(request) ? { ...options, basedir: appRoot } : options);
