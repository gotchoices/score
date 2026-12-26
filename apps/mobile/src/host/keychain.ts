import * as Keychain from 'react-native-keychain';
import type { SecureStoreApi } from '@serfab/cadre-rn/key-store';

/**
 * The phone's secure storage, for Sereus's keys. An absent entry reads as null and a failed read
 * throws: Sereus would otherwise replace a real key. Entries can be read once the phone has been
 * unlocked after a restart.
 */
export const secureStore: SecureStoreApi = {
  async getItemAsync(key) {
    const found = await Keychain.getGenericPassword({ service: key });
    return found ? found.password : null;
  },
  async setItemAsync(key, value) {
    await Keychain.setGenericPassword('sereus-score', value, {
      service: key, accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK,
    });
  },
  async deleteItemAsync(key) {
    await Keychain.resetGenericPassword({ service: key });
  },
};
