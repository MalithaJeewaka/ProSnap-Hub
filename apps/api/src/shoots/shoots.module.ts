import { Module } from '@nestjs/common';
import { ShootsService } from './shoots.service';
import { ShootsController } from './shoots.controller';

@Module({
  controllers: [ShootsController],
  providers: [ShootsService],
})
export class ShootsModule {}
