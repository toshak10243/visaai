import { AuthSecurityService } from './auth-security.service';
import { ConfigService } from '@nestjs/config';

describe('remembered device lifetime', () => {
  function fixture(remember: boolean) {
    const row = { remember_me: remember, last_activity_at: new Date(0), token_hash: 'current', expires_at: new Date(Date.now()+30*86400000), idle_expires_at: new Date(Date.now()+30*86400000) };
    const tx = { query: jest.fn(async (sql: string) => sql.includes('FROM users') ? [{isActive:true,isEmailVerified:true}] : [row]) };
    const db = { query: jest.fn(async () => [row]), transaction: async (fn: (x: unknown)=>unknown) => fn(tx) };
    const service = new AuthSecurityService(db as any, new ConfigService({AUTH_IDLE_SECONDS:86400}), {} as any);
    jest.spyOn(service,'event').mockResolvedValue(undefined);
    return {service,db,tx};
  }
  it.each([true,false])('creates remembered=%s with the correct absolute and idle limits',async remember=>{
    const {service,tx}=fixture(remember);
    await service.createSession('user','sid','hash',remember,'Browser');
    const call=tx.query.mock.calls.find(([sql])=>sql.includes('INSERT INTO auth_sessions')) as any;
    expect(call[1].slice(5)).toEqual(remember?[2592000,2592000]:[86400,86400]);
  });
  it.each([true,false])('keeps remembered=%s policy during activity and rotation',async remember=>{
    const {service,db,tx}=fixture(remember);
    await service.activeSession('user','sid');
    expect((db.query.mock.calls.at(-1) as any)[1][2]).toBe(remember?2592000:86400);
    await service.rotate('user','sid','current','next');
    const call=tx.query.mock.calls.find(([sql])=>sql.includes('WITH changed')) as any;
    expect(call[1][2]).toBe(remember?2592000:86400);
    expect(call[0]).toContain('LEAST(expires_at');
  });
});
