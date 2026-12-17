import { DiscoveryModule } from '../discovery/discovery.module';
import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DocumentsModule } from '../documents/documents.module';
import { WorkflowService } from './workflow.service';
import { WorkflowController } from './workflow.controller';
@Module({
  imports: [AuthModule, DocumentsModule, DiscoveryModule],
  providers: [WorkflowService],
  controllers: [WorkflowController],
})
export class WorkflowModule {}
