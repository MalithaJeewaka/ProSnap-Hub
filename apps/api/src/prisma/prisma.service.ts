import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * All models carrying a `deletedAt DateTime?` column in `schema.prisma`.
 */
export const SOFT_DELETE_MODELS = new Set<string>([
  'Tenant',
  'User',
  'Client',
  'Project',
  'Shoot',
  'Assignment',
  'Checklist',
  'Equipment',
  'EquipmentCategory',
  'EquipmentKit',
  'EquipmentAssignment',
  'Invoice',
  'Payment',
  'Expense',
  'Deliverable',
  'Proposal',
]);

function modelToDelegateKey(model: string): string {
  return model.charAt(0).toLowerCase() + model.slice(1);
}

function createSoftDeleteExtension(baseClient: PrismaClient) {
  return Prisma.defineExtension({
    name: 'lumi-soft-delete',
    query: {
      $allModels: {
        async findMany({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            const where = (args.where ?? {}) as Record<string, unknown>;
            if (where.deletedAt === undefined) {
              args.where = { ...where, deletedAt: null } as typeof args.where;
            }
          }
          return query(args);
        },

        async findFirst({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            const where = (args.where ?? {}) as Record<string, unknown>;
            if (where.deletedAt === undefined) {
              args.where = { ...where, deletedAt: null } as typeof args.where;
            }
          }
          return query(args);
        },

        async findFirstOrThrow({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            const where = (args.where ?? {}) as Record<string, unknown>;
            if (where.deletedAt === undefined) {
              args.where = { ...where, deletedAt: null } as typeof args.where;
            }
          }
          return query(args);
        },

        async findUnique({ model, args, query }) {
          const result = await query(args);
          if (
            result &&
            SOFT_DELETE_MODELS.has(model) &&
            typeof result === 'object' &&
            'deletedAt' in result &&
            (result as { deletedAt?: Date | null }).deletedAt !== null &&
            (result as { deletedAt?: Date | null }).deletedAt !== undefined
          ) {
            return null;
          }
          return result;
        },

        async findUniqueOrThrow({ model, args, query }) {
          const result = await query(args);
          if (
            result &&
            SOFT_DELETE_MODELS.has(model) &&
            typeof result === 'object' &&
            'deletedAt' in result &&
            (result as { deletedAt?: Date | null }).deletedAt !== null &&
            (result as { deletedAt?: Date | null }).deletedAt !== undefined
          ) {
            throw new Prisma.PrismaClientKnownRequestError(
              `No ${model} found`,
              { code: 'P2025', clientVersion: Prisma.prismaVersion.client },
            );
          }
          return result;
        },

        async count({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            const where = (args.where ?? {}) as Record<string, unknown>;
            if (where.deletedAt === undefined) {
              args.where = { ...where, deletedAt: null } as typeof args.where;
            }
          }
          return query(args);
        },

        async aggregate({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            const where = (args.where ?? {}) as Record<string, unknown>;
            if (where.deletedAt === undefined) {
              args.where = { ...where, deletedAt: null } as typeof args.where;
            }
          }
          return query(args);
        },

        async groupBy({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            const where = (args.where ?? {}) as Record<string, unknown>;
            if (where.deletedAt === undefined) {
              args.where = { ...where, deletedAt: null } as typeof args.where;
            }
          }
          return query(args);
        },

        async delete({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            const delegate = (baseClient as unknown as Record<string, { update: (a: unknown) => Promise<unknown> }>)[
              modelToDelegateKey(model)
            ];
            const updateArgs: Record<string, unknown> = {
              where: args.where,
              data: { deletedAt: new Date() },
            };
            if ('select' in args && args.select) updateArgs.select = args.select;
            if ('include' in args && args.include) updateArgs.include = args.include;
            return delegate.update(updateArgs);
          }
          return query(args);
        },

        async deleteMany({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            const delegate = (
              baseClient as unknown as Record<string, { updateMany: (a: unknown) => Promise<unknown> }>
            )[modelToDelegateKey(model)];
            return delegate.updateMany({
              where: args.where,
              data: { deletedAt: new Date() },
            });
          }
          return query(args);
        },
      },
    },
  });
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    // Respect DATABASE_URL as configured (never rewrite Supabase Transaction Pooler port :6543 -> :5432)
    super();

    const extended = this.$extends(createSoftDeleteExtension(this));

    // Return a transparent Proxy so all model delegates AND $transaction use the $extends client
    // while preserving full PrismaService class/DI compatibility across NestJS modules.
    return new Proxy(this, {
      get(target, prop, receiver) {
        if (prop === 'onModuleInit' || prop === 'onModuleDestroy') {
          return Reflect.get(target, prop, receiver);
        }
        if (prop in extended) {
          const val = Reflect.get(extended as object, prop);
          return typeof val === 'function' ? val.bind(extended) : val;
        }
        const fallback = Reflect.get(target, prop, receiver);
        return typeof fallback === 'function' ? fallback.bind(target) : fallback;
      },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
