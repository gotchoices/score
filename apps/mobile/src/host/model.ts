import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ScoreModel } from '@score/core';
import { createLiveModel } from '@score/core/sereus';
import { secureStore } from './keychain';
import { DEFAULT_RELAY, phoneHost } from './phone';

export const createPhoneModel = (): ScoreModel => createLiveModel(
  phoneHost, { get: key => AsyncStorage.getItem(key), set: (key, value) => AsyncStorage.setItem(key, value) }, DEFAULT_RELAY,
  { get: key => secureStore.getItemAsync(key), set: (key, value) => secureStore.setItemAsync(key, value) });
