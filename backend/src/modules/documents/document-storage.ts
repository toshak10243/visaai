import {
  Injectable,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  mkdir,
  lstat,
  realpath,
  writeFile,
  rename,
  readFile,
  unlink,
  readdir,
} from 'fs/promises';
import { resolve, join } from 'path';
import { randomUUID } from 'crypto';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
export const safeDocumentKey = (key: string) =>
  /^[a-f0-9-]{36}\.(pdf|png|jpg|docx)$/.test(key);
@Injectable()
export class DocumentStorage implements OnModuleInit {
  private client?: S3Client;
  readonly root: string;
  readonly provider: string;
  readonly maxBytes: number;
  readonly quotaBytes: number;
  constructor(private readonly config: ConfigService) {
    this.root = resolve(
      config.get('PRIVATE_DOCUMENT_ROOT') || 'private-storage/documents',
    );
    this.provider = config.get('DOCUMENT_STORAGE_PROVIDER') || 'local';
    this.maxBytes = Number(
      config.get('DOCUMENT_MAX_BYTES') || 25 * 1024 * 1024,
    );
    this.quotaBytes = Number(
      config.get('DOCUMENT_STUDENT_QUOTA_BYTES') || 500 * 1024 * 1024,
    );
  }
  async onModuleInit() {
    if (
      !['local', 's3'].includes(this.provider) ||
      !Number.isSafeInteger(this.maxBytes) ||
      this.maxBytes < 1024 ||
      this.maxBytes > 25 * 1024 * 1024 ||
      !Number.isSafeInteger(this.quotaBytes) ||
      this.quotaBytes < this.maxBytes
    )
      throw new Error('Invalid document storage limits');
    if (
      this.config.get('NODE_ENV') === 'production' &&
      this.config.get('DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT') === 'true'
    )
      throw new Error('Development scanner bypass is forbidden in production');
    if (
      this.config.get('NODE_ENV') === 'production' &&
      !this.config.get('CLAMAV_HOST')
    )
      throw new Error('Production document scanner must be configured');
    if (this.provider === 's3') {
      const endpoint = this.config.get<string>('DOCUMENT_S3_ENDPOINT');
      if (
        !(
          this.config.get('DOCUMENT_S3_BUCKET') ||
          this.config.get('AWS_S3_BUCKET')
        ) ||
        !(
          this.config.get('DOCUMENT_S3_REGION') || this.config.get('AWS_REGION')
        ) ||
        (endpoint && !endpoint.startsWith('https://'))
      )
        throw new Error('Private S3 configuration is incomplete or insecure');
      this.client = new S3Client({
        region:
          this.config.get('DOCUMENT_S3_REGION') ||
          this.config.get('AWS_REGION'),
        ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      });
    } else await this.ensureRoot();
  }
  private validate(key: string) {
    if (!safeDocumentKey(key))
      throw new ServiceUnavailableException(
        'Invalid private storage reference',
      );
  }
  private async ensureRoot() {
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    const info = await lstat(this.root);
    const actual = await realpath(this.root);
    if (
      info.isSymbolicLink() ||
      (process.platform === 'win32'
        ? actual.toLowerCase() !== this.root.toLowerCase()
        : actual !== this.root)
    )
      throw new ServiceUnavailableException(
        'Unsafe document storage directory',
      );
  }
  private prefix(key: string) {
    const prefix = this.config.get('DOCUMENT_S3_PREFIX') || 'documents';
    if (
      !/^[a-zA-Z0-9_/-]+$/.test(prefix) ||
      prefix.split('/').some((p: string) => !p || p === '..')
    )
      throw new ServiceUnavailableException('Invalid storage prefix');
    return prefix + '/' + key;
  }
  private bucket() {
    return (this.config.get<string>('DOCUMENT_S3_BUCKET') ||
      this.config.get<string>('AWS_S3_BUCKET'))!;
  }
  async put(key: string, encrypted: Buffer) {
    this.validate(key);
    if (encrypted.length > this.maxBytes + 1024)
      throw new ServiceUnavailableException(
        'Stored document exceeds configured bounds',
      );
    if (this.client) {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket(),
          Key: this.prefix(key),
          Body: encrypted,
          ContentType: 'application/octet-stream',
          ServerSideEncryption: 'AES256',
          IfNoneMatch: '*',
        }),
      );
      return;
    }
    await this.ensureRoot();
    const temporary = join(this.root, randomUUID() + '.tmp');
    try {
      await writeFile(temporary, encrypted, { flag: 'wx', mode: 0o600 });
      if (await this.exists(key)) throw new Error('Storage collision');
      await rename(temporary, join(this.root, key));
    } finally {
      await unlink(temporary).catch(() => undefined);
    }
  }
  async get(key: string, provider = this.provider) {
    this.validate(key);
    if (
      !['local', 's3'].includes(provider) ||
      (provider === 's3' && !this.client)
    )
      throw new ServiceUnavailableException(
        'Document storage provider unavailable',
      );
    if (provider === 's3' && this.client) {
      const result = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket(), Key: this.prefix(key) }),
      );
      if (!result.Body) throw new Error('Missing object');
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const part of result.Body as AsyncIterable<Uint8Array>) {
        size += part.length;
        if (size > this.maxBytes + 1024) throw new Error('Object limit');
        chunks.push(Buffer.from(part));
      }
      return Buffer.concat(chunks);
    }
    await this.ensureRoot();
    const path = join(this.root, key),
      stat = await lstat(path);
    if (
      stat.isSymbolicLink() ||
      !stat.isFile() ||
      stat.size > this.maxBytes + 1024
    )
      throw new ServiceUnavailableException('Unsafe private file');
    return readFile(path);
  }
  async exists(key: string) {
    this.validate(key);
    if (this.client) {
      try {
        await this.client.send(
          new HeadObjectCommand({
            Bucket: this.bucket(),
            Key: this.prefix(key),
          }),
        );
        return true;
      } catch (e) {
        if ((e as { name: string }).name === 'NotFound') return false;
        throw e;
      }
    }
    await this.ensureRoot();
    try {
      const stat = await lstat(join(this.root, key));
      if (stat.isSymbolicLink() || !stat.isFile())
        throw new Error('Unsafe file');
      return true;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false;
      throw e;
    }
  }
  async delete(key: string, provider = this.provider) {
    this.validate(key);
    if (
      !['local', 's3'].includes(provider) ||
      (provider === 's3' && !this.client)
    )
      throw new ServiceUnavailableException(
        'Document storage provider unavailable',
      );
    if (provider === 's3' && this.client) {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket(),
          Key: this.prefix(key),
        }),
      );
      return;
    }
    await this.ensureRoot();
    try {
      const p = join(this.root, key);
      if ((await lstat(p)).isSymbolicLink()) throw new Error('Unsafe file');
      await unlink(p);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    }
  }
  async promote(key: string, provider = this.provider) {
    if (provider === 'local') {
      await this.get(key, 'local');
      return;
    }
    if (!(await this.exists(key)))
      throw new ServiceUnavailableException('Private file is unavailable');
  }
  async inventory() {
    if (this.provider !== 'local') return [];
    await this.ensureRoot();
    return (await readdir(this.root, { withFileTypes: true }))
      .filter(
        (f) =>
          f.isFile() &&
          (safeDocumentKey(f.name) || /^[a-f0-9-]{36}\.tmp$/.test(f.name)),
      )
      .map((f) => f.name);
  }
  async removeOrphan(key: string) {
    if (!safeDocumentKey(key) && !/^[a-f0-9-]{36}\.tmp$/.test(key))
      throw new Error('Unsafe cleanup key');
    await this.ensureRoot();
    const path = join(this.root, key),
      stat = await lstat(path);
    if (
      stat.isSymbolicLink() ||
      !stat.isFile() ||
      Date.now() - stat.mtimeMs < 24 * 3600000
    )
      return;
    await unlink(path);
  }
}
