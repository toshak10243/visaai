import * as argon2 from 'argon2';
import * as bcrypt from 'bcrypt';
import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'crypto';

// Deliberately bounded local blocklist. This is not a complete breached-password corpus.
const blocked = new Set([
  'passwordpassword',
  'passwordpassword123',
  '123456789012345',
  'qwertyuiopasdfgh',
  'letmeinletmein123',
  'abroados123456789',
  'thisisapassword',
  'correcthorsebatterystaple',
]);
export function validatePassphrase(password: string) {
  if (
    [...password].length < 15 ||
    [...password].length > 128 ||
    Buffer.byteLength(password, 'utf8') > 512
  )
    throw new BadRequestException(
      'Use a passphrase of 15–128 characters (maximum 512 UTF-8 bytes).',
    );
  if (
    blocked.has(password.toLowerCase().replace(/\s/g, '')) ||
    /^(.)\1+$/.test(password) ||
    /^(?:0123456789|1234567890|123456789)+$/.test(password)
  )
    throw new BadRequestException('Choose a less common passphrase.');
}
export async function screenBreachedPassword(
  password: string,
  lookup: typeof fetch = fetch,
) {
  const digest = createHash('sha1')
    .update(password, 'utf8')
    .digest('hex')
    .toUpperCase();
  let text: string;
  try {
    const response = await lookup(
      'https://api.pwnedpasswords.com/range/' + digest.slice(0, 5),
      { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(5000) },
    );
    if (!response.ok) throw new Error();
    text = await response.text();
  } catch {
    throw new ServiceUnavailableException(
      'Password screening is temporarily unavailable. Please retry.',
    );
  }
  if (
    text.split(/\r?\n/).some((line) => {
      const [suffix, count] = line.trim().split(':');
      return suffix === digest.slice(5) && Number(count) > 0;
    })
  )
    throw new BadRequestException(
      'This passphrase has appeared in known breaches. Choose a different one.',
    );
}
export async function hashPassword(password: string) {
  validatePassphrase(password);
  if (
    process.env.AUTH_PASSWORD_BREACH_CHECK === 'true' ||
    process.env.NODE_ENV === 'production'
  )
    await screenBreachedPassword(password);
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}
// A successful legacy login may upgrade hashing without imposing a new policy
// on an already valid credential. Never upgrade bcrypt's truncated suffix.
export async function upgradeLegacyPassword(password: string, hash: string) {
  if (!hash.startsWith('$2') || Buffer.byteLength(password, 'utf8') > 72)
    return null;
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}
export async function verifyPassword(password: string, hash: string) {
  if (hash.startsWith('$argon2id$')) {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }
  // Legacy bcrypt credentials remain valid; new passwords never use truncating bcrypt.
  return /^\$2[aby]\$/.test(hash) ? bcrypt.compare(password, hash) : false;
}
