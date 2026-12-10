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
  Res,
  ParseUUIDPipe,
  Header,
  GoneException,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { memoryStorage } from 'multer'
import type { Response } from 'express'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { DocumentsService } from './documents.service'
import { renderDocumentReport } from './document-report'
import { ExtractionQueueService } from './extraction-queue.service'

@Controller('documents')
@UseGuards(JwtAuthGuard)
export class DocumentsController {
  constructor(private readonly docsService: DocumentsService, private readonly queue:ExtractionQueueService) {}
  @Get('extraction-jobs') @Header('Cache-Control','no-store') jobs(@CurrentUser() user:User){return this.queue.history(user.id)}
  @Post(':id/extract') @Header('Cache-Control','no-store') enqueue(@CurrentUser() user:User,@Param('id',ParseUUIDPipe) id:string){return this.queue.enqueue(user.id,id)}
  @Get('my-docs')
  @Header('Cache-Control', 'no-store')
  list(@CurrentUser() user: User) {
    return this.docsService.getMyDocuments(user.id)
  }

  @Get(':id/report')
  async report(@CurrentUser() user:User,@Param('id',ParseUUIDPipe) id:string,@Res() response:Response) {
    const report=await this.docsService.exportReport(user.id,id)
    response.set({'Content-Type':'text/html; charset=utf-8','Content-Disposition':`attachment; filename="AbroadOS-report-${id}.html"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; sandbox"}).send(renderDocumentReport(report))
  }

  @Get(':id/file')
  async file(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() response: Response,
  ) {
    const file = await this.docsService.download(user.id, id)
    response
      .set({
        'Content-Type': file.mime,
        'Content-Disposition': 'attachment; filename="document"',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      .send(file.buffer)
  }

  @Post('upload')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 2 },
    }),
  )
  upload(
    @CurrentUser() user: User,
    @UploadedFile() file: Express.Multer.File,
    @Body('documentType') type: string,
    @Body('title') title?: string,
  ) {
    return this.docsService.uploadDocument(user.id, file, type, title)
  }

  @Post(':id/verify')
  @Header('Cache-Control', 'no-store')
  verify(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    if(process.env.NODE_ENV!=='development')throw new GoneException('Use the durable /extract endpoint. Synchronous extraction is development-only.')
    return this.docsService.verifyDocument(
      user.id,
      id,
      `${user.firstName} ${user.lastName}`,
    )
  }

  @Post(':id/confirm')
  @Header('Cache-Control', 'no-store')
  confirm(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('fields') fields: Record<string, string>,
  ) {
    return this.docsService.confirm(
      user.id,
      id,
      fields,
      `${user.firstName} ${user.lastName}`,
    )
  }

  @Get(':id/history')
  @Header('Cache-Control', 'no-store')
  history(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.docsService.history(user.id, id)
  }

  @Delete(':id')
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.docsService.deleteDocument(user.id, id)
  }
}
