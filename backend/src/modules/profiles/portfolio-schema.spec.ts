import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PortfolioSaveDto } from './portfolio.controller';
import { randomUUID } from 'crypto';
import {
  PROFILE_SECTIONS,
  normalizeRecords,
  portfolioCompletion,
} from './portfolio-schema';
const section = (key: string) => PROFILE_SECTIONS.find((s) => s.key === key)!;
const record = (data: object) => [{ id: randomUUID(), ...data }];
describe('Structured student profile validation', () => {
  it('rejects ownership, role and unknown fields', () => {
    expect(() =>
      normalizeRecords(section('personal'), record({ userId: randomUUID() })),
    ).toThrow('Unknown profile field');
  });
  it('allows partial drafts and a single-name account without collecting identity again', () => {
    expect(
      normalizeRecords(section('personal'), record({ preferredName: 'T' }))[0]
        .preferredName,
    ).toBe('T');
    expect(portfolioCompletion({}).percentage).toBe(0);
  });
  it('rejects impossible dates and reversed ranges', () => {
    expect(() =>
      normalizeRecords(
        section('personal'),
        record({ dateOfBirth: '2025-02-30' }),
      ),
    ).toThrow();
    expect(() =>
      normalizeRecords(
        section('experience'),
        record({ startDate: '2026-03-01', endDate: '2025-01-01' }),
      ),
    ).toThrow();
  });
  it('uses original scales without conversions', () => {
    expect(() =>
      normalizeRecords(
        section('education'),
        record({ score: 4.5, maximumScore: 4 }),
      ),
    ).toThrow();
    expect(
      normalizeRecords(
        section('education'),
        record({ score: 3.5, maximumScore: 4 }),
      )[0].score,
    ).toBe(3.5);
  });
  it('checks TOEFL component ranges separately from the overall scale', () => {
    expect(() =>
      normalizeRecords(
        section('language'),
        record({
          testType: 'TOEFL',
          status: 'Completed',
          overall: 100,
          reading: 31,
        }),
      ),
    ).toThrow();
    expect(
      normalizeRecords(
        section('language'),
        record({
          testType: 'TOEFL',
          status: 'Completed',
          overall: 100,
          reading: 25,
        }),
      )[0].overall,
    ).toBe(100);
  });
  it('checks IELTS half bands and clears scores for planned tests', () => {
    expect(() =>
      normalizeRecords(
        section('language'),
        record({ testType: 'IELTS', status: 'Completed', overall: 6.7 }),
      ),
    ).toThrow();
    expect(
      normalizeRecords(
        section('language'),
        record({ testType: 'IELTS', status: 'Planned', overall: 7 }),
      )[0].overall,
    ).toBeNull();
  });
  it('keeps currency explicit and rejects unsafe or imprecise money', () => {
    expect(() =>
      normalizeRecords(section('finances'), record({ overallBudget: 1.001 })),
    ).toThrow();
    expect(() =>
      normalizeRecords(section('finances'), record({ overallBudget: -1 })),
    ).toThrow();
    expect(
      normalizeRecords(
        section('finances'),
        record({ currency: 'GBP', overallBudget: 20000.25 }),
      )[0].currency,
    ).toBe('GBP');
  });
  it('allows undecided plans and no-history choices without optional-field penalties', () => {
    const result = portfolioCompletion({
      destinations: record({ primaryCountry: 'Undecided' }),
      language: record({ testType: 'Not taken', status: 'Not taken' }),
      experience: record({ type: 'Fresher' }),
      finances: record({ currency: 'INR', fundingSource: 'Undecided' }),
      immigration: record({ type: 'No prior history', reviewed: true }),
    });
    expect(result.sections.filter((s) => s.complete).length).toBe(5);
  });
  it('does not permit Germany or Dubai as a new country selection', () => {
    for (const country of ['Germany', 'Dubai'])
      expect(() =>
        normalizeRecords(
          section('destinations'),
          record({ primaryCountry: country }),
        ),
      ).toThrow();
    expect(
      normalizeRecords(
        section('destinations'),
        record({ primaryCountry: 'UAE', destinationCity: 'Dubai' }),
      )[0].destinationCity,
    ).toBe('Dubai');
  });
  it('bounds repeatable records and never awards completion for empty objects', () => {
    expect(() =>
      normalizeRecords(
        section('education'),
        Array.from({ length: 51 }, () => ({ id: randomUUID() })),
      ),
    ).toThrow();
    expect(
      portfolioCompletion({ education: record({}) }).sections.find(
        (s) => s.key === 'education',
      )?.complete,
    ).toBe(false);
  });
});

describe('Profile request boundary', () => {
  it('rejects injected owner fields and invalid revisions', async () => {
    for (const body of [
      { revision: 0, step: 1, records: [], userId: randomUUID() },
      { revision: -1, step: 1, records: [] },
      { revision: 0, step: 9, records: [] },
      { revision: 0, step: 1, records: 'invalid' },
    ])
      expect(
        (
          await validate(plainToInstance(PortfolioSaveDto, body), {
            whitelist: true,
            forbidNonWhitelisted: true,
          })
        ).length,
      ).toBeGreaterThan(0);
  });
  it('accepts a bounded partial draft', async () => {
    expect(
      await validate(
        plainToInstance(PortfolioSaveDto, {
          revision: 0,
          step: 1,
          records: [],
        }),
      ),
    ).toHaveLength(0);
  });
  it('checks alternative destinations as explicit market codes without duplicates', () => {
    expect(
      normalizeRecords(
        section('destinations'),
        record({
          primaryCountry: 'Canada',
          alternativeCountries: ['Ireland', 'UAE'],
        }),
      )[0].alternativeCountries,
    ).toEqual(['Ireland', 'UAE']);
    expect(() =>
      normalizeRecords(
        section('destinations'),
        record({ alternativeCountries: ['Germany'] }),
      ),
    ).toThrow();
    expect(() =>
      normalizeRecords(
        section('destinations'),
        record({ alternativeCountries: ['UAE', 'UAE'] }),
      ),
    ).toThrow();
  });
});
