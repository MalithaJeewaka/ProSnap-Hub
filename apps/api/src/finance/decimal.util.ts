import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export const ZERO_DECIMAL = new Prisma.Decimal(0);
export const HUNDRED_DECIMAL = new Prisma.Decimal(100);

export function toMoney(value: Prisma.Decimal.Value): Prisma.Decimal {
  return new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function sumMoney(values: readonly Prisma.Decimal.Value[]): Prisma.Decimal {
  let acc = ZERO_DECIMAL;
  for (const val of values) {
    acc = acc.plus(new Prisma.Decimal(val));
  }
  return toMoney(acc);
}

export interface CalculatedInvoiceLine {
  description: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  total: Prisma.Decimal;
}

export interface CalculatedInvoiceTotals {
  lines: CalculatedInvoiceLine[];
  subtotal: Prisma.Decimal;
  taxRate: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  discount: Prisma.Decimal;
  total: Prisma.Decimal;
  balanceDue: Prisma.Decimal;
}

export function calculateExactInvoiceTotals(params: {
  items: ReadonlyArray<{ description: string; quantity: number; unitPrice: Prisma.Decimal.Value }>;
  taxRate?: Prisma.Decimal.Value;
  discount?: Prisma.Decimal.Value;
  paidAmount?: Prisma.Decimal.Value;
}): CalculatedInvoiceTotals {
  const lines: CalculatedInvoiceLine[] = params.items.map((item) => {
    const unitPrice = toMoney(item.unitPrice);
    const total = toMoney(unitPrice.mul(item.quantity));
    return {
      description: item.description,
      quantity: item.quantity,
      unitPrice,
      total,
    };
  });

  const subtotal = sumMoney(lines.map((l) => l.total));
  const taxRate = toMoney(params.taxRate ?? 0);
  const taxAmount = toMoney(subtotal.mul(taxRate).div(HUNDRED_DECIMAL));
  const gross = toMoney(subtotal.plus(taxAmount));
  const discount = toMoney(params.discount ?? 0);

  if (discount.gt(gross)) {
    throw new BadRequestException(
      `Discount (${discount.toFixed(2)}) cannot exceed invoice subtotal plus tax (${gross.toFixed(2)})`,
    );
  }

  const total = toMoney(gross.minus(discount));
  const paid = toMoney(params.paidAmount ?? 0);

  if (total.lt(paid)) {
    throw new BadRequestException(
      `Updated invoice total (${total.toFixed(2)}) cannot be less than amount already paid (${paid.toFixed(2)})`,
    );
  }

  const balanceDue = toMoney(total.minus(paid));

  return {
    lines,
    subtotal,
    taxRate,
    taxAmount,
    discount,
    total,
    balanceDue,
  };
}
