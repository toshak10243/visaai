import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { StudentProfile } from './entities/profile.entity'
import { User } from '../users/entities/user.entity'
import { ProfilesService } from './profiles.service'
import { ProfilesController } from './profiles.controller'

@Module({
  imports: [TypeOrmModule.forFeature([StudentProfile, User])],
  controllers: [ProfilesController],
  providers: [ProfilesService],
  exports: [ProfilesService],
})
export class ProfilesModule {}

