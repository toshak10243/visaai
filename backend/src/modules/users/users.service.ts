import { Injectable, NotFoundException, ConflictException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { MoreThan, Repository } from 'typeorm'
import { User, AuthProvider } from './entities/user.entity'
import { AccountSettingsDto } from '../../auth/dto/account-settings.dto'

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  async findById(id: string): Promise<User> {
    const user = await this.usersRepo.findOne({ where: { id } })
    if (!user) throw new NotFoundException('User not found')
    return user
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepo.findOne({ where: { email: email.toLowerCase() } })
  }

  async findByEmailWithSecrets(email: string): Promise<User | null> {
    return this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .addSelect('user.refreshTokenHash')
      .where('user.email = :email', { email: email.toLowerCase() })
      .getOne()
  }

  async findByIdWithSecrets(id: string): Promise<User | null> {
    return this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.refreshTokenHash')
      .where('user.id = :id', { id })
      .getOne()
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    return this.usersRepo.findOne({ where: { googleId } })
  }

  async updateSettings(userId: string, settings: AccountSettingsDto, phoneChanged: boolean): Promise<User> {
    await this.usersRepo.update(userId, { ...settings, ...(phoneChanged ? { isPhoneVerified: false } : {}) })
    return this.findById(userId)
  }

  async changePassword(userId: string, previousHash: string, nextHash: string): Promise<boolean> {
    return this.usersRepo.manager.transaction(async manager=>{
      const result=await manager.getRepository(User).update({id:userId,passwordHash:previousHash,isActive:true},{passwordHash:nextHash,refreshTokenHash:null,passwordResetToken:null,passwordResetExpiry:null});
      if(result.affected===1)await manager.query("UPDATE auth_sessions SET revoked_at=now(),revoke_reason='password_changed' WHERE user_id=$1 AND revoked_at IS NULL",[userId]);
      return result.affected===1;
    });
  }

async createLocal(data: {
  firstName: string
  lastName: string
  email: string
  passwordHash: string
  phone?: string
  targetCountry?: string
}): Promise<User> {
  const existing = await this.findByEmail(data.email)
  if (existing) throw new ConflictException('Email already registered')

  const user = this.usersRepo.create({
    ...data,
    email: data.email.toLowerCase(),
    provider: AuthProvider.LOCAL,
  })
  try { return await this.usersRepo.save(user) } catch (error) { if ((error as {code?:string}).code === '23505') throw new ConflictException('Account already exists. Sign in or recover your account.'); throw error }
}

  async createFromGoogle(data: {
    firstName: string
    lastName: string
    email: string
    googleId: string
    avatarUrl?: string | null
  }): Promise<User> {
    const user = this.usersRepo.create({
      ...data,
      email: data.email.toLowerCase(),
      provider: AuthProvider.GOOGLE,
      isEmailVerified: true,
    })
    return this.usersRepo.save(user)
  }

  async updateRefreshToken(userId: string, hash: string | null): Promise<void> {
    await this.usersRepo.update(userId, { refreshTokenHash: hash })
  }

  async rotateRefreshToken(userId: string, previousHash: string, nextHash: string): Promise<boolean> {
    const result = await this.usersRepo.update(
      { id: userId, refreshTokenHash: previousHash, isActive: true },
      { refreshTokenHash: nextHash },
    )
    return result.affected === 1
  }

  async revokeRefreshToken(userId: string, hash: string): Promise<void> {
    await this.usersRepo.update({ id: userId, refreshTokenHash: hash }, { refreshTokenHash: null })
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.usersRepo.update(userId, { isEmailVerified: true })
  }
  async upgradePasswordHash(userId:string,previousHash:string,nextHash:string) {
    const result=await this.usersRepo.update({id:userId,passwordHash:previousHash,isActive:true},{passwordHash:nextHash});return result.affected===1;
  }

  async markPhoneVerified(userId: string): Promise<void> {
    await this.usersRepo.update(userId, { isPhoneVerified: true })
  }

  async savePasswordResetToken(
    userId: string,
    token: string,
    expiry: Date,
  ): Promise<void> {
    await this.usersRepo.update(userId, {
      passwordResetToken:  token,
      passwordResetExpiry: expiry,
    })
  }

  async findByPasswordResetToken(token: string): Promise<User | null> {
    return this.usersRepo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .addSelect('u.passwordResetToken')
      .addSelect('u.passwordResetExpiry')
      .where('u.passwordResetToken = :token', { token })
      .getOne()
  }

  async resetPassword(userId: string, tokenHash: string, passwordHash: string): Promise<boolean> {
    return this.usersRepo.manager.transaction(async manager=>{
      const result=await manager.getRepository(User).update({id:userId,passwordResetToken:tokenHash,passwordResetExpiry:MoreThan(new Date()),isActive:true},{passwordHash,passwordResetToken:null,passwordResetExpiry:null,refreshTokenHash:null});
      if(result.affected===1)await manager.query("UPDATE auth_sessions SET revoked_at=now(),revoke_reason='password_reset' WHERE user_id=$1 AND revoked_at IS NULL",[userId]);
      return result.affected===1;
    });
  }
}
