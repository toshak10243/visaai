import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from './register.dto';
const input = {
  firstName: 'Demo',
  lastName: 'Student',
  email: 'demo@example.test',
  password: 'A sufficiently long passphrase',
  termsVersion:'2026-12-14-draft1',privacyVersion:'2026-12-14-draft1',termsAccepted:true,privacyAccepted:true,phone:'+919876543210',
};
describe('registration country scope', () => {
  it.each(['CA', 'AU', 'IE', 'AE', 'GB'])(
    'accepts supported destination %s',
    async (targetCountry) => {
      expect(
        await validate(
          plainToInstance(RegisterDto, { ...input, targetCountry }),
        ),
      ).toHaveLength(0);
    },
  );
  it.each(['DE', 'UK', 'UAE', 'USA', 'NZ', 'XX'])(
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
  it.each(['+353871234567','+971501234567','+447911123456','+61412345678','+14165551234'])('accepts international phone %s',async phone=>{expect(await validate(plainToInstance(RegisterDto,{...input,phone}))).toHaveLength(0)});
  it('rejects registration without explicit policy acceptance',async()=>{const errors=await validate(plainToInstance(RegisterDto,{...input,termsAccepted:false,privacyAccepted:false}));expect(errors.some(e=>e.property==='termsAccepted')).toBe(true);expect(errors.some(e=>e.property==='privacyAccepted')).toBe(true)});
  it('supports a single name with no surname',async()=>{expect(await validate(plainToInstance(RegisterDto,{...input,firstName:'A',lastName:undefined}))).toHaveLength(0)});

});
