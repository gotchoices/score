// Entry file for the phone trial (trial/README.md). Not part of the app.
import '../src/polyfills';
import { AppRegistry } from 'react-native';
import { name as appName } from '../app.json';
import { Trial } from './Trial';

AppRegistry.registerComponent(appName, () => Trial);
