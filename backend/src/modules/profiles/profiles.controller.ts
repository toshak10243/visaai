import { Controller, Get, Put, Post, Body, UseGuards, UseInterceptors, UploadedFile, BadRequestException, Header, HttpCode } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { memoryStorage } from 'multer'
import { randomUUID } from 'crypto'
import { mkdir, writeFile, unlink } from 'fs/promises'
import { join } from 'path'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { ProfilesService } from './profiles.service'
import { DashboardService } from './dashboard.service'
import { UpdateProfileDto } from './dto/update-profile.dto'

@Controller('profiles')
@UseGuards(JwtAuthGuard)
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService, private readonly dashboard: DashboardService) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  getProfile(@CurrentUser() user: User) { return this.profilesService.getProfileByUserId(user.id) }

  @Get('dashboard')
  @Header('Cache-Control', 'no-store')
  getDashboard(@CurrentUser() user: User) { return this.dashboard.getSummary(user.id) }

  @Put('me')
  updateProfile(@CurrentUser() user: User, @Body() dto: UpdateProfileDto) {
    return this.profilesService.updateProfile(user.id, dto)
  }

  @Post('complete')
  @HttpCode(200)
  complete(@CurrentUser() user: User) { return this.profilesService.completeOnboarding(user.id) }

  @Post('avatar')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  async uploadAvatar(@CurrentUser() user: User, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Select a profile image')
    const b = file.buffer
    const ext = b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? '.png'
      : b[0] === 255 && b[1] === 216 && b[2] === 255 ? '.jpg'
      : b.toString('ascii',0,4) === 'RIFF' && b.toString('ascii',8,12) === 'WEBP' ? '.webp' : null
    if (!ext) throw new BadRequestException('Upload a valid PNG, JPEG or WebP image')
    const directory = join(process.cwd(), 'uploads', 'avatars')
    await mkdir(directory, { recursive: true })
    const filename = randomUUID() + ext
    const path = join(directory, filename)
    await writeFile(path, b, { flag: 'wx' })
    try {
      return await this.profilesService.updateAvatar(user.id, '/uploads/avatars/' + filename)
    } catch (error) {
      await unlink(path).catch(() => undefined)
      throw error
    }
  }
}
