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
  Header,
  HttpCode,
  Delete,
  StreamableFile,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { mkdir, writeFile, unlink, readFile } from 'fs/promises';
import { join } from 'path';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { ProfilesService } from './profiles.service';
import { DashboardService } from './dashboard.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Controller('profiles')
@UseGuards(JwtAuthGuard)
export class ProfilesController {
  constructor(
    private readonly profilesService: ProfilesService,
    private readonly dashboard: DashboardService,
  ) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  getProfile(@CurrentUser() user: User) {
    return this.profilesService.getProfileByUserId(user.id);
  }

  @Get('dashboard')
  @Header('Cache-Control', 'no-store')
  getDashboard(@CurrentUser() user: User) {
    return this.dashboard.getSummary(user.id);
  }

  @Put('me')
  updateProfile(@CurrentUser() user: User, @Body() dto: UpdateProfileDto) {
    return this.profilesService.updateProfile(user.id, dto);
  }

  @Post('complete')
  @HttpCode(200)
  complete(@CurrentUser() user: User) {
    return this.profilesService.completeOnboarding(user.id);
  }

  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  async uploadAvatar(
    @CurrentUser() user: User,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Select a profile image');
    let buffer: Buffer;
    try {
      const image = sharp(file.buffer, {
        limitInputPixels: 16000000,
        failOn: 'warning',
      });
      const metadata = await image.metadata();
      if (
        !['png', 'jpeg', 'webp'].includes(metadata.format || '') ||
        (metadata.pages || 1) > 1
      )
        throw new Error('Unsupported image');
      buffer = await image
        .rotate()
        .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();
    } catch {
      throw new BadRequestException(
        'Upload a decodable, non-animated PNG, JPEG or WebP image up to 16 megapixels',
      );
    }
    const ext = '.jpg';
    const directory = join(process.cwd(), 'uploads', 'avatars');
    await mkdir(directory, { recursive: true });
    const filename = randomUUID() + ext;
    const path = join(directory, filename);
    await writeFile(path, buffer, { flag: 'wx' });
    try {
      const result = await this.profilesService.updateAvatar(
        user.id,
        '/uploads/avatars/' + filename,
      );
      await this.removeStoredAvatar(result.previousAvatarUrl);
      return { avatarUrl: result.avatarUrl };
    } catch (error) {
      await unlink(path).catch(() => undefined);
      throw error;
    }
  }
  private async removeStoredAvatar(url: string | null) {
    const filename = url?.match(
      /^\/uploads\/avatars\/([0-9a-f-]{36}\.(?:jpg|png|webp))$/i,
    )?.[1];
    if (filename)
      await unlink(join(process.cwd(), 'uploads', 'avatars', filename)).catch(
        () => undefined,
      );
  }
  @Get('avatar')
  @Header('Cache-Control', 'private, no-store')
  async getAvatar(@CurrentUser() user: User) {
    const profile = await this.profilesService.getProfileByUserId(user.id);
    const filename = profile.avatarUrl?.match(
      /^\/uploads\/avatars\/([0-9a-f-]{36}\.(jpg|png|webp))$/i,
    );
    if (!filename) throw new NotFoundException('Profile photo unavailable');
    try {
      return new StreamableFile(
        await readFile(join(process.cwd(), 'uploads', 'avatars', filename[1])),
        { type: 'image/' + (filename[2] === 'jpg' ? 'jpeg' : filename[2]) },
      );
    } catch {
      throw new NotFoundException('Profile photo unavailable');
    }
  }
  @Delete('avatar')
  @HttpCode(200)
  async deleteAvatar(@CurrentUser() user: User) {
    const result = await this.profilesService.updateAvatar(user.id, null);
    await this.removeStoredAvatar(result.previousAvatarUrl);
    return { avatarUrl: null };
  }
}
