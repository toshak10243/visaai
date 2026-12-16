import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parseCatalogueCsv } from './discovery.csv';
import { validateFacts, safeLink, DESTINATIONS } from './discovery.model';

describe('Public reviewed catalogue release', () => {
  // __dirname is backend/src/modules/discovery: project root is four parents.
  const root = resolve(__dirname, '../../../..', 'docs/catalogue');
  const read = (name: string) => readFileSync(resolve(root, name), 'utf8');
  const initial = JSON.parse(read('initial-official-programmes.json'));
  const expanded = JSON.parse(read('expanded-official-programmes.json'));
  const all = [...initial, ...expanded];
  it('validates reviewed amendments against immutable prior public facts', () => {
    const updates = JSON.parse(read('phase52-reviewed-updates.json'));
    expect(updates.length).toBe(17);
    for (const r of updates) {
      expect(r.expectedFacts).toEqual(all.find((p) => p.slug === r.slug).facts);
      expect(() => validateFacts(r.facts)).not.toThrow();
      expect(r.facts.requirementsComplete).toBe(false);
      expect(r.facts.verifiedOn).toBe('2026-12-16');
    }
  });
  it('round trips the complete expanded release through CSV without losing nested provenance', () => {
    expect(parseCatalogueCsv(read('expanded-official-programmes.csv'))).toEqual(
      expanded,
    );
  });
  it('validates every real source record and preserves the launch destination scope', () => {
    for (const r of all) {
      expect(() => validateFacts(r.facts)).not.toThrow();
      expect(() => safeLink(r.university.website)).not.toThrow();
      expect(Object.hasOwn(DESTINATIONS, r.university.country)).toBe(true);
      expect(r.facts.requirementsComplete).toBe(false);
      expect(r.facts.sources.length).toBeGreaterThan(0);
      expect(r.university.name).not.toMatch(/synthetic|specimen/i);
    }
  });
  it('has no duplicate programme slugs or same-campus title/level identities', () => {
    expect(new Set(all.map((r) => r.slug)).size).toBe(all.length);
    expect(
      new Set(
        all.map((r) =>
          [
            r.university.slug,
            r.campus.name,
            r.facts.title.toLowerCase(),
            r.facts.level,
          ].join('|'),
        ),
      ).size,
    ).toBe(all.length);
  });
});
