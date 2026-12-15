import { definitionExpiry } from './clamav-freshness';
import { PrivateFileSecurity } from './private-file-security';
import { ConfigService } from '@nestjs/config';
import { createServer, AddressInfo } from 'net';
describe('runtime malware definition freshness', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  it('accepts current CVD build time', () =>
    expect(
      definitionExpiry('ClamAV 1.4.7/28212/Tue Dec 15 11:57:45 2026', 168, now),
    ).toBeGreaterThan(now));
  it.each([
    'ClamAV 1.4.7/1/Mon Dec 01 11:00:00 2026',
    'ClamAV 1.4.7/1/Fri Dec 25 11:00:00 2026',
    'invalid',
  ])('rejects stale/future/unknown version %s', (value) =>
    expect(() => definitionExpiry(value, 168, now)).toThrow(),
  );
  it.each([0, 169, NaN])('rejects invalid policy %s', (value) =>
    expect(() =>
      definitionExpiry('ClamAV 1/1/Tue Dec 15 11:00:00 2026', value, now),
    ).toThrow(),
  );
  it('never sends file bytes when definitions are stale', async () => {
    let streamed = false;
    const server = createServer((socket) =>
      socket.on('data', (bytes) => {
        if (bytes.toString().startsWith('zINSTREAM')) streamed = true;
        socket.end('ClamAV 1.4.7/1/Mon Jan 01 00:00:00 2001\0');
      }),
    );
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    try {
      const security = new PrivateFileSecurity(
        new ConfigService({
          NODE_ENV: 'development',
          CLAMAV_HOST: '127.0.0.1',
          CLAMAV_PORT: (server.address() as AddressInfo).port,
        }),
      );
      await expect(security.scan(Buffer.from('SPECIMEN'))).rejects.toThrow(
        'stale',
      );
      expect(streamed).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
