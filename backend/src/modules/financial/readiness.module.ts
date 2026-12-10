import {
  Body,
  Controller,
  Get,
  Header,
  Injectable,
  Module,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { ReadinessDto } from './readiness.dto';
import { calculateReadiness } from './readiness.engine';
import {
  FinancialReadinessSnapshot,
  CountryFinancialSnapshot,
} from './readiness.entity';
import { CountryFinancialDto } from './country.dto';
import { assessCountryFunds } from './country.engine';
import { countryRuleCatalogue } from './country-rules';
@Injectable()
class ReadinessService {
  constructor(
    @InjectRepository(FinancialReadinessSnapshot)
    private readonly repo: Repository<FinancialReadinessSnapshot>,
  ) {}
  save(userId: string, inputs: ReadinessDto) {
    return this.repo.save(
      this.repo.create({ userId, inputs, result: calculateReadiness(inputs) }),
    );
  }
  history(userId: string) {
    return this.repo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 20,
      select: { id: true, inputs: true, result: true, createdAt: true },
    });
  }
}
@Controller('financial-readiness')
@UseGuards(JwtAuthGuard)
class ReadinessController {
  constructor(private readonly service: ReadinessService) {}
  @Get() @Header('Cache-Control', 'no-store') history(
    @CurrentUser() user: User,
  ) {
    return this.service.history(user.id);
  }
  @Post() @Header('Cache-Control', 'no-store') save(
    @CurrentUser() user: User,
    @Body() body: ReadinessDto,
  ) {
    return this.service.save(user.id, body);
  }
}
@Controller('country-requirements')
@UseGuards(JwtAuthGuard)
class CountryRequirementsController {
  constructor(
    @InjectRepository(CountryFinancialSnapshot)
    private readonly repo: Repository<CountryFinancialSnapshot>,
  ) {}
  @Get() @Header('Cache-Control', 'no-store') catalogue() {
    return countryRuleCatalogue();
  }
  @Get('assessments') @Header('Cache-Control', 'no-store') history(
    @CurrentUser() user: User,
  ) {
    return this.repo.find({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
      take: 20,
      select: { id: true, inputs: true, result: true, createdAt: true },
    });
  }
  @Post('assessments') @Header('Cache-Control', 'no-store') save(
    @CurrentUser() user: User,
    @Body() body: CountryFinancialDto,
  ) {
    return this.repo.save(
      this.repo.create({
        userId: user.id,
        inputs: body,
        result: assessCountryFunds(body),
      }),
    );
  }
}
@Module({
  imports: [
    TypeOrmModule.forFeature([
      FinancialReadinessSnapshot,
      CountryFinancialSnapshot,
    ]),
  ],
  controllers: [ReadinessController, CountryRequirementsController],
  providers: [ReadinessService],
})
export class ReadinessModule {}
