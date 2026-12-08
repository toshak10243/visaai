import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { PaymentsService } from './payments.service'

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('my-plan')
  getMyPlan(@CurrentUser() user: User) {
    const userId = user.id || (user as any).sub
    return this.paymentsService.getMyPlan(userId)
  }

  @Post('upgrade-plan')
  upgradePlan(
    @CurrentUser() user: User,
    @Body('plan') plan: 'starter' | 'pro' | 'free',
  ) {
    const userId = user.id || (user as any).sub
    return this.paymentsService.upgradePlan(userId, plan)
  }
}
