import { describe, expect, it } from 'vitest';
import { DeviceRecords, memoryStore } from './store.js';

describe('records on the device', () => {
  it('keep secrets in their own store, and load without it', async () => {
    const [plain, secret] = [memoryStore(), memoryStore()];
    const first = new DeviceRecords(plain, secret);
    await first.set('profile', { name: 'Sam' });
    await first.set('answerKeys', { strand: { topic: 'private' } });
    expect(await plain.get('score/answer-keys')).toBeNull();

    const refusing = new DeviceRecords(plain, { ...secret, get: async () => { throw new Error('locked'); } });
    await refusing.load();
    expect(refusing.get('profile').name).toBe('Sam');
    await expect(refusing.loadSecrets()).rejects.toThrow('locked');

    const again = new DeviceRecords(plain, secret);
    await again.load();
    await again.loadSecrets();
    expect(again.get('answerKeys')).toEqual({ strand: { topic: 'private' } });
  });
});
