import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { validateEnv } from './config/env.validation';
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
import { DeliverablesModule } from './deliverables/deliverables.module';
import { ProposalsModule } from './proposals/proposals.module';
import { SettingsModule } from './settings/settings.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionsGuard } from './auth/guards/permissions.guard';
import { PlanGuard } from './auth/guards/plan.guard';
import { TenantContextService } from './common/context/tenant-context.service';
import { TenantContextInterceptor } from './common/context/tenant-context.interceptor';
import { SanitizeResponseInterceptor } from './common/interceptors/sanitize-response.interceptor';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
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
    FinanceModule,
    DeliverablesModule,
    ProposalsModule,
    SettingsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    TenantContextService,
    // Zero-Trust Default Defense-in-Depth Guards (Order: Rate Limit -> Auth -> Permissions -> Plan)
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PlanGuard,
    },
    // Global Interceptors (Tenant AsyncLocalStorage -> Redacted Audit Trail -> PasswordHash Stripper)
    {
      provide: APP_INTERCEPTOR,
      useClass: TenantContextInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: SanitizeResponseInterceptor,
    },
  ],
})
export class AppModule {}
