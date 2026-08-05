import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { TenantsModule } from './tenants/tenants.module';
import { AuditModule } from './audit/audit.module';
import { ClientsModule } from './clients/clients.module';
import { ProjectsModule } from './projects/projects.module';
import { ShootsModule } from './shoots/shoots.module';
import { ChecklistsModule } from './checklists/checklists.module';
import { EquipmentCategoriesModule } from './equipment-categories/equipment-categories.module';
import { EquipmentModule } from './equipment/equipment.module';
import { EquipmentKitsModule } from './equipment-kits/equipment-kits.module';
import { CommentsModule } from './comments/comments.module';
import { NotificationsModule } from './notifications/notifications.module';
import { TasksModule } from './tasks/tasks.module';
import { FinanceModule } from './finance/finance.module';

@Module({
  imports: [
    PrismaModule, 
    UsersModule, 
    AuthModule, 
    TenantsModule, 
    AuditModule, 
    ClientsModule, 
    ProjectsModule, 
    ShootsModule, 
    ChecklistsModule,
    EquipmentCategoriesModule,
    EquipmentModule,
    EquipmentKitsModule,
    CommentsModule,
    NotificationsModule,
    TasksModule,
    FinanceModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
