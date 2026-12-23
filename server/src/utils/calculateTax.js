import { Prisma } from '@prisma/client';
import { roundMoney, toDecimal } from './money.js';

/**
 * Pure Decimal-safe billing calculation helper.
 * Never relies on frontend totals or floating-point arithmetic.
 */
export const calculateBillTotals = ({
  subtotal,
  taxRate = 0,
  discountType = null, // 'PERCENTAGE' | 'FIXED' | null
  discountValue = 0,
}) => {
  const safeSubtotal = roundMoney(subtotal);
  const safeTaxRate = roundMoney(taxRate);
  const rawDiscountVal = toDecimal(discountValue || 0);

  let discountAmount = new Prisma.Decimal(0);

  if (discountType === 'PERCENTAGE' && rawDiscountVal.gt(0)) {
    const clampedPct = rawDiscountVal.gt(100) ? new Prisma.Decimal(100) : rawDiscountVal;
    discountAmount = roundMoney(safeSubtotal.mul(clampedPct).div(100));
  } else if (discountType === 'FIXED' && rawDiscountVal.gt(0)) {
    discountAmount = roundMoney(rawDiscountVal);
  }

  if (discountAmount.gt(safeSubtotal)) {
    discountAmount = safeSubtotal;
  }

  const taxableAmount = roundMoney(safeSubtotal.minus(discountAmount));
  const taxAmount = roundMoney(taxableAmount.mul(safeTaxRate).div(100));
  const totalAmount = roundMoney(taxableAmount.plus(taxAmount));

  return {
    subtotal: safeSubtotal,
    discountAmount,
    taxableAmount,
    taxRateSnapshot: safeTaxRate,
    taxAmount,
    totalAmount,
  };
};
