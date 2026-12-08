import {
  Controller,
  Get,
  Put,
  Post,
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
import { ProfilesService } from './profiles.service'
import { UpdateProfileDto } from './dto/update-profile.dto'

@Controller('profiles')
@UseGuards(JwtAuthGuard)
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get('me')
  getProfile(@CurrentUser() user: User) {
    const userId = user.id || (user as any).sub
    return this.profilesService.getProfileByUserId(userId)
  }

  @Put('me')
  updateProfile(@CurrentUser() user: User, @Body() dto: UpdateProfileDto) {
    const userId = user.id || (user as any).sub
    return this.profilesService.updateProfile(userId, dto)
  }

  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/avatars',
        filename: (req: any, file: any, cb: any) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9)
          const ext = extname(file.originalname) || '.jpg'
          cb(null, `avatar-${uniqueSuffix}${ext}`)
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 }, // Max 5MB
      fileFilter: (req: any, file: any, cb: any) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return cb(new BadRequestException('Only JPG, PNG, and WebP image formats are allowed'), false)
        }
        cb(null, true)
      },
    }),
  )
  async uploadAvatar(
    @CurrentUser() user: User,
    @UploadedFile() file: any,
  ) {
    if (!file) throw new BadRequestException('Please select an image file to upload')
    const userId = user.id || (user as any).sub
    const avatarUrl = `/uploads/avatars/${file.filename}`
    return this.profilesService.updateAvatar(userId, avatarUrl)
  }
}
