import { Prisma } from '@prisma/client';

export const toDecimal = (value) => new Prisma.Decimal(value ?? 0);

export const roundMoney = (value) => toDecimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

export const multiplyMoney = (unitPrice, quantity) =>
  roundMoney(toDecimal(unitPrice).mul(quantity));

export const sumMoney = (values = []) =>
  roundMoney(values.reduce((acc, val) => acc.plus(toDecimal(val)), new Prisma.Decimal(0)));
