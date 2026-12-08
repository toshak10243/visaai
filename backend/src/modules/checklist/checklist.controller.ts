import { Controller, Get, Patch, Param, Body, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { ChecklistService } from './checklist.service'
import { DocumentStatus } from '../documents/entities/document.entity'
import { IsIn } from 'class-validator'

class UpdateStatusDto {
  @IsIn([DocumentStatus.NOT_STARTED, DocumentStatus.IN_PROGRESS, DocumentStatus.COLLECTED])
  status: DocumentStatus
}

@Controller('checklist')
@UseGuards(JwtAuthGuard)
export class ChecklistController {
  constructor(private readonly checklistService: ChecklistService) {}

  @Get()
  getChecklist(@CurrentUser() user: User) {
    const userId = user.id || (user as any).sub
    return this.checklistService.getChecklistForUser(userId)
  }

  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: User,
    @Param('id') documentId: string,
    @Body() dto: UpdateStatusDto,
  ) {
    const userId = user.id || (user as any).sub
    return this.checklistService.updateDocumentStatus(userId, documentId, dto.status)
  }
}
