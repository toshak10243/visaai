import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { sniffUpload, DOCX_MIME } from './document-vault.service';
import { PrivateFileSecurity } from './private-file-security';
import { DocumentStorage, safeDocumentKey } from './document-storage';
import { DOCUMENT_TYPE_REGISTRY } from './document-types';
const file = (name: string, data: Buffer, mime = 'application/pdf') =>
  ({
    originalname: name,
    buffer: data,
    size: data.length,
    mimetype: mime,
  }) as Express.Multer.File;
describe('Vault upload trust boundary', () => {
  it('checks extensions, MIME and signatures independently', () => {
    const b = Buffer.from('%PDF-1.7');
    expect(sniffUpload(file('sample.pdf', b), 100).mime).toBe(
      'application/pdf',
    );
    for (const f of [
      file('sample.exe', b),
      file('sample.pdf', Buffer.from('MZ executable')),
      file('sample.pdf', b, 'image/png'),
      file('../sample.pdf', b),
      file('sample.pdf', b),
    ]) {
      if (
        f.originalname === 'sample.pdf' &&
        f.buffer === b &&
        f.mimetype === 'application/pdf'
      )
        expect(() => sniffUpload(f, 2)).toThrow();
      else expect(() => sniffUpload(f, 100)).toThrow();
    }
  });
  it('does not accept arbitrary archives based only on the Office MIME', () => {
    expect(() =>
      sniffUpload(
        file('archive.zip', Buffer.from([80, 75, 3, 4]), DOCX_MIME),
        100,
      ),
    ).toThrow();
    expect(
      sniffUpload(
        file('document.docx', Buffer.from([80, 75, 3, 4]), DOCX_MIME),
        100,
      ).mime,
    ).toBe(DOCX_MIME);
  });
  it('rejects control characters, double-extension disguises and unsafe storage keys', () => {
    for (const name of ['x.pdf.exe', 'x\u0000.pdf', 'folder\\x.pdf'])
      expect(() =>
        sniffUpload(file(name, Buffer.from('%PDF-')), 100),
      ).toThrow();
    expect(safeDocumentKey('../x.pdf')).toBe(false);
    expect(safeDocumentKey('00000000-0000-4000-8000-000000000000.docx')).toBe(
      true,
    );
  });
  it('has unique type identifiers across all initial categories', () => {
    expect(new Set(DOCUMENT_TYPE_REGISTRY.map((t) => t.id)).size).toBe(
      DOCUMENT_TYPE_REGISTRY.length,
    );
    expect(new Set(DOCUMENT_TYPE_REGISTRY.map((t) => t.category)).size).toBe(9);
  });
  it('reads earlier key versions without replacing keys and fails on tampering', () => {
    const keys = {
      old: randomBytes(32).toString('base64'),
      next: randomBytes(32).toString('base64'),
    };
    const old = new PrivateFileSecurity(
        new ConfigService({
          DOCUMENT_ENCRYPTION_KEYS: JSON.stringify(keys),
          DOCUMENT_ENCRYPTION_KEY_ID: 'old',
        }),
      ),
      next = new PrivateFileSecurity(
        new ConfigService({
          DOCUMENT_ENCRYPTION_KEYS: JSON.stringify(keys),
          DOCUMENT_ENCRYPTION_KEY_ID: 'next',
        }),
      );
    const ciphertext = old.encrypt(Buffer.from('synthetic'), 'key', 'owner');
    expect(next.decrypt(ciphertext, 'key', 'owner').toString()).toBe(
      'synthetic',
    );
    ciphertext[ciphertext.length - 1] ^= 1;
    expect(() => next.decrypt(ciphertext, 'key', 'owner')).toThrow();
  });
  it('never implicitly bypasses absent scanner in development', async () => {
    await expect(
      new PrivateFileSecurity(
        new ConfigService({ NODE_ENV: 'development' }),
      ).scan(Buffer.from('synthetic')),
    ).rejects.toThrow('not configured');
  });
});

describe('Optional storage provider contract (offline SDK fixture)', () => {
  it('uses private encrypted-object requests with standard AWS configuration', async () => {
    const storage = new DocumentStorage(
      new ConfigService({
        DOCUMENT_STORAGE_PROVIDER: 's3',
        AWS_REGION: 'us-east-1',
        AWS_S3_BUCKET: 'synthetic-private-bucket',
        NODE_ENV: 'development',
      }),
    );
    await storage.onModuleInit();
    const commands: Array<{ input: Record<string, unknown> }> = [];
    const client = (
      storage as unknown as {
        client: { send: (command: unknown) => Promise<unknown> };
      }
    ).client;
    client.send = async (command) => {
      commands.push(command as { input: Record<string, unknown> });
      return {};
    };
    await storage.put(
      '00000000-0000-4000-8000-000000000000.docx',
      Buffer.from('synthetic ciphertext'),
    );
    expect(commands[0].input.Bucket).toBe('synthetic-private-bucket');
    expect(commands[0].input.ServerSideEncryption).toBe('AES256');
    expect(commands[0].input.ContentType).toBe('application/octet-stream');
    expect(commands[0].input.IfNoneMatch).toBe('*');
  });
  it('blocks development scanning bypass in production', async () => {
    await expect(
      new DocumentStorage(
        new ConfigService({
          NODE_ENV: 'production',
          DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT: 'true',
        }),
      ).onModuleInit(),
    ).rejects.toThrow('forbidden');
  });
});
