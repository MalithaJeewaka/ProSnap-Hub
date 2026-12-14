import { randomBytes } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { InvoiceStatus, ProposalStatus, type PublicProposalDto } from '@lumi/shared';
import { HUNDRED_DECIMAL, sumMoney, toMoney, ZERO_DECIMAL } from '../finance/decimal.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  AcceptProposalDto,
  CreateProposalDto,
  ListProposalsQueryDto,
  UpdateProposalDto,
} from './dto/proposal.dto';

const PROPOSAL_INCLUDE = {
  client: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
    },
  },
  project: {
    select: {
      id: true,
      title: true,
    },
  },
  items: {
    orderBy: { position: 'asc' as const },
  },
} satisfies Prisma.ProposalInclude;

@Injectable()
export class ProposalsService {
  constructor(private readonly prisma: PrismaService) {}

  private computeProposalTotals(
    items: ReadonlyArray<{
      unitPrice: Prisma.Decimal.Value;
      quantity: number;
      isOptional?: boolean;
      isSelected?: boolean;
    }>,
  ): { subtotal: Prisma.Decimal; total: Prisma.Decimal } {
    const selected = items.filter((item) => !item.isOptional || item.isSelected !== false);
    const subtotal = sumMoney(
      selected.map((item) => toMoney(item.unitPrice).mul(item.quantity)),
    );
    return { subtotal, total: subtotal };
  }

  private async assertRelationsBelongToTenant(
    tenantId: string,
    clientId?: string,
    projectId?: string | null,
  ): Promise<void> {
    if (clientId) {
      const client = await this.prisma.client.findFirst({
        where: { id: clientId, tenantId },
        select: { id: true },
      });
      if (!client) {
        throw new NotFoundException('Client not found in this studio');
      }
    }
    if (projectId) {
      const project = await this.prisma.project.findFirst({
        where: { id: projectId, tenantId },
        select: { id: true },
      });
      if (!project) {
        throw new NotFoundException('Project not found in this studio');
      }
    }
  }

  private async nextInvoiceNumber(tx: Prisma.TransactionClient, tenantId: string): Promise<string> {
    const tenant = await tx.tenant.update({
      where: { id: tenantId },
      data: { invoiceSeq: { increment: 1 } },
      select: { invoiceSeq: true },
    });
    let seq = tenant.invoiceSeq;
    if (seq === 1) {
      const existingCount = await tx.invoice.count({ where: { tenantId } });
      if (existingCount >= 1) {
        const bumped = await tx.tenant.update({
          where: { id: tenantId },
          data: { invoiceSeq: existingCount + 1 },
          select: { invoiceSeq: true },
        });
        seq = bumped.invoiceSeq;
      }
    }
    return `INV-${String(seq).padStart(4, '0')}`;
  }

