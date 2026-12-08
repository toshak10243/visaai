import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { VisaDocument } from '../documents/entities/document.entity'
import { VisaApplication } from '../applications/entities/application.entity'
import { ProfilesModule } from '../profiles/profiles.module'
import { ChecklistService } from './checklist.service'
import { ChecklistController } from './checklist.controller'

@Module({
  imports: [
    TypeOrmModule.forFeature([VisaDocument, VisaApplication]),
    ProfilesModule,
  ],
  controllers: [ChecklistController],
  providers: [ChecklistService],
  exports: [ChecklistService],
})
export class ChecklistModule {}

