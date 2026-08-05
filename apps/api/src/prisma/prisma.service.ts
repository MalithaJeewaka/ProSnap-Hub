import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor() {
    super({
      datasources: {
        db: {
          url: process.env.DATABASE_URL?.replace(':6543', ':5432'),
        },
      },
    });
  }
  async onModuleInit() {
    await this.$connect();

    this.$use(async (params, next) => {
      // 1. Check if model supports soft delete (has deletedAt field)
      // For now, we assume these specific models do:
      const softDeleteModels = ['Tenant', 'User', 'Client', 'Project', 'Shoot', 'Assignment', 'Checklist', 'Equipment', 'EquipmentCategory', 'EquipmentAssignment'];
      
      if (params.model && softDeleteModels.includes(params.model)) {
        if (params.action === 'delete') {
          // Change delete to update
          params.action = 'update';
          if (!params.args) params.args = {};
          params.args['data'] = { deletedAt: new Date() };
        }
        if (params.action === 'deleteMany') {
          // Change deleteMany to updateMany
          params.action = 'updateMany';
          if (!params.args) params.args = {};
          if (params.args.data !== undefined) {
            params.args.data['deletedAt'] = new Date();
          } else {
            params.args['data'] = { deletedAt: new Date() };
          }
        }
        
        // Filter out soft-deleted records
        if (['findUnique', 'findFirst', 'findMany', 'count'].includes(params.action)) {
           if (!params.args) params.args = {};
           if (params.args.where) {
              if (params.args.where.deletedAt === undefined) {
                 params.args.where['deletedAt'] = null;
              }
           } else {
              params.args['where'] = { deletedAt: null };
           }
        }
      }
      return next(params);
    });
  }
}