  async findAll(tenantId: string, query: ListProposalsQueryDto) {
    const where: Prisma.ProposalWhereInput = {
      tenantId,
      ...(query.status ? { status: query.status as any } : {}),
      ...(query.clientId ? { clientId: query.clientId } : {}),
    };

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { client: { firstName: { contains: query.search, mode: 'insensitive' } } },
        { client: { lastName: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    return this.prisma.proposal.findMany({
      where,
      include: PROPOSAL_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const proposal = await this.prisma.proposal.findFirst({
      where: { id, tenantId },
      include: PROPOSAL_INCLUDE,
    });
    if (!proposal) {
      throw new NotFoundException('Proposal not found');
    }
    return proposal;
  }

  async create(tenantId: string, dto: CreateProposalDto) {
    await this.assertRelationsBelongToTenant(tenantId, dto.clientId, dto.projectId);

    const normalizedItems = dto.items.map((item, idx) => ({
      name: item.name,
      description: item.description ?? null,
      unitPrice: toMoney(item.unitPrice),
      quantity: item.quantity,
      isOptional: Boolean(item.isOptional),
      isSelected: item.isOptional ? Boolean(item.isSelected) : true,
      position: idx,
    }));

    const { subtotal, total } = this.computeProposalTotals(normalizedItems);

    return this.prisma.proposal.create({
      data: {
        tenantId,
        clientId: dto.clientId,
        projectId: dto.projectId ?? null,
        title: dto.title,
        validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
        contractTerms: dto.contractTerms ?? null,
        depositPercent: dto.depositPercent ?? 30,
        subtotal,
        total,
        items: {
          create: normalizedItems,
        },
      },
      include: PROPOSAL_INCLUDE,
    });
  }

  async update(id: string, tenantId: string, dto: UpdateProposalDto) {
    const existing = await this.findOne(id, tenantId);
    if (existing.status !== ProposalStatus.DRAFT && existing.status !== ProposalStatus.SENT) {
      throw new ConflictException('Only DRAFT or SENT proposals can be edited');
    }

    if (dto.clientId || dto.projectId) {
      await this.assertRelationsBelongToTenant(tenantId, dto.clientId, dto.projectId);
    }

    return this.prisma.$transaction(async (tx) => {
      let subtotal = existing.subtotal;
      let total = existing.total;

      if (dto.items) {
        const normalizedItems = dto.items.map((item, idx) => ({
          name: item.name,
          description: item.description ?? null,
          unitPrice: toMoney(item.unitPrice),
          quantity: item.quantity,
          isOptional: Boolean(item.isOptional),
          isSelected: item.isOptional ? Boolean(item.isSelected) : true,
          position: idx,
        }));
        const computed = this.computeProposalTotals(normalizedItems);
        subtotal = computed.subtotal;
        total = computed.total;

        await tx.proposalItem.deleteMany({ where: { proposalId: id } });
        await tx.proposalItem.createMany({
          data: normalizedItems.map((item) => ({ ...item, proposalId: id })),
        });
      }

      return tx.proposal.update({
        where: { id },
        data: {
          ...(dto.clientId !== undefined ? { clientId: dto.clientId } : {}),
          ...(dto.projectId !== undefined ? { projectId: dto.projectId } : {}),
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.validUntil !== undefined
            ? { validUntil: dto.validUntil ? new Date(dto.validUntil) : null }
            : {}),
          ...(dto.contractTerms !== undefined ? { contractTerms: dto.contractTerms } : {}),
          ...(dto.depositPercent !== undefined ? { depositPercent: dto.depositPercent } : {}),
          subtotal,
          total,
        },
        include: PROPOSAL_INCLUDE,
      });
    });
  }

  async send(id: string, tenantId: string) {
    const existing = await this.findOne(id, tenantId);
    if (existing.status === ProposalStatus.ACCEPTED) {
      throw new ConflictException('Proposal has already been accepted');
    }

    const token = existing.token || randomBytes(32).toString('base64url');
    return this.prisma.proposal.update({
      where: { id },
      data: {
        token,
        status: ProposalStatus.SENT,
      },
      include: PROPOSAL_INCLUDE,
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.proposal.delete({ where: { id } });
  }

  private mapToPublicDto(proposal: any, portalToken?: string | null): PublicProposalDto {
    return {
      studioName: proposal.tenant.name,
      studioLogoUrl: proposal.tenant.logoUrl ?? null,
      brandColor: proposal.tenant.brandColor ?? null,
      currencyCode: proposal.tenant.currencyCode ?? 'USD',
      bankDetails: {
        bankName: proposal.tenant.bankName ?? null,
        bankAccountName: proposal.tenant.bankAccountName ?? null,
        bankAccountNumber: proposal.tenant.bankAccountNumber ?? null,
        bankBranch: proposal.tenant.bankBranch ?? null,
        paymentInstructions: proposal.tenant.paymentInstructions ?? null,
      },
      portalToken: portalToken ?? proposal.project?.portalToken ?? null,
      clientName: [proposal.client.firstName, proposal.client.lastName].filter(Boolean).join(' '),
      title: proposal.title,
      status: proposal.status,
      validUntil: proposal.validUntil ? proposal.validUntil.toISOString() : null,
      contractTerms: proposal.contractTerms,
      depositPercent: proposal.depositPercent,
      subtotal: new Prisma.Decimal(proposal.subtotal).toFixed(2),
      total: new Prisma.Decimal(proposal.total).toFixed(2),
      signedByName: proposal.signedByName,
      signedAt: proposal.signedAt ? proposal.signedAt.toISOString() : null,
      items: proposal.items.map((item: any) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        unitPrice: new Prisma.Decimal(item.unitPrice).toFixed(2),
        quantity: item.quantity,
        isOptional: item.isOptional,
        isSelected: item.isSelected,
      })),
    };
  }

  async getPublicProposal(token: string): Promise<PublicProposalDto> {
    if (!token || token.length < 16) {
      throw new NotFoundException('Proposal not found');
    }

    const proposal = await this.prisma.proposal.findFirst({
      where: {
        token,
        status: { in: [ProposalStatus.SENT, ProposalStatus.ACCEPTED] },
      },
      select: {
        id: true,
        title: true,
        status: true,
        validUntil: true,
        contractTerms: true,
        depositPercent: true,
        subtotal: true,
        total: true,
        signedByName: true,
        signedAt: true,
        tenant: {
          select: {
            name: true,
            logoUrl: true,
            brandColor: true,
            currencyCode: true,
            bankName: true,
            bankAccountName: true,
            bankAccountNumber: true,
            bankBranch: true,
            paymentInstructions: true,
          },
        },
        project: { select: { portalToken: true } },
        client: { select: { firstName: true, lastName: true } },
        items: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            name: true,
            description: true,
            unitPrice: true,
            quantity: true,
            isOptional: true,
            isSelected: true,
          },
        },
      },
    });

    if (!proposal) {
      throw new NotFoundException('Proposal not found');
    }

    return this.mapToPublicDto(proposal);
  }

  async acceptPublicProposal(
    token: string,
    dto: AcceptProposalDto,
    signedIp?: string,
  ): Promise<PublicProposalDto> {
    if (!token || token.length < 16) {
      throw new NotFoundException('Proposal not found');
    }

    const proposal = await this.prisma.proposal.findFirst({
      where: { token },
      include: {
        tenant: {
          select: {
            name: true,
            logoUrl: true,
            brandColor: true,
            currencyCode: true,
            bankName: true,
            bankAccountName: true,
            bankAccountNumber: true,
            bankBranch: true,
            paymentInstructions: true,
          },
        },
        project: { select: { id: true, portalToken: true } },
        client: { select: { id: true, firstName: true, lastName: true } },
        items: { orderBy: { position: 'asc' } },
      },
    });

    if (!proposal || proposal.status === ProposalStatus.DRAFT) {
      throw new NotFoundException('Proposal not found');
    }

    if (proposal.status !== ProposalStatus.SENT) {
      throw new ConflictException(`Proposal cannot be accepted in ${proposal.status} status`);
    }

    if (proposal.validUntil && proposal.validUntil < new Date()) {
      throw new BadRequestException('This proposal has expired');
    }

    const selectedSet = new Set(dto.selectedOptionalItemIds || []);

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedItems = await Promise.all(
        proposal.items.map((item) => {
          const isSelected = item.isOptional ? selectedSet.has(item.id) : true;
          return tx.proposalItem.update({
            where: { id: item.id },
            data: { isSelected },
          });
        }),
      );

      const { subtotal, total } = this.computeProposalTotals(updatedItems);

      let projectId = proposal.projectId;
      let portalToken = proposal.project?.portalToken ?? null;

      if (!projectId) {
        portalToken = randomBytes(32).toString('base64url');
        const createdProject = await tx.project.create({
          data: {
            tenantId: proposal.tenantId,
            clientId: proposal.clientId,
            title: proposal.title,
            status: 'CONFIRMED',
            portalEnabled: true,
            portalToken,
          },
          select: { id: true },
        });
        projectId = createdProject.id;
      } else {
        if (!portalToken) {
          portalToken = randomBytes(32).toString('base64url');
        }
        await tx.project.update({
          where: { id: projectId },
          data: {
            portalEnabled: true,
            portalToken,
          },
        });
      }

      let invoiceId = proposal.invoiceId;
      if (proposal.depositPercent > 0 && total.gt(ZERO_DECIMAL)) {
        const depositAmount = toMoney(
          total.mul(new Prisma.Decimal(proposal.depositPercent)).div(HUNDRED_DECIMAL),
        );
        if (depositAmount.gt(ZERO_DECIMAL)) {
          const invoiceNumber = await this.nextInvoiceNumber(tx, proposal.tenantId);
          const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
          const createdInvoice = await tx.invoice.create({
            data: {
              tenantId: proposal.tenantId,
              number: invoiceNumber,
              clientId: proposal.clientId,
              projectId,
              status: InvoiceStatus.DRAFT,
              dueDate,
              subtotal: depositAmount,
              taxRate: ZERO_DECIMAL,
              taxAmount: ZERO_DECIMAL,
              discount: ZERO_DECIMAL,
              total: depositAmount,
              balanceDue: depositAmount,
              items: {
                create: [
                  {
                    description: `Deposit (${proposal.depositPercent}%) – ${proposal.title}`,
                    quantity: 1,
                    unitPrice: depositAmount,
                    total: depositAmount,
                  },
                ],
              },
            },
            select: { id: true },
          });
          invoiceId = createdInvoice.id;
        }
      }

      const updatedProposal = await tx.proposal.update({
        where: { id: proposal.id },
        data: {
          status: ProposalStatus.ACCEPTED,
          subtotal,
          total,
          signedByName: dto.signedByName.trim(),
          signedAt: new Date(),
          signedIp: signedIp ?? null,
          projectId,
          invoiceId,
        },
        include: {
          tenant: {
            select: {
              name: true,
              logoUrl: true,
              brandColor: true,
              currencyCode: true,
              bankName: true,
              bankAccountName: true,
              bankAccountNumber: true,
              bankBranch: true,
              paymentInstructions: true,
            },
          },
          client: { select: { firstName: true, lastName: true } },
          items: { orderBy: { position: 'asc' } },
        },
      });
      return { updatedProposal, portalToken };
    });

    return this.mapToPublicDto(updated.updatedProposal, updated.portalToken);
  }
}
