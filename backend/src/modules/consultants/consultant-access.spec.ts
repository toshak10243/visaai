import { assertConsultantAccess } from './consultant-access';
import { User, UserRole } from '../users/entities/user.entity';
const actor = (role: UserRole) => ({ id: 'reviewer', role }) as User;
function setup(assigned: boolean, active = true) {
  const assignment = {
      findOne: jest
        .fn()
        .mockResolvedValue(
          assigned ? { studentId: 'student', consultantId: 'reviewer' } : null,
        ),
    },
    users = {
      findOne: jest.fn().mockResolvedValue(active ? { id: 'student' } : null),
    };
  return {
    assignment,
    manager: {
      getRepository: (entity: unknown) =>
        entity === User ? users : assignment,
    },
  };
}
describe('assigned consultant boundary', () => {
  it('denies unassigned consultants', async () => {
    const s = setup(false);
    await expect(
      assertConsultantAccess(
        s.manager as never,
        actor(UserRole.CONSULTANT),
        'student',
      ),
    ).rejects.toThrow('not found');
  });
  it('checks the exact owner and current reviewer under a shared transaction lock', async () => {
    const s = setup(true);
    await assertConsultantAccess(
      s.manager as never,
      actor(UserRole.CONSULTANT),
      'student',
      true,
    );
    expect(s.assignment.findOne).toHaveBeenCalledWith({
      where: { studentId: 'student', consultantId: 'reviewer' },
      lock: { mode: 'pessimistic_read' },
    });
  });
  it('denies student-role actors', async () => {
    const s = setup(true);
    await expect(
      assertConsultantAccess(
        s.manager as never,
        actor(UserRole.STUDENT),
        'student',
      ),
    ).rejects.toThrow();
  });
  it('denies inactive target students', async () => {
    const s = setup(true, false);
    await expect(
      assertConsultantAccess(
        s.manager as never,
        actor(UserRole.CONSULTANT),
        'student',
      ),
    ).rejects.toThrow();
  });
  it('allows administrator oversight', async () => {
    const s = setup(false);
    await expect(
      assertConsultantAccess(
        s.manager as never,
        actor(UserRole.ADMIN),
        'student',
      ),
    ).resolves.toBeUndefined();
  });
  it('blocks self-review even for administrators', async () => {
    const s = setup(true);
    await expect(
      assertConsultantAccess(
        s.manager as never,
        actor(UserRole.ADMIN),
        'reviewer',
      ),
    ).rejects.toThrow();
  });
});
