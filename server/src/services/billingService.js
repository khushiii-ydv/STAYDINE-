import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { emitEvent } from '../config/socket.js';
import { AppError } from '../utils/apiResponse.js';
import { calculateBillTotals } from '../utils/calculateTax.js';
import { generateInvoiceNumber } from '../utils/generateInvoiceNumber.js';
import { roundMoney, sumMoney } from '../utils/money.js';
import { recordAuditLog } from '../utils/audit.js';
import { getAppSettingsMap, getDefaultTaxForScope } from './settingsService.js';

export const INVOICE_FULL_INCLUDE = {
  items: { orderBy: { createdAt: 'asc' } },
  payments: {
    include: {
      receivedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { paidAt: 'asc' },
  },
  issuedBy: { select: { id: true, fullName: true } },
  diningSession: {
    select: {
      id: true,
      status: true,
      guestCount: true,
      startedAt: true,
      endedAt: true,
      table: { select: { id: true, tableNumber: true, section: true } },
    },
  },
  guestStay: {
    select: {
      id: true,
      stayNumber: true,
      status: true,
      room: { select: { id: true, roomNumber: true, floor: true } },
      guest: { select: { id: true, fullName: true, phone: true } },
    },
  },
};

export const enforceDiscountPermission = ({ role, discountAmount, subtotal }) => {
  const safeDiscount = roundMoney(discountAmount || 0);
  if (safeDiscount.lte(0)) return;

  if (role === 'WAITER') {
    throw new AppError('Waiters are not permitted to apply discounts. Ask a manager or admin.', 403);
  }

  if (role === 'RECEPTIONIST') {
    const maxAllowed = roundMoney(roundMoney(subtotal).mul(0.1));
    if (safeDiscount.gt(maxAllowed)) {
      throw new AppError(
        'Receptionists can apply discounts up to 10%. Larger discounts require an Administrator.',
        403
      );
    }
  }
};

export const listBillableRestaurantSessions = async () => {
  const sessions = await prisma.diningSession.findMany({
    where: {
      status: { in: ['OPEN', 'BILLED'] },
    },
    include: {
      table: { select: { id: true, tableNumber: true, section: true, status: true } },
      openedBy: { select: { id: true, fullName: true } },
      orders: {
        where: { status: { not: 'CANCELLED' } },
        include: { items: true },
        orderBy: { createdAt: 'asc' },
      },
      invoice: {
        select: {
          id: true,
          invoiceNumber: true,
          status: true,
          subtotal: true,
          taxAmount: true,
          discountAmount: true,
          totalAmount: true,
          paidAmount: true,
          balanceAmount: true,
        },
      },
    },
    orderBy: { startedAt: 'asc' },
  });

  return sessions.map((session) => {
    const itemCount = session.orders.reduce(
      (sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0),
      0
    );
    const subtotal = sumMoney(session.orders.map((o) => o.subtotal));
    return {
      ...session,
      itemCount,
      orderCount: session.orders.length,
      subtotal: Number(subtotal),
    };
  });
};

export const previewRestaurantBill = async ({
  sessionId,
  taxConfigId,
  discountType,
  discountValue,
}) => {
  const session = await prisma.diningSession.findUnique({
    where: { id: sessionId },
    include: {
      table: true,
      orders: {
        where: { status: { not: 'CANCELLED' } },
        include: { items: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'asc' },
      },
      invoice: {
        include: INVOICE_FULL_INCLUDE,
      },
    },
  });

  if (!session) {
    throw new AppError('Dining session not found.', 404);
  }

  let taxConfig = null;
  if (taxConfigId) {
    taxConfig = await prisma.taxConfiguration.findUnique({ where: { id: taxConfigId } });
  }
  if (!taxConfig) {
    taxConfig = await getDefaultTaxForScope('RESTAURANT');
  }

  const lineItems = session.orders.flatMap((order) =>
    order.items.map((item) => ({
      orderId: order.id,
      orderNumber: order.orderNumber,
      orderItemId: item.id,
      description: item.itemNameSnapshot,
      quantity: item.quantity,
      unitPrice: Number(item.unitPriceSnapshot),
      lineTotal: Number(item.lineTotal),
      isSentToKitchen: item.isSentToKitchen,
    }))
  );

  const subtotal = sumMoney(lineItems.map((i) => i.lineTotal));
  const totals = calculateBillTotals({
    subtotal,
    taxRate: taxConfig?.rate ?? 0,
    discountType: discountType || null,
    discountValue: discountValue || 0,
  });

  const business = await getAppSettingsMap();

  return {
    session: {
      id: session.id,
      status: session.status,
      guestCount: session.guestCount,
      startedAt: session.startedAt,
      table: session.table,
    },
    existingInvoice: session.invoice || null,
    lineItems,
    taxConfig: taxConfig
      ? { id: taxConfig.id, name: taxConfig.name, rate: Number(taxConfig.rate) }
      : { id: null, name: 'No Tax (0%)', rate: 0 },
    totals: {
      subtotal: Number(totals.subtotal),
      discountAmount: Number(totals.discountAmount),
      taxableAmount: Number(totals.taxableAmount),
      taxRateSnapshot: Number(totals.taxRateSnapshot),
      taxAmount: Number(totals.taxAmount),
      totalAmount: Number(totals.totalAmount),
    },
    business,
  };
};

export const generateRestaurantInvoice = async (sessionId, payload, user, ipAddress) => {
  const invoice = await prisma.$transaction(async (tx) => {
    const session = await tx.diningSession.findUnique({
      where: { id: sessionId },
      include: {
        table: true,
        orders: {
          where: { status: { not: 'CANCELLED' } },
          include: { items: true },
          orderBy: { createdAt: 'asc' },
        },
        invoice: true,
      },
    });

    if (!session) {
      throw new AppError('Dining session not found.', 404);
    }

    if (session.invoice) {
      throw new AppError(
        `An invoice (${session.invoice.invoiceNumber}) has already been generated for this dining session.`,
        409
      );
    }

    if (session.status === 'CLOSED' || session.status === 'CANCELLED') {
      throw new AppError('Cannot generate an invoice for a closed or cancelled session.', 409);
    }

    const allItems = session.orders.flatMap((order) =>
      order.items.map((item) => ({
        orderId: order.id,
        orderItemId: item.id,
        description: item.itemNameSnapshot,
        quantity: item.quantity,
        unitPriceSnapshot: item.unitPriceSnapshot,
        lineTotal: item.lineTotal,
      }))
    );

    if (allItems.length === 0) {
      throw new AppError('Cannot generate a bill for a dining session with no items.', 400);
    }

    let taxConfig = null;
    if (payload.taxConfigId) {
      taxConfig = await tx.taxConfiguration.findUnique({ where: { id: payload.taxConfigId } });
      if (!taxConfig || !taxConfig.isActive) {
        throw new AppError('Selected tax configuration is invalid or inactive.', 400);
      }
    } else {
      taxConfig = await getDefaultTaxForScope('RESTAURANT', tx);
    }

    const subtotal = sumMoney(allItems.map((i) => i.lineTotal));
    const totals = calculateBillTotals({
      subtotal,
      taxRate: taxConfig?.rate ?? 0,
      discountType: payload.discountType || null,
      discountValue: payload.discountValue || 0,
    });

    enforceDiscountPermission({
      role: user.role,
      discountAmount: totals.discountAmount,
      subtotal: totals.subtotal,
    });

    const settings = await getAppSettingsMap(tx);
    const invoiceNumber = generateInvoiceNumber(settings.invoice_prefix || 'SD');

    const createdInvoice = await tx.invoice.create({
      data: {
        invoiceNumber,
        invoiceType: 'RESTAURANT',
        diningSessionId: session.id,
        billedToName: payload.billedToName?.trim() || `Table ${session.table.tableNumber} Guest`,
        tableOrRoomSnapshot: `Table ${session.table.tableNumber}`,
        subtotal: totals.subtotal,
        restaurantSubtotal: totals.subtotal,
        roomServiceSubtotal: new Prisma.Decimal(0),
        lodgingSubtotal: new Prisma.Decimal(0),
        otherChargesSubtotal: new Prisma.Decimal(0),
        taxRateSnapshot: totals.taxRateSnapshot,
        taxAmount: totals.taxAmount,
        discountAmount: totals.discountAmount,
        discountReason: payload.discountReason || null,
        totalAmount: totals.totalAmount,
        paidAmount: new Prisma.Decimal(0),
        balanceAmount: totals.totalAmount,
        status: totals.totalAmount.lte(0) ? 'PAID' : 'UNPAID',
        issuedById: user.id,
        finalizedAt: new Date(),
        notes: payload.notes || null,
        items: {
          create: allItems.map((item) => ({
            revenueCategory: 'DINE_IN',
            description: item.description,
            quantity: item.quantity,
            unitPriceSnapshot: item.unitPriceSnapshot,
            lineTotal: item.lineTotal,
            sourceOrderId: item.orderId,
            sourceOrderItemId: item.orderItemId,
          })),
        },
      },
      include: INVOICE_FULL_INCLUDE,
    });

    await tx.restaurantOrder.updateMany({
      where: {
        diningSessionId: session.id,
        status: { not: 'CANCELLED' },
      },
      data: { status: 'BILLED' },
    });

    if (totals.totalAmount.lte(0)) {
      await tx.diningSession.update({
        where: { id: session.id },
        data: { status: 'CLOSED', endedAt: new Date(), closedById: user.id },
      });
      await tx.restaurantTable.update({
        where: { id: session.tableId },
        data: { status: 'NEEDS_CLEANING' },
      });
    } else {
      await tx.diningSession.update({
        where: { id: session.id },
        data: { status: 'BILLED' },
      });
    }

    await recordAuditLog({
      tx,
      userId: user.id,
      action: 'RESTAURANT_INVOICE_CREATED',
      entityType: 'Invoice',
      entityId: createdInvoice.id,
      metadata: {
        invoiceNumber,
        tableNumber: session.table.tableNumber,
        totalAmount: totals.totalAmount.toString(),
        discountAmount: totals.discountAmount.toString(),
        taxRate: totals.taxRateSnapshot.toString(),
      },
      ipAddress,
    });

    return createdInvoice;
  });

  emitEvent('invoice:updated', { invoiceId: invoice.id, status: invoice.status });
  emitEvent('table:updated', { tableId: invoice.diningSession?.table?.id });
  return invoice;
};

export const listInvoices = async ({
  invoiceType,
  status,
  search,
  fromDate,
  toDate,
  page = 1,
  limit = 25,
} = {}) => {
  const where = {};
  if (invoiceType) where.invoiceType = invoiceType;
  if (status) where.status = status;

  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt.gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { invoiceNumber: { contains: q, mode: 'insensitive' } },
      { billedToName: { contains: q, mode: 'insensitive' } },
      { tableOrRoomSnapshot: { contains: q, mode: 'insensitive' } },
    ];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const skip = (safePage - 1) * safeLimit;

  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      include: {
        issuedBy: { select: { id: true, fullName: true } },
        payments: {
          select: { id: true, method: true, amount: true, paidAt: true, status: true },
          orderBy: { paidAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: safeLimit,
    }),
    prisma.invoice.count({ where }),
  ]);

  return {
    invoices,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
};

export const getInvoiceById = async (id) => {
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: INVOICE_FULL_INCLUDE,
  });

  if (!invoice) {
    throw new AppError('Invoice not found.', 404);
  }

  const business = await getAppSettingsMap();
  return { invoice, business };
};
