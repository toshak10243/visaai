import { DiscoveryMaintenance } from './discovery.maintenance';
import { DataSource } from 'typeorm';
import { User } from '../users/entities/user.entity';
import * as sources from './discovery.source';

describe('source monitoring permissions and fenced observations', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });
  function fixture(enabled = true, owned = true, approved = true) {
    const statements: { sql: string; args: any[] }[] = [];
    const query = jest.fn(async (sql: string, args: any[] = []) => {
      statements.push({ sql, args });
      if (sql.includes('SELECT enabled,last_dispatch_at'))
        return [{ enabled, dispatched_recently: false }];
      if (sql.includes('SELECT j.id,j.source_id'))
        return [
          {
            id: 'job',
            source_id: 'source',
            url: 'https://example.edu/course',
            last_digest: null,
          },
        ];
      if (sql.includes('SELECT s.approved,c.enabled'))
        return [{ approved, enabled }];
      if (sql.includes('SELECT id FROM discovery_source_jobs'))
        return owned ? [{ id: 'job' }] : [];
      if (sql.includes('SELECT approved FROM discovery_sources'))
        return [{ approved }];
      return [];
    });
    const db = {
      query,
      transaction: async (fn: any) => fn({ query }),
    } as unknown as DataSource;
    return { service: new DiscoveryMaintenance(db), query, statements };
  }
  it('denies student access before any maintenance query', async () => {
    const { service, query } = fixture();
    await expect(
      service.inventory({ role: 'student' } as User),
    ).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('requires explicit permission notes and bounded intervals', async () => {
    const { service, query } = fixture();
    await expect(
      service.approve({ role: 'admin' } as User, 'id', true, '', 168),
    ).rejects.toThrow();
    await expect(
      service.approve({ role: 'admin' } as User, 'id', true, 'review', 1),
    ).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('does not perform HTTP while disabled', async () => {
    const fetch = jest.spyOn(sources, 'fetchPublicSource');
    await fixture(false).service.tick();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not access a page when robots denies it', async () => {
    const f = fixture();
    const fetch = jest
      .spyOn(sources, 'fetchPublicSource')
      .mockResolvedValue({
        status: 200,
        body: 'User-agent: *\nDisallow: /',
        type: 'text/plain',
      });
    await f.service.tick();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(
      f.statements.find((s) =>
        s.sql.startsWith(
          'INSERT INTO discovery_source_reviews(source_id,job_id',
        ),
      )?.args[2],
    ).toBe('blocked');
  });
  it('records a digest baseline without changing verified facts', async () => {
    jest.useFakeTimers();
    const f = fixture();
    jest
      .spyOn(sources, 'fetchPublicSource')
      .mockResolvedValueOnce({
        status: 200,
        body: 'User-agent: *\nAllow: /',
        type: 'text/plain',
      })
      .mockResolvedValueOnce({
        status: 200,
        body: '<h1>Fees</h1><p>100</p>',
        type: 'text/html',
      });
    const work = f.service.tick();
    await jest.advanceTimersByTimeAsync(30001);
    await work;
    expect(
      f.statements.find((s) =>
        s.sql.startsWith(
          'INSERT INTO discovery_source_reviews(source_id,job_id',
        ),
      )?.args[2],
    ).toBe('baseline');
    expect(
      f.statements.some((s) => s.sql.includes('UPDATE discovery_programmes')),
    ).toBe(false);
    expect(
      f.statements.find((s) =>
        s.sql.includes('SELECT id FROM discovery_source_jobs'),
      )?.sql,
    ).toContain('lease_until>now()');
  });
  it('drops stale worker results after lease loss', async () => {
    const f = fixture(true, false);
    jest
      .spyOn(sources, 'fetchPublicSource')
      .mockResolvedValue({ status: 403, body: '', type: 'text/plain' });
    await f.service.tick();
    expect(
      f.statements.some((s) =>
        s.sql.startsWith('UPDATE discovery_sources SET last_checked'),
      ),
    ).toBe(false);
  });
  it('does not fetch the page after permission revocation during delay', async () => {
    jest.useFakeTimers();
    const f = fixture(true, true, false);
    const fetch = jest
      .spyOn(sources, 'fetchPublicSource')
      .mockResolvedValue({
        status: 200,
        body: 'User-agent: *\nAllow: /',
        type: 'text/plain',
      });
    const work = f.service.tick();
    await jest.advanceTimersByTimeAsync(30001);
    await work;
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(
      f.statements.find((s) =>
        s.sql.startsWith(
          'INSERT INTO discovery_source_reviews(source_id,job_id',
        ),
      )?.args[2],
    ).toBe('blocked');
  });
});
