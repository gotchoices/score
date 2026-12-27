// Entry file for the phone trial (trial/README.md). Not part of the app.
import '../src/polyfills';
import '@serfab/cadre-rn/polyfills/webrtc';
import RNWebRTCLogger from 'react-native-webrtc/lib/commonjs/Logger';
import { AppRegistry } from 'react-native';
import { name as appName } from '../app.json';
import { Trial } from './Trial';
import { watchLinks } from './watch-links';

// Otherwise it logs every event, which slows an old phone.
RNWebRTCLogger.enable('rn-webrtc:*:ERROR');
watchLinks();
AppRegistry.registerComponent(appName, () => Trial);
