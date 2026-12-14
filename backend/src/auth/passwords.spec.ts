import { jest } from '@jest/globals';
import { createHash } from 'crypto';
import {
  screenBreachedPassword,
  hashPassword,
  verifyPassword,
  upgradeLegacyPassword,
} from './passwords';
import * as bcrypt from 'bcrypt';
describe('Passphrase security', () => {
  it('uses Argon2id for Unicode passphrases longer than bcrypt input', async () => {
    const p = '🌏'.repeat(25) + ' travel';
    const hash = await hashPassword(p);
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(p, hash)).toBe(true);
    expect(await verifyPassword(p + 'x', hash)).toBe(false);
  });
  it('preserves legacy credentials and only safely upgrades non-truncated input', async () => {
    const p = 'OldPass123!';
    const legacy = await bcrypt.hash(p, 4);
    expect(await verifyPassword(p, legacy)).toBe(true);
    const upgraded = await upgradeLegacyPassword(p, legacy);
    expect(await verifyPassword(p, upgraded!)).toBe(true);
    expect(await upgradeLegacyPassword('x'.repeat(73), legacy)).toBe(null);
  });
  it.each(['short', 'passwordpassword', '123456789012345'])(
    'rejects a weak new password',
    async (p) => {
      await expect(hashPassword(p)).rejects.toThrow();
    },
  );
  it('sends only a padded range prefix to breach screening', async () => {
    const p = 'A test synthetic passphrase 982374',
      hash = createHash('sha1').update(p).digest('hex').toUpperCase();
    const lookup = jest.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      text: async () => hash.slice(5) + ':12',
    }));
    await expect(
      screenBreachedPassword(p, lookup as unknown as typeof fetch),
    ).rejects.toThrow('known breaches');
    expect(lookup.mock.calls[0][0]).toBe(
      'https://api.pwnedpasswords.com/range/' + hash.slice(0, 5),
    );
    expect(JSON.stringify(lookup.mock.calls)).not.toContain(p);
  });
  it('fails closed on unavailable screening', async () => {
    await expect(
      screenBreachedPassword('A synthetic passphrase', async () => {
        throw Error('network');
      }),
    ).rejects.toThrow('temporarily unavailable');
  });
  it('ignores padded zero-count entries', async () => {
    const p = 'A padded synthetic passphrase',
      h = createHash('sha1').update(p).digest('hex').toUpperCase();
    await expect(
      screenBreachedPassword(
        p,
        async () =>
          ({ ok: true, text: async () => h.slice(5) + ':0' }) as Response,
      ),
    ).resolves.toBeUndefined();
  });
});
