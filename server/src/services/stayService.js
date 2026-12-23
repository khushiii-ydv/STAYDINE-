import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { emitEvent } from '../config/socket.js';
import { AppError } from '../utils/apiResponse.js';
import { calculateNights, parseDateOnly } from '../utils/dateRange.js';
import { calculateBillTotals } from '../utils/calculateTax.js';
import { generateInvoiceNumber, generatePaymentNumber } from '../utils/generateInvoiceNumber.js';
import { multiplyMoney, roundMoney, sumMoney, toDecimal } from '../utils/money.js';
import { generateReferenceNumber } from '../utils/numberGenerator.js';
import { recordAuditLog } from '../utils/audit.js';
import { checkRoomConflicts } from './bookingService.js';
import { enforceDiscountPermission, INVOICE_FULL_INCLUDE } from './billingService.js';
import { getAppSettingsMap, getDefaultTaxForScope } from './settingsService.js';

const STAY_FULL_INCLUDE = {
  guest: {
    select: { id: true, fullName: true, phone: true, email: true, idProofType: true },
  },
  room: {
    select: {
      id: true,
      roomNumber: true,
      floor: true,
      category: true,
      capacity: true,
      nightlyTariff: true,
      status: true,
    },
  },
  booking: {
    select: {
      id: true,
      bookingNumber: true,
      checkInDate: true,
      checkOutDate: true,
      status: true,
    },
  },
  checkedInBy: { select: { id: true, fullName: true } },
  checkedOutBy: { select: { id: true, fullName: true } },
  roomServiceOrders: {
    include: {
      items: { orderBy: { createdAt: 'asc' } },
      kots: { include: { items: true }, orderBy: { createdAt: 'desc' } },
      createdBy: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: 'desc' },
  },
  roomCharges: {
    include: { addedBy: { select: { id: true, fullName: true } } },
    orderBy: { createdAt: 'desc' },
  },
  invoice: {
    include: INVOICE_FULL_INCLUDE,
  },
};

export const computeBillableNights = (stay, overrideNights = null) => {
  if (overrideNights && overrideNights >= 1) return Number(overrideNights);
  const checkInDay = parseDateOnly(stay.checkInAt);
  const today = parseDateOnly(new Date());
  const expectedOut = parseDateOnly(stay.expectedCheckOutDate);
  const actualNights = calculateNights(checkInDay, today);
  const expectedNights = calculateNights(checkInDay, expectedOut);
  // Minimum 1 billable night for any stay; use max(1, actualNights) or expected if same-day checkout isn't earlier
  return Math.max(1, actualNights || expectedNights || 1);
};

export const listStays = async ({ status } = {}) => {
  const where = {};
  if (status) where.status = status;

  const stays = await prisma.guestStay.findMany({
    where,
    include: STAY_FULL_INCLUDE,
    orderBy: { checkInAt: 'desc' },
    take: 100,
  });

  return stays.map((stay) => {
    const activeOrders = stay.roomServiceOrders.filter((o) => o.status !== 'CANCELLED');
    const roomServiceSubtotal = sumMoney(activeOrders.map((o) => o.subtotal));
    const otherChargesSubtotal = sumMoney(stay.roomCharges.map((c) => c.amount));
    return {
      ...stay,
      roomServiceSubtotal: Number(roomServiceSubtotal),
      otherChargesSubtotal: Number(otherChargesSubtotal),
      roomServiceOrderCount: activeOrders.length,
    };
  });
};

export const getStayById = async (id) => {
  const stay = await prisma.guestStay.findUnique({
    where: { id },
    include: STAY_FULL_INCLUDE,
  });

  if (!stay) {
    throw new AppError('Guest stay not found.', 404);
  }

  return stay;
};

