import { Module } from '@nestjs/common';
import { ShootsService } from './shoots.service';
import { ShootsController } from './shoots.controller';
import { PublicCallSheetsController } from './public-call-sheets.controller';

@Module({
  controllers: [ShootsController, PublicCallSheetsController],
  providers: [ShootsService],
})
export class ShootsModule {}
