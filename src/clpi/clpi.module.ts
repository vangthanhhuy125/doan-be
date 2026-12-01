import { Module } from '@nestjs/common';
import { ClpiController } from './clpi.controller';
import { ClpiService } from './clpi.service';
import { ClpiPermissionGuard } from './clpi-permission.guard';

@Module({
  controllers: [ClpiController],
  providers: [ClpiService, ClpiPermissionGuard],
  exports: [ClpiService],
})
export class ClpiModule {}