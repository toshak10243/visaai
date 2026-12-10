import {
  currentRule,
  publicProgramme,
  ShortlistService,
} from './shortlist.service';
import { EligibilityRuleSet } from '../eligibility/eligibility.entity';
const day = '2026-12-10';
const rule = {
  id: 'r1',
  scopeKey: 'scope',
  version: 1,
  country: 'DE',
  institution: 'Fictional institution',
  programme: 'Fictional course',
  state: 'published',
  validUntil: day,
  intakeDate: day,
  createdBy: 'private',
  publishedBy: 'private',
} as EligibilityRuleSet;
describe('programme publication and owner boundaries', () => {
  it('includes inclusive validity and intake boundaries', () =>
    expect(currentRule(rule, day)).toBe(true));
  it.each([
    { state: 'draft' },
    { state: 'retired' },
    { validUntil: '2026-12-09' },
    { intakeDate: '2026-12-09' },
  ])('excludes unavailable programmes %j', (change) =>
    expect(currentRule({ ...rule, ...change } as EligibilityRuleSet, day)).toBe(
      false,
    ),
  );
  it('handles absent current rules', () =>
    expect(currentRule(undefined, day)).toBe(false));
  it('excludes internal actor IDs from catalogue snapshots', () => {
    expect(publicProgramme(rule)).not.toHaveProperty('createdBy');
    expect(publicProgramme(rule)).not.toHaveProperty('scopeKey');
  });
  it('scopes deletion to the authenticated owner', async () => {
    const saved = { delete: jest.fn().mockResolvedValue({ affected: 1 }) };
    const service = new ShortlistService(
      saved as never,
      {} as never,
      {} as never,
    );
    await service.remove('owner', 'item');
    expect(saved.delete).toHaveBeenCalledWith({ id: 'item', userId: 'owner' });
  });
  it('does not report successful removal of another owner item', async () => {
    const saved = { delete: jest.fn().mockResolvedValue({ affected: 0 }) };
    await expect(
      new ShortlistService(saved as never, {} as never, {} as never).remove(
        'owner',
        'foreign',
      ),
    ).rejects.toThrow('Saved programme not found');
  });
  it('rejects comparisons when any selected record is not owned', async () => {
    const saved = { find: jest.fn().mockResolvedValue([]) };
    await expect(
      new ShortlistService(saved as never, {} as never, {} as never).list(
        'owner',
        ['foreign', 'missing'],
      ),
    ).rejects.toThrow('not found in your shortlist');
  });
});
