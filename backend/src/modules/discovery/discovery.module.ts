import { Module } from '@nestjs/common';
import { DiscoveryController } from './discovery.controller';
import { DiscoveryService } from './discovery.service';
import { DiscoveryMaintenance } from './discovery.maintenance';
@Module({
  controllers: [DiscoveryController],
  providers: [DiscoveryService, DiscoveryMaintenance],
  exports: [DiscoveryService],
})
export class DiscoveryModule {}