export const checkInGuest = async (payload, userId, ipAddress) => {
  const stay = await prisma.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id: payload.roomId } });
    if (!room || !room.isActive) {
      throw new AppError('Selected room not found or inactive.', 404);
    }

    if (room.status === 'MAINTENANCE') {
      throw new AppError(`Room ${room.roomNumber} is under maintenance and cannot be checked in.`, 409);
    }

    if (room.status === 'HOUSEKEEPING') {
      throw new AppError(
        `Room ${room.roomNumber} is awaiting housekeeping. Mark it Vacant before check-in.`,
        409
      );
    }

    const activeStayOnRoom = await tx.guestStay.findFirst({
      where: { roomId: room.id, status: 'ACTIVE' },
      select: { id: true, stayNumber: true },
    });

    if (activeStayOnRoom) {
      throw new AppError(
        `Room ${room.roomNumber} already has an active guest stay (${activeStayOnRoom.stayNumber}).`,
        409
      );
    }

    if (payload.numberOfGuests > room.capacity) {
      throw new AppError(
        `Room ${room.roomNumber} accommodates up to ${room.capacity} guests.`,
        400
      );
    }

    let guestId = payload.guestId || null;
    let booking = null;

    if (payload.bookingId) {
      booking = await tx.booking.findUnique({
        where: { id: payload.bookingId },
        include: { stay: true },
      });
      if (!booking) {
        throw new AppError('Booking not found.', 404);
      }
      if (booking.stay || booking.status === 'CHECKED_IN') {
        throw new AppError('This booking has already been checked in.', 409);
      }
      if (['CANCELLED', 'NO_SHOW', 'CHECKED_OUT'].includes(booking.status)) {
        throw new AppError(
          `Cannot check in a ${booking.status.toLowerCase()} booking.`,
          409
        );
      }
      guestId = booking.guestId;
    }

    if (!guestId) {
      throw new AppError('A registered guest or valid booking is required for check-in.', 400);
    }

    const guest = await tx.guest.findUnique({ where: { id: guestId } });
    if (!guest) {
      throw new AppError('Guest not found.', 404);
    }

    const today = parseDateOnly(new Date());
    const expectedCheckOutDate = parseDateOnly(payload.expectedCheckOutDate);
    if (!expectedCheckOutDate || expectedCheckOutDate.getTime() <= today.getTime()) {
      throw new AppError('Expected check-out date must be after today.', 400);
    }

    const conflict = await checkRoomConflicts(tx, {
      roomId: room.id,
      checkInDate: today,
      checkOutDate: expectedCheckOutDate,
      excludeBookingId: booking?.id || null,
    });

    if (conflict) {
      throw new AppError(
        `Room ${room.roomNumber} conflicts with existing booking ${conflict.bookingNumber} during this stay period.`,
        409
      );
    }

    const createdStay = await tx.guestStay.create({
      data: {
        stayNumber: generateReferenceNumber('STY'),
        bookingId: booking?.id || null,
        guestId: guest.id,
        roomId: room.id,
        checkedInById: userId,
        checkInAt: new Date(),
        expectedCheckOutDate,
        nightlyTariffSnapshot: room.nightlyTariff,
        numberOfGuests: payload.numberOfGuests,
        status: 'ACTIVE',
        notes: payload.notes || null,
      },
      include: STAY_FULL_INCLUDE,
    });

    if (booking) {
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: 'CHECKED_IN', roomId: room.id },
      });
    }

    await tx.room.update({
      where: { id: room.id },
      data: { status: 'OCCUPIED' },
    });

    await recordAuditLog({
      tx,
      userId,
      action: 'GUEST_CHECKED_IN',
      entityType: 'GuestStay',
      entityId: createdStay.id,
      metadata: {
        stayNumber: createdStay.stayNumber,
        roomNumber: room.roomNumber,
        guestName: guest.fullName,
        nightlyTariffSnapshot: room.nightlyTariff.toString(),
        bookingId: booking?.id || null,
      },
      ipAddress,
    });

    return createdStay;
  });

  emitEvent('room:updated', { roomId: stay.roomId, status: 'OCCUPIED' });
  emitEvent('stay:updated', { stayId: stay.id, status: 'ACTIVE' });
  if (stay.bookingId) emitEvent('booking:updated', { bookingId: stay.bookingId });
  return stay;
};

