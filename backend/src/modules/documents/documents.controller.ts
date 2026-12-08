import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { diskStorage } from 'multer'
import { extname } from 'path'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { DocumentsService } from './documents.service'

@Controller('documents')
@UseGuards(JwtAuthGuard)
export class DocumentsController {
  constructor(private readonly docsService: DocumentsService) {}

  @Get('my-docs')
  getMyDocuments(@CurrentUser() user: User) {
    const userId = user.id || (user as any).sub
    return this.docsService.getMyDocuments(userId)
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/documents',
        filename: (req: any, file: any, cb: any) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9)
          const ext = extname(file.originalname) || '.pdf'
          cb(null, `doc-${uniqueSuffix}${ext}`)
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 }, // Max 10MB
      fileFilter: (req: any, file: any, cb: any) => {
        if (!file.mimetype.match(/\/(pdf|jpg|jpeg|png|webp|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/)) {
          return cb(new BadRequestException('Only PDF, JPG, PNG, and DOCX documents are allowed'), false)
        }
        cb(null, true)
      },
    }),
  )
  uploadDocument(
    @CurrentUser() user: User,
    @UploadedFile() file: any,
    @Body('documentType') documentType: string,
    @Body('title') title?: string,
  ) {
    if (!file) throw new BadRequestException('Please select a file to upload')
    if (!documentType) throw new BadRequestException('documentType is required')
    const userId = user.id || (user as any).sub
    return this.docsService.uploadDocument(userId, file, documentType, title)
  }

  @Post(':id/verify')
  verifyDocument(@CurrentUser() user: User, @Param('id') id: string) {
    const userId = user.id || (user as any).sub
    return this.docsService.verifyDocument(userId, id)
  }

  @Delete(':id')
  deleteDocument(@CurrentUser() user: User, @Param('id') id: string) {
    const userId = user.id || (user as any).sub
    return this.docsService.deleteDocument(userId, id)
  }
}
