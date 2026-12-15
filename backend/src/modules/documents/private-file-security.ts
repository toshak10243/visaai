import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { createConnection } from 'net';
import { definitionExpiry, scannerVersion } from './clamav-freshness';

const MAGIC = Buffer.from('ABRDOC01');
@Injectable()
export class PrivateFileSecurity {
  private freshUntil = 0;
  constructor(private readonly config: ConfigService) {}
  private keys() {
    try {
      const parsed: unknown = JSON.parse(
        this.config.get<string>('DOCUMENT_ENCRYPTION_KEYS', '{}'),
      );
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        throw Error();
      const keys = new Map<string, Buffer>();
      for (const [id, value] of Object.entries(parsed)) {
        if (
          !/^[a-zA-Z0-9_-]{1,32}$/.test(id) ||
          typeof value !== 'string' ||
          !/^[A-Za-z0-9+/]{43}=$/.test(value)
        )
          throw Error();
        const key = Buffer.from(value, 'base64');
        if (key.length !== 32) throw Error();
        keys.set(id, key);
      }
      return keys;
    } catch {
      throw new ServiceUnavailableException(
        'Document encryption configuration is invalid',
      );
    }
  }
  encrypt(data: Buffer, storageKey: string, userId: string) {
    const id = this.config.get<string>('DOCUMENT_ENCRYPTION_KEY_ID', ''),
      key = this.keys().get(id);
    if (!key)
      throw new ServiceUnavailableException(
        'Document encryption key is not configured. Upload was not stored.',
      );
    const nonce = randomBytes(12),
      cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength: 16 });
    cipher.setAAD(Buffer.from(userId + ':' + storageKey));
    const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
    const name = Buffer.from(id);
    return Buffer.concat([
      MAGIC,
      Buffer.from([name.length]),
      name,
      nonce,
      cipher.getAuthTag(),
      ciphertext,
    ]);
  }
  decrypt(data: Buffer, storageKey: string, userId: string) {
    if (!data.subarray(0, MAGIC.length).equals(MAGIC)) {
      if (
        this.config.get('NODE_ENV') === 'development' &&
        this.config.get('ALLOW_LEGACY_PLAINTEXT_DOCUMENTS') === 'true'
      )
        return data;
      throw new ServiceUnavailableException(
        'Legacy document requires encrypted storage migration.',
      );
    }
    try {
      const size = data[8];
      if (!size || size > 32 || data.length < 9 + size + 28) throw Error();
      const id = data.subarray(9, 9 + size).toString();
      const key = this.keys().get(id);
      if (!key) throw Error();
      const offset = 9 + size,
        decipher = createDecipheriv(
          'aes-256-gcm',
          key,
          data.subarray(offset, offset + 12),
          { authTagLength: 16 },
        );
      decipher.setAAD(Buffer.from(userId + ':' + storageKey));
      decipher.setAuthTag(data.subarray(offset + 12, offset + 28));
      return Buffer.concat([
        decipher.update(data.subarray(offset + 28)),
        decipher.final(),
      ]);
    } catch {
      throw new ServiceUnavailableException(
        'Document could not be decrypted or its integrity check failed.',
      );
    }
  }
  async scan(data: Buffer): Promise<'clean' | 'development_unscanned'> {
    const host = this.config.get<string>('CLAMAV_HOST');
    if (!host) {
      if (
        this.config.get('NODE_ENV') === 'development' &&
        this.config.get('DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT') === 'true'
      )
        return 'development_unscanned';
      throw new ServiceUnavailableException(
        'Document malware scanner is not configured.',
      );
    }
    const port = Number(this.config.get('CLAMAV_PORT', 3310));
    if (!Number.isInteger(port) || port < 1 || port > 65535)
      throw new ServiceUnavailableException(
        'Document scanner configuration is invalid.',
      );
    if (Date.now() >= this.freshUntil) {
      try {
        const expiry = definitionExpiry(
          await scannerVersion(host, port),
          Number(this.config.get('CLAMAV_MAX_DEFINITION_AGE_HOURS') || 168),
        );
        this.freshUntil = Math.min(expiry, Date.now() + 60000);
      } catch {
        throw new ServiceUnavailableException(
          'Scanner freshness unavailable or definitions stale; file remains quarantined.',
        );
      }
    }
    const reply = await new Promise<string>((resolve, reject) => {
      const socket = createConnection({ host, port });
      let result = '',
        settled = false;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (error) reject(error);
        else resolve(result.replace(/\0.*$/s, ''));
      };
      const timeout = Number(
        this.config.get('DOCUMENT_SCAN_TIMEOUT_MS') || 15000,
      );
      if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 30000) {
        finish(new Error('invalid timeout'));
        return;
      }
      socket.setTimeout(timeout, () => finish(new Error('timeout')));
      socket.on('error', () => finish(new Error('unavailable')));
      socket.on('end', () => finish(new Error('incomplete response')));
      socket.on('data', (chunk) => {
        result += chunk.toString('utf8');
        if (result.length > 4096) finish(new Error('oversized response'));
        else if (result.includes('\0') || result.includes('\n')) finish();
      });
      socket.on('connect', () => {
        socket.write('zINSTREAM\0');
        let offset = 0;
        const pump = () => {
          if (settled) return;
          while (offset < data.length) {
            const part = data.subarray(offset, offset + 65536),
              length = Buffer.alloc(4);
            offset += part.length;
            length.writeUInt32BE(part.length);
            socket.write(length);
            if (!socket.write(part)) {
              socket.once('drain', pump);
              return;
            }
          }
          socket.write(Buffer.alloc(4));
        };
        pump();
      });
    }).catch(() => {
      throw new ServiceUnavailableException(
        'Malware scan unavailable; file was not released.',
      );
    });
    if (/^stream: .+ FOUND$/.test(reply))
      throw new BadRequestException(
        'The file was rejected by the malware scanner.',
      );
    if (reply !== 'stream: OK')
      throw new ServiceUnavailableException(
        'Malware scan did not confirm a clean file.',
      );
    return 'clean';
  }
}
