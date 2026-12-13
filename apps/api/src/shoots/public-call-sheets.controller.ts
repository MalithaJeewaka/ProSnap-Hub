import { Controller, Get, Param } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { ShootsService } from './shoots.service';

@Controller('public/call-sheets')
export class PublicCallSheetsController {
  constructor(private readonly shootsService: ShootsService) {}

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':token')
  getPublicCallSheet(@Param('token') token: string) {
    return this.shootsService.getPublicCallSheet(token);
  }
}
