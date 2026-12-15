import { ConfigService } from '@nestjs/config';
import { databasePoolPolicy } from './pool-policy';

describe('database connection budget', () => {
  it('bounds each replica while leaving cluster-wide sizing explicit', () => {
    expect(databasePoolPolicy(new ConfigService()).max).toBe(10);
    expect(
      databasePoolPolicy(new ConfigService({ DB_POOL_MAX: '4' })).max,
    ).toBe(4);
  });
  it.each([0, -1, 51, 'NaN', '2.5'])(
    'rejects unsafe connection counts: %s',
    (value) => {
      expect(() =>
        databasePoolPolicy(new ConfigService({ DB_POOL_MAX: value })),
      ).toThrow();
    },
  );
});