export const addRoomCharge = async (stayId, data, userId, ipAddress) => {
  const charge = await prisma.$transaction(async (tx) => {
    const stay = await tx.guestStay.findUnique({ where: { id: stayId } });
    if (!stay) {
      throw new AppError('Guest stay not found.', 404);
    }
    if (stay.status !== 'ACTIVE') {
      throw new AppError('Charges can only be added to an active guest stay.', 409);
    }

    const unitPrice = roundMoney(data.unitPrice);
    const amount = multiplyMoney(unitPrice, data.quantity);

    const created = await tx.roomCharge.create({
      data: {
        guestStayId: stayId,
        category: data.category,
        description: data.description,
        quantity: data.quantity,
        unitPrice,
        amount,
        addedById: userId,
      },
      include: { addedBy: { select: { id: true, fullName: true } } },
    });

    await recordAuditLog({
      tx,
      userId,
      action: 'ROOM_CHARGE_ADDED',
      entityType: 'RoomCharge',
      entityId: created.id,
      metadata: {
        stayId,
        category: data.category,
        description: data.description,
        amount: amount.toString(),
      },
      ipAddress,
    });

    return created;
  });

  emitEvent('stay:updated', { stayId });
  return charge;
};

const buildStayBillLines = (stay, billableNights) => {
  const lines = [];

  const roomTariffTotal = multiplyMoney(stay.nightlyTariffSnapshot, billableNights);
  lines.push({
    revenueCategory: 'LODGING',
    description: `Room ${stay.room.roomNumber} (${stay.room.category}) – ${billableNights} ${billableNights === 1 ? 'night' : 'nights'}`,
    quantity: billableNights,
    unitPriceSnapshot: stay.nightlyTariffSnapshot,
    lineTotal: roomTariffTotal,
  });

  const activeOrders = (stay.roomServiceOrders || []).filter((o) => o.status !== 'CANCELLED');
  for (const order of activeOrders) {
    for (const item of order.items) {
      lines.push({
        revenueCategory: 'ROOM_SERVICE',
        description: `Room Service: ${item.itemNameSnapshot} (${order.orderNumber})`,
        quantity: item.quantity,
        unitPriceSnapshot: item.unitPriceSnapshot,
        lineTotal: item.lineTotal,
        sourceOrderId: order.id,
        sourceOrderItemId: item.id,
      });
    }
  }

  for (const charge of stay.roomCharges || []) {
    lines.push({
      revenueCategory: 'OTHER',
      description: `${charge.category}: ${charge.description}`,
      quantity: charge.quantity,
      unitPriceSnapshot: charge.unitPrice,
      lineTotal: charge.amount,
      sourceChargeId: charge.id,
    });
  }

  const openUnresolvedKots = activeOrders.flatMap((order) =>
    (order.kots || []).filter((kot) => ['PENDING', 'PREPARING', 'READY'].includes(kot.status))
  );
  const unsentItems = activeOrders.flatMap((order) =>
    order.items.filter((item) => !item.isSentToKitchen && order.status === 'OPEN')
  );

  const lodgingSubtotal = roomTariffTotal;
  const roomServiceSubtotal = sumMoney(
    lines.filter((l) => l.revenueCategory === 'ROOM_SERVICE').map((l) => l.lineTotal)
  );
  const otherChargesSubtotal = sumMoney(
    lines.filter((l) => l.revenueCategory === 'OTHER').map((l) => l.lineTotal)
  );
  const subtotal = sumMoney([lodgingSubtotal, roomServiceSubtotal, otherChargesSubtotal]);

  return {
    lines,
    lodgingSubtotal,
    roomServiceSubtotal,
    otherChargesSubtotal,
    subtotal,
    openUnresolvedKots,
    unsentItems,
    activeOrders,
  };
};

