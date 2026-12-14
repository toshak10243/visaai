import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from './register.dto';
const input = {
  firstName: 'Demo',
  lastName: 'Student',
  email: 'demo@example.test',
  password: 'Strong123!',
};
describe('registration country scope', () => {
  it.each(['CA', 'AU', 'DE'])(
    'accepts supported destination %s',
    async (targetCountry) => {
      expect(
        await validate(
          plainToInstance(RegisterDto, { ...input, targetCountry }),
        ),
      ).toHaveLength(0);
    },
  );
  it.each(['IE', 'UK', 'USA', 'NZ', 'XX'])(
    'rejects unsupported destination %s',
    async (targetCountry) => {
      const errors = await validate(
        plainToInstance(RegisterDto, { ...input, targetCountry }),
      );
      expect(errors.some((e) => e.property === 'targetCountry')).toBe(true);
    },
  );
  it('preserves optional destination for existing API clients', async () => {
    expect(await validate(plainToInstance(RegisterDto, input))).toHaveLength(0);
  });
});
