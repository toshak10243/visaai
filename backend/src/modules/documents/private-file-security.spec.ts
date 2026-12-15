import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { PrivateFileSecurity } from './private-file-security';
import { createServer } from 'net';
import type { AddressInfo } from 'net';
describe('private file encryption', () => {
  it.each([
    'stream: OK\0',
    'stream: Synthetic-Signature FOUND\0',
    'stream: inspection ERROR\0',
  ])('validates framed ClamD reply %s', async (reply) => {
    let received = false;
    const server = createServer((socket) => {
      let bytes = Buffer.alloc(0);
      socket.on('data', (chunk) => {
        bytes = Buffer.concat([bytes, chunk]);
        if (bytes.toString().startsWith('zVERSION\0')) {
          socket.end('ClamAV 1.4.7/12345/' + new Date().toUTCString() + '\0');
          return;
        }
        if (bytes.length >= 22) {
          received =
            bytes.subarray(0, 10).toString() === 'zINSTREAM\0' &&
            bytes.readUInt32BE(10) === 4 &&
            bytes.subarray(14, 18).toString() === 'safe' &&
            bytes.readUInt32BE(18) === 0;
          socket.write(reply);
        }
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    try {
      const scanner = new PrivateFileSecurity(
        new ConfigService({
          NODE_ENV: 'production',
          CLAMAV_HOST: '127.0.0.1',
          CLAMAV_PORT: (server.address() as AddressInfo).port,
        }),
      );
      if (reply === 'stream: OK\0')
        await expect(scanner.scan(Buffer.from('safe'))).resolves.toBe('clean');
      else await expect(scanner.scan(Buffer.from('safe'))).rejects.toThrow();
      expect(received).toBe(true);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
  const security = () =>
    new PrivateFileSecurity(
      new ConfigService({
        DOCUMENT_ENCRYPTION_KEYS: JSON.stringify({
          local: randomBytes(32).toString('base64'),
        }),
        DOCUMENT_ENCRYPTION_KEY_ID: 'local',
      }),
    );
  it('encrypts with randomized nonces and authenticates file and owner context', () => {
    const s = security(),
      data = Buffer.from('private passport');
    const encrypted = s.encrypt(data, 'file', 'owner');
    expect(encrypted.includes(data)).toBe(false);
    expect(s.decrypt(encrypted, 'file', 'owner')).toEqual(data);
    expect(s.encrypt(data, 'file', 'owner')).not.toEqual(encrypted);
    expect(() => s.decrypt(encrypted, 'other', 'owner')).toThrow();
    expect(() => s.decrypt(encrypted, 'file', 'other')).toThrow();
    encrypted[encrypted.length - 1] ^= 1;
    expect(() => s.decrypt(encrypted, 'file', 'owner')).toThrow();
  });
  it('fails closed for missing keys and legacy plaintext', () => {
    expect(() =>
      new PrivateFileSecurity(new ConfigService()).encrypt(
        Buffer.from('x'),
        'f',
        'u',
      ),
    ).toThrow();
    expect(() => security().decrypt(Buffer.from('plain'), 'f', 'u')).toThrow();
  });
  it('does not bypass production scan when scanner is absent', async () => {
    await expect(
      new PrivateFileSecurity(
        new ConfigService({ NODE_ENV: 'production' }),
      ).scan(Buffer.from('x')),
    ).rejects.toThrow('not configured');
  });
  it('requires explicit opt-in and labels development uploads as unscanned', async () => {
    await expect(
      new PrivateFileSecurity(
        new ConfigService({
          NODE_ENV: 'development',
          DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT: 'true',
        }),
      ).scan(Buffer.from('x')),
    ).resolves.toBe('development_unscanned');
  });
});
