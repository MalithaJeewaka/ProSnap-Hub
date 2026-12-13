import { Module } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { ProjectsController } from './projects.controller';
import { PublicPortalController } from './public-portal.controller';

@Module({
  controllers: [ProjectsController, PublicPortalController],
  providers: [ProjectsService],
})
export class ProjectsModule {}
