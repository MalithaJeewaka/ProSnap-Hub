import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Permission, hasPermissions, type AuthUser, type StudioSettingsDto } from '@lumi/shared';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateStudioSettingsDto } from './dto/update-studio-settings.dto';

const STUDIO_SETTINGS_SELECT = {
  id: true,
  name: true,
  slug: true,
  logoUrl: true,
  brandColor: true,
  currencyCode: true,
  phone: true,
  email: true,
  address: true,
  bankName: true,
  bankAccountName: true,
  bankAccountNumber: true,
  bankBranch: true,
  paymentInstructions: true,
  defaultContractTerms: true,
} as const;

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStudioSettings(tenantId: string, includeBankDetails = true): Promise<StudioSettingsDto> {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId },
      select: STUDIO_SETTINGS_SELECT,
    });
    if (!tenant) {
      throw new NotFoundException('Studio not found');
    }
    if (!includeBankDetails) {
      const {
        bankName: _bn,
        bankAccountName: _ban,
        bankAccountNumber: _banum,
        bankBranch: _bb,
        paymentInstructions: _pi,
        ...publicSafe
      } = tenant;
      return publicSafe as StudioSettingsDto;
    }
    return tenant as StudioSettingsDto;
  }

  async updateStudioSettings(
    tenantId: string,
    dto: UpdateStudioSettingsDto,
    actor?: AuthUser,
  ): Promise<StudioSettingsDto> {
    const existing = await this.getStudioSettings(tenantId);

    const bankFields = [
      'bankName',
      'bankAccountName',
      'bankAccountNumber',
      'bankBranch',
      'paymentInstructions',
    ] as const;

    const hasChangedBankField = bankFields.some(
      (field) => dto[field] !== undefined && dto[field] !== existing[field],
    );

    if (
      hasChangedBankField &&
      actor &&
      !hasPermissions(actor.roles, [Permission.BANK_SETTINGS_MANAGE])
    ) {
      throw new ForbiddenException('Only the Studio Owner can update bank and payment details.');
    }

    const updated = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl } : {}),
        ...(dto.brandColor !== undefined ? { brandColor: dto.brandColor } : {}),
        ...(dto.currencyCode !== undefined ? { currencyCode: dto.currencyCode } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.address !== undefined ? { address: dto.address } : {}),
        ...(dto.bankName !== undefined ? { bankName: dto.bankName } : {}),
        ...(dto.bankAccountName !== undefined ? { bankAccountName: dto.bankAccountName } : {}),
        ...(dto.bankAccountNumber !== undefined
          ? { bankAccountNumber: dto.bankAccountNumber }
          : {}),
        ...(dto.bankBranch !== undefined ? { bankBranch: dto.bankBranch } : {}),
        ...(dto.paymentInstructions !== undefined
          ? { paymentInstructions: dto.paymentInstructions }
          : {}),
        ...(dto.defaultContractTerms !== undefined
          ? { defaultContractTerms: dto.defaultContractTerms }
          : {}),
      },
      select: STUDIO_SETTINGS_SELECT,
    });

    return updated as StudioSettingsDto;
  }
}
