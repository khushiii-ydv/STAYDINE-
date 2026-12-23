import { prisma } from '../config/database.js';
import { emitEvent } from '../config/socket.js';
import { AppError } from '../utils/apiResponse.js';
import { generatePaymentNumber } from '../utils/generateInvoiceNumber.js';
import { roundMoney, toDecimal } from '../utils/money.js';
import { recordAuditLog } from '../utils/audit.js';
import { INVOICE_FULL_INCLUDE } from './billingService.js';

export const recordPayment = async (
  { invoiceId, amount, method, referenceNumber, notes, idempotencyKey },
  userId,
  ipAddress
) => {
  // Prevent duplicate payment processing on retries or double-clicks
  if (idempotencyKey) {
    const existingPayment = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: {
        invoice: { include: INVOICE_FULL_INCLUDE },
        receivedBy: { select: { id: true, fullName: true } },
      },
    });
    if (existingPayment) {
      return {
        payment: existingPayment,
        invoice: existingPayment.invoice,
        duplicatePrevented: true,
      };
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        diningSession: {
          include: { table: true },
        },
        guestStay: {
          include: { room: true },
        },
      },
    });

    if (!invoice) {
      throw new AppError('Invoice not found.', 404);
    }

    if (invoice.status === 'CANCELLED' || invoice.status === 'REFUNDED') {
      throw new AppError(`Cannot accept payment for a ${invoice.status.toLowerCase()} invoice.`, 409);
    }

    if (invoice.status === 'PAID' || toDecimal(invoice.balanceAmount).lte(0)) {
      throw new AppError('This invoice has already been paid in full.', 409);
    }

    const paymentAmount = roundMoney(amount);
    const currentBalance = roundMoney(invoice.balanceAmount);

    if (paymentAmount.lte(0)) {
      throw new AppError('Payment amount must be greater than zero.', 400);
    }

    if (paymentAmount.gt(currentBalance)) {
      throw new AppError(
        `Payment amount (₹${paymentAmount.toFixed(2)}) exceeds the remaining balance (₹${currentBalance.toFixed(2)}).`,
        400
      );
    }

    const payment = await tx.payment.create({
      data: {
        paymentNumber: generatePaymentNumber(),
        invoiceId,
        amount: paymentAmount,
        method,
        referenceNumber: referenceNumber || null,
        status: 'COMPLETED',
        idempotencyKey: idempotencyKey || null,
        receivedById: userId,
        notes: notes || null,
      },
      include: {
        receivedBy: { select: { id: true, fullName: true } },
      },
    });

    const newPaidAmount = roundMoney(toDecimal(invoice.paidAmount).plus(paymentAmount));
    const newBalanceAmount = roundMoney(toDecimal(invoice.totalAmount).minus(newPaidAmount));
    const newStatus = newBalanceAmount.lte(0) ? 'PAID' : 'PARTIALLY_PAID';

    const updatedInvoice = await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        paidAmount: newPaidAmount,
        balanceAmount: newBalanceAmount.lte(0) ? 0 : newBalanceAmount,
        status: newStatus,
      },
      include: INVOICE_FULL_INCLUDE,
    });

    let tableIdToNotify = null;

    // Critical Business Rule (Section 4.5):
    // After successful full settlement of a restaurant invoice:
    // 1. Close the dining session.
    // 2. Mark the table as NEEDS_CLEANING (NOT Available).
    if (newStatus === 'PAID' && invoice.invoiceType === 'RESTAURANT' && invoice.diningSession) {
      await tx.diningSession.update({
        where: { id: invoice.diningSession.id },
        data: {
          status: 'CLOSED',
          endedAt: new Date(),
          closedById: userId,
        },
      });

      await tx.restaurantTable.update({
        where: { id: invoice.diningSession.tableId },
        data: { status: 'NEEDS_CLEANING' },
      });

      tableIdToNotify = invoice.diningSession.tableId;
    }

    await recordAuditLog({
      tx,
      userId,
      action: 'PAYMENT_RECORDED',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: {
        paymentNumber: payment.paymentNumber,
        invoiceNumber: invoice.invoiceNumber,
        amount: paymentAmount.toString(),
        method,
        invoiceStatus: newStatus,
      },
      ipAddress,
    });

    return { payment, invoice: updatedInvoice, tableIdToNotify };
  });

  emitEvent('invoice:updated', {
    invoiceId: result.invoice.id,
    status: result.invoice.status,
  });

  if (result.tableIdToNotify) {
    emitEvent('table:updated', {
      tableId: result.tableIdToNotify,
      status: 'NEEDS_CLEANING',
    });
  }

  return {
    payment: result.payment,
    invoice: result.invoice,
    duplicatePrevented: false,
  };
};

export const listPayments = async ({
  method,
  status,
  search,
  fromDate,
  toDate,
  page = 1,
  limit = 25,
} = {}) => {
  const where = {};
  if (method) where.method = method;
  if (status) where.status = status;

  if (fromDate || toDate) {
    where.paidAt = {};
    if (fromDate) where.paidAt.gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      where.paidAt.lte = end;
    }
  }

  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { paymentNumber: { contains: q, mode: 'insensitive' } },
      { referenceNumber: { contains: q, mode: 'insensitive' } },
      { invoice: { invoiceNumber: { contains: q, mode: 'insensitive' } } },
      { invoice: { billedToName: { contains: q, mode: 'insensitive' } } },
    ];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const skip = (safePage - 1) * safeLimit;

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      include: {
        receivedBy: { select: { id: true, fullName: true } },
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            invoiceType: true,
            billedToName: true,
            tableOrRoomSnapshot: true,
            status: true,
          },
        },
      },
      orderBy: { paidAt: 'desc' },
      skip,
      take: safeLimit,
    }),
    prisma.payment.count({ where }),
  ]);

  return {
    payments,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
};

export const getPaymentById = async (id) => {
  const payment = await prisma.payment.findUnique({
    where: { id },
    include: {
      receivedBy: { select: { id: true, fullName: true } },
      invoice: { include: INVOICE_FULL_INCLUDE },
    },
  });

  if (!payment) {
    throw new AppError('Payment record not found.', 404);
  }

  return payment;
};
