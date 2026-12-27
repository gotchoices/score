// Direct connections are still an experiment (docs/Sereus.md), so WebRTC's native code (about 12 MB) is
// built in only for the phone trial: trial/README.md.
const trial = (process.env.ENTRY_FILE ?? '').startsWith('trial/');

module.exports = {
  dependencies: trial ? {} : { 'react-native-webrtc': { platforms: { android: null, ios: null } } },
};