export const previewStayBill = async ({
  stayId,
  taxConfigId,
  discountType,
  discountValue,
  billableNightsOverride,
}) => {
  const stay = await prisma.guestStay.findUnique({
    where: { id: stayId },
    include: STAY_FULL_INCLUDE,
  });

  if (!stay) {
    throw new AppError('Guest stay not found.', 404);
  }

  const billableNights = computeBillableNights(stay, billableNightsOverride);
  const breakdown = buildStayBillLines(stay, billableNights);

  let taxConfig = null;
  if (taxConfigId) {
    taxConfig = await prisma.taxConfiguration.findUnique({ where: { id: taxConfigId } });
  }
  if (!taxConfig) {
    taxConfig = await getDefaultTaxForScope('LODGING');
  }

  const totals = calculateBillTotals({
    subtotal: breakdown.subtotal,
    taxRate: taxConfig?.rate ?? 0,
    discountType: discountType || null,
    discountValue: discountValue || 0,
  });

  const business = await getAppSettingsMap();

  return {
    stay: {
      id: stay.id,
      stayNumber: stay.stayNumber,
      status: stay.status,
      checkInAt: stay.checkInAt,
      expectedCheckOutDate: stay.expectedCheckOutDate,
      nightlyTariffSnapshot: Number(stay.nightlyTariffSnapshot),
      numberOfGuests: stay.numberOfGuests,
      guest: stay.guest,
      room: stay.room,
      booking: stay.booking,
    },
    billableNights,
    existingInvoice: stay.invoice || null,
    lineItems: breakdown.lines.map((l) => ({
      ...l,
      unitPriceSnapshot: Number(l.unitPriceSnapshot),
      lineTotal: Number(l.lineTotal),
    })),
    warnings: {
      openKotCount: breakdown.openUnresolvedKots.length,
      unsentItemCount: breakdown.unsentItems.length,
      openKots: breakdown.openUnresolvedKots.map((k) => ({
        id: k.id,
        kotNumber: k.kotNumber,
        status: k.status,
      })),
    },
    taxConfig: taxConfig
      ? { id: taxConfig.id, name: taxConfig.name, rate: Number(taxConfig.rate) }
      : { id: null, name: 'No Tax (0%)', rate: 0 },
    totals: {
      lodgingSubtotal: Number(breakdown.lodgingSubtotal),
      roomServiceSubtotal: Number(breakdown.roomServiceSubtotal),
      otherChargesSubtotal: Number(breakdown.otherChargesSubtotal),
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

export const generateStayInvoice = async (stayId, payload, user, ipAddress) => {
  const invoice = await prisma.$transaction(async (tx) => {
    const stay = await tx.guestStay.findUnique({
      where: { id: stayId },
      include: STAY_FULL_INCLUDE,
    });

    if (!stay) {
      throw new AppError('Guest stay not found.', 404);
    }

    if (stay.invoice) {
      throw new AppError(
        `A consolidated invoice (${stay.invoice.invoiceNumber}) already exists for this stay.`,
        409
      );
    }

    const billableNights = computeBillableNights(stay, payload.billableNightsOverride);
    const breakdown = buildStayBillLines(stay, billableNights);

    if (
      (breakdown.openUnresolvedKots.length > 0 || breakdown.unsentItems.length > 0) &&
      !payload.allowManagerOverride
    ) {
      throw new AppError(
        `Cannot finalize checkout bill while ${breakdown.openUnresolvedKots.length} kitchen ticket(s) or ${breakdown.unsentItems.length} unsent room-service item(s) remain open. Resolve them or confirm manager override.`,
        409
      );
    }

    let taxConfig = null;
    if (payload.taxConfigId) {
      taxConfig = await tx.taxConfiguration.findUnique({ where: { id: payload.taxConfigId } });
      if (!taxConfig || !taxConfig.isActive) {
        throw new AppError('Selected tax configuration is invalid or inactive.', 400);
      }
    } else {
      taxConfig = await getDefaultTaxForScope('LODGING', tx);
    }

    const totals = calculateBillTotals({
      subtotal: breakdown.subtotal,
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
    const invoiceType = breakdown.roomServiceSubtotal.gt(0) ? 'CONSOLIDATED' : 'LODGING';

    const createdInvoice = await tx.invoice.create({
      data: {
        invoiceNumber,
        invoiceType,
        guestStayId: stay.id,
        guestId: stay.guestId,
        billedToName: stay.guest.fullName,
        tableOrRoomSnapshot: `Room ${stay.room.roomNumber}`,
        subtotal: totals.subtotal,
        restaurantSubtotal: new Prisma.Decimal(0),
        roomServiceSubtotal: breakdown.roomServiceSubtotal,
        lodgingSubtotal: breakdown.lodgingSubtotal,
        otherChargesSubtotal: breakdown.otherChargesSubtotal,
        taxRateSnapshot: totals.taxRateSnapshot,
        taxAmount: totals.taxAmount,
        discountAmount: totals.discountAmount,
        discountReason: payload.discountReason || null,
        totalAmount: totals.totalAmount,
        paidAmount: new Prisma.Decimal(0),
        balanceAmount: totals.totalAmount,
        status: 'UNPAID',
        issuedById: user.id,
        finalizedAt: new Date(),
        notes: payload.notes || null,
        items: {
          create: breakdown.lines,
        },
      },
      include: INVOICE_FULL_INCLUDE,
    });

    await recordAuditLog({
      tx,
      userId: user.id,
      action: 'STAY_INVOICE_CREATED',
      entityType: 'Invoice',
      entityId: createdInvoice.id,
      metadata: {
        invoiceNumber,
        invoiceType,
        stayNumber: stay.stayNumber,
        lodgingSubtotal: breakdown.lodgingSubtotal.toString(),
        roomServiceSubtotal: breakdown.roomServiceSubtotal.toString(),
        totalAmount: totals.totalAmount.toString(),
        managerOverride: Boolean(payload.allowManagerOverride),
      },
      ipAddress,
    });

    return createdInvoice;
  });

  emitEvent('invoice:updated', { invoiceId: invoice.id, status: invoice.status });
  return invoice;
};

export const checkOutGuest = async (stayId, payload, user, ipAddress) => {
  const result = await prisma.$transaction(async (tx) => {
    const stay = await tx.guestStay.findUnique({
      where: { id: stayId },
      include: STAY_FULL_INCLUDE,
    });

    if (!stay) {
      throw new AppError('Guest stay not found.', 404);
    }

    if (stay.status === 'CHECKED_OUT') {
      throw new AppError('This guest stay has already been checked out.', 409);
    }

    if (stay.status !== 'ACTIVE') {
      throw new AppError(`Cannot check out a ${stay.status.toLowerCase()} stay.`, 409);
    }

    const billableNights = computeBillableNights(stay, payload.billableNightsOverride);
    const breakdown = buildStayBillLines(stay, billableNights);

    if (
      (breakdown.openUnresolvedKots.length > 0 || breakdown.unsentItems.length > 0) &&
      !payload.allowManagerOverride
    ) {
      throw new AppError(
        `Checkout blocked: ${breakdown.openUnresolvedKots.length} open kitchen ticket(s) and ${breakdown.unsentItems.length} unsent room-service item(s) remain.`,
        409
      );
    }

    let invoice = stay.invoice;

    if (!invoice) {
      let taxConfig = null;
      if (payload.taxConfigId) {
        taxConfig = await tx.taxConfiguration.findUnique({ where: { id: payload.taxConfigId } });
        if (!taxConfig || !taxConfig.isActive) {
          throw new AppError('Selected tax configuration is invalid or inactive.', 400);
        }
      } else {
        taxConfig = await getDefaultTaxForScope('LODGING', tx);
      }

      const totals = calculateBillTotals({
        subtotal: breakdown.subtotal,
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
      const invoiceType = breakdown.roomServiceSubtotal.gt(0) ? 'CONSOLIDATED' : 'LODGING';

      invoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          invoiceType,
          guestStayId: stay.id,
          guestId: stay.guestId,
          billedToName: stay.guest.fullName,
          tableOrRoomSnapshot: `Room ${stay.room.roomNumber}`,
          subtotal: totals.subtotal,
          restaurantSubtotal: new Prisma.Decimal(0),
          roomServiceSubtotal: breakdown.roomServiceSubtotal,
          lodgingSubtotal: breakdown.lodgingSubtotal,
          otherChargesSubtotal: breakdown.otherChargesSubtotal,
          taxRateSnapshot: totals.taxRateSnapshot,
          taxAmount: totals.taxAmount,
          discountAmount: totals.discountAmount,
          discountReason: payload.discountReason || null,
          totalAmount: totals.totalAmount,
          paidAmount: new Prisma.Decimal(0),
          balanceAmount: totals.totalAmount,
          status: 'UNPAID',
          issuedById: user.id,
          finalizedAt: new Date(),
          notes: payload.notes || null,
          items: { create: breakdown.lines },
        },
        include: INVOICE_FULL_INCLUDE,
      });
    }

    // Record any submitted payments (supports split/partial payments)
    let runningPaid = roundMoney(invoice.paidAmount);
    const totalAmount = roundMoney(invoice.totalAmount);

    for (const p of payload.payments || []) {
      if (p.idempotencyKey) {
        const dup = await tx.payment.findUnique({ where: { idempotencyKey: p.idempotencyKey } });
        if (dup) continue;
      }

      const pAmt = roundMoney(p.amount);
      const remaining = roundMoney(totalAmount.minus(runningPaid));
      if (pAmt.gt(remaining)) {
        throw new AppError(
          `Payment amount (₹${pAmt.toFixed(2)}) exceeds remaining balance (₹${remaining.toFixed(2)}).`,
          400
        );
      }

      await tx.payment.create({
        data: {
          paymentNumber: generatePaymentNumber(),
          invoiceId: invoice.id,
          amount: pAmt,
          method: p.method,
          referenceNumber: p.referenceNumber || null,
          status: 'COMPLETED',
          idempotencyKey: p.idempotencyKey || null,
          receivedById: user.id,
        },
      });

      runningPaid = roundMoney(runningPaid.plus(pAmt));
    }

    const finalBalance = roundMoney(totalAmount.minus(runningPaid));

    if (finalBalance.gt(0) && !payload.allowManagerOverride) {
      throw new AppError(
        `Checkout requires full settlement. Remaining balance: ₹${finalBalance.toFixed(2)}.`,
        409
      );
    }

    const finalInvoiceStatus = finalBalance.lte(0)
      ? 'PAID'
      : runningPaid.gt(0)
      ? 'PARTIALLY_PAID'
      : 'UNPAID';

    const updatedInvoice = await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: runningPaid,
        balanceAmount: finalBalance.lte(0) ? 0 : finalBalance,
        status: finalInvoiceStatus,
      },
      include: INVOICE_FULL_INCLUDE,
    });

    // Close all room service orders so they are never double-billed
    await tx.restaurantOrder.updateMany({
      where: {
        guestStayId: stay.id,
        status: { not: 'CANCELLED' },
      },
      data: { status: 'BILLED' },
    });

    const updatedStay = await tx.guestStay.update({
      where: { id: stay.id },
      data: {
        status: 'CHECKED_OUT',
        actualCheckOutAt: new Date(),
        checkedOutById: user.id,
      },
    });

    if (stay.bookingId) {
      await tx.booking.update({
        where: { id: stay.bookingId },
        data: { status: 'CHECKED_OUT' },
      });
    }

    // Critical Rule (Section 5.6): Mark room as HOUSEKEEPING, NOT Vacant
    await tx.room.update({
      where: { id: stay.roomId },
      data: { status: 'HOUSEKEEPING' },
    });

    await recordAuditLog({
      tx,
      userId: user.id,
      action: 'GUEST_CHECKED_OUT',
      entityType: 'GuestStay',
      entityId: stay.id,
      metadata: {
        stayNumber: stay.stayNumber,
        roomNumber: stay.room.roomNumber,
        invoiceNumber: updatedInvoice.invoiceNumber,
        totalAmount: toDecimal(updatedInvoice.totalAmount).toString(),
        paidAmount: runningPaid.toString(),
        managerOverride: Boolean(payload.allowManagerOverride),
      },
      ipAddress,
    });

    return { stay: updatedStay, invoice: updatedInvoice, roomId: stay.roomId };
  });

  emitEvent('room:updated', { roomId: result.roomId, status: 'HOUSEKEEPING' });
  emitEvent('stay:updated', { stayId, status: 'CHECKED_OUT' });
  emitEvent('invoice:updated', { invoiceId: result.invoice.id, status: result.invoice.status });
  return { stay: result.stay, invoice: result.invoice };
};
