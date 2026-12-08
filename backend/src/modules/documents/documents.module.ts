import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { VisaDocument } from './entities/document.entity'
import { StudentProfile } from '../profiles/entities/profile.entity'
import { DocumentsService } from './documents.service'
import { DocumentsController } from './documents.controller'

@Module({
  imports: [TypeOrmModule.forFeature([VisaDocument, StudentProfile])],
  controllers: [DocumentsController],
  providers: [DocumentsService],
  exports: [DocumentsService],
})
export class DocumentsModule {}
