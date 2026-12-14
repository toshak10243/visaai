import { PortfolioService } from './portfolio.service';
import { PortfolioController } from './portfolio.controller';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentProfile } from './entities/profile.entity';
import { User } from '../users/entities/user.entity';
import { ProfilesService } from './profiles.service';
import { ProfilesController } from './profiles.controller';
import { DashboardService } from './dashboard.service';
import { VisaDocument } from '../documents/entities/document.entity';
import { VisaApplication } from '../applications/entities/application.entity';
import { VisaDeadline } from '../deadlines/entities/deadline.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StudentProfile,
      User,
      VisaDocument,
      VisaApplication,
      VisaDeadline,
    ]),
  ],
  controllers: [ProfilesController, PortfolioController],
  providers: [ProfilesService, DashboardService, PortfolioService],
  exports: [ProfilesService],
})
export class ProfilesModule {}
