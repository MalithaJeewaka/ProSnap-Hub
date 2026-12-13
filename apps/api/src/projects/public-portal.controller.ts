import { Controller, Get, Param } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { ProjectsService } from './projects.service';

@Controller('public/portal')
export class PublicPortalController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':token')
  getPublicPortal(@Param('token') token: string) {
    return this.projectsService.getPublicPortal(token);
  }
}
