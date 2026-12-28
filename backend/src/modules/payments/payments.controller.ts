import type {RawBodyRequest} from '@nestjs/common'
import {
  Controller,
  GoneException,
  Get,
  Post,
  Body,
  UseGuards,
  Header,
  Param,
  Req,
  Headers,
  HttpCode,
} from '@nestjs/common';
import type { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { User } from '../users/entities/user.entity';
import { PaymentsService } from './payments.service';
import { VerifyOrderDto } from './razorpay.dto';
@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}
  @Get('my-plan') @Header('Cache-Control', 'no-store') plan(
    @CurrentUser() user: User,
  ) {
    return this.service.getMyPlan(user.id);
  }
  @Post('upgrade-plan') upgrade(
    @CurrentUser() user: User,
    @Body('plan') plan: unknown,
  ) {
    return this.service.upgradePlan(user.id, plan);
  }
  @Post('orders')
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Header('Cache-Control', 'no-store')
  order() {
    // The ₹999 and ₹1,999 plans were replaced by the two routes. Checkout for the
    // new fees comes with payments (phase P7); until then nobody can be charged.
    throw new GoneException('These plans are no longer sold. See My route & fees.');
  }
  @Post('verify') @Header('Cache-Control', 'no-store') verify(
    @CurrentUser() user: User,
    @Body() body: VerifyOrderDto,
  ) {
    return this.service.verify(user.id, body);
  }
  @Post('orders/:id/reconcile') @Header('Cache-Control', 'no-store') reconcile(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    return this.service.reconcile(user.id, id);
  }
  @Public() @Post('webhook') @HttpCode(200) webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string,
  ) {
    return this.service.webhook(req.rawBody, signature || '');
  }
}
