import { prisma } from '../config/database.js';
import { getBranchWhere } from '../middleware/permissionMiddleware.js';
import { roundMoney, toDecimal } from '../utils/money.js';

const startOfDay = (date = new Date()) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const endOfDay = (date = new Date()) => {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
};

const parseRange = (fromDate, toDate, fallbackDays = 14) => {
  const end = toDate ? endOfDay(new Date(toDate)) : endOfDay(new Date());
  const start = fromDate
    ? startOfDay(new Date(fromDate))
    : startOfDay(new Date(end.getTime() - (fallbackDays - 1) * 86400000));
  return { start, end };
};

const toIsoDay = (date) => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const toIsoMonth = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const aggregateRevenueByDay = (invoiceItems, start, end) => {
  const buckets = new Map();
  const cursor = startOfDay(start);
  const limit = startOfDay(end);

  while (cursor <= limit) {
    const key = toIsoDay(cursor);
    buckets.set(key, {
      date: key,
      dineIn: 0,
      roomService: 0,
      lodging: 0,
      other: 0,
      total: 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  for (const item of invoiceItems) {
    const dateKey = toIsoDay(item.invoice.finalizedAt || item.invoice.createdAt);
    if (!buckets.has(dateKey)) {
      buckets.set(dateKey, {
        date: dateKey,
        dineIn: 0,
        roomService: 0,
        lodging: 0,
        other: 0,
        total: 0,
      });
    }
    const bucket = buckets.get(dateKey);
    const amount = Number(item.lineTotal || 0);

    if (item.revenueCategory === 'DINE_IN') bucket.dineIn += amount;
    else if (item.revenueCategory === 'ROOM_SERVICE') bucket.roomService += amount;
    else if (item.revenueCategory === 'LODGING') bucket.lodging += amount;
    else bucket.other += amount;

    bucket.total += amount;
  }

  return [...buckets.values()].map((b) => ({
    ...b,
    dineIn: Number(b.dineIn.toFixed(2)),
    roomService: Number(b.roomService.toFixed(2)),
    lodging: Number(b.lodging.toFixed(2)),
    other: Number(b.other.toFixed(2)),
    total: Number(b.total.toFixed(2)),
  }));
};

export const getDashboardStats = async (scope) => {
  const branchWhere = getBranchWhere(scope);
  const todayStart = startOfDay();
  const todayEnd = endOfDay();

  const [
    tableGroups,
    roomGroups,
    activeStaysCount,
    todayBookingsCount,
    pendingInvoices,
    todayInvoiceItems,
    todayPaymentsAgg,
    activeKotCount,
  ] = await Promise.all([
    prisma.restaurantTable.groupBy({
      by: ['status'],
      where: { ...branchWhere, isActive: true },
      _count: { _all: true },
    }),
    prisma.room.groupBy({
      by: ['status'],
      where: { ...branchWhere, isActive: true },
      _count: { _all: true },
    }),
    prisma.guestStay.count({ where: { ...branchWhere, status: 'ACTIVE' } }),
    prisma.booking.count({
      where: {
        ...branchWhere,
        createdAt: { gte: todayStart, lte: todayEnd },
        status: { not: 'CANCELLED' },
      },
    }),
    prisma.invoice.aggregate({
      where: {
        ...branchWhere,
        status: { in: ['UNPAID', 'PARTIALLY_PAID'] },
      },
      _sum: { balanceAmount: true },
      _count: { _all: true },
    }),
    prisma.invoiceItem.findMany({
      where: {
        invoice: {
          ...branchWhere,
          status: { notIn: ['CANCELLED', 'REFUNDED'] },
          createdAt: { gte: todayStart, lte: todayEnd },
        },
      },
      select: {
        revenueCategory: true,
        lineTotal: true,
      },
    }),
    prisma.payment.aggregate({
      where: {
        ...branchWhere,
        status: 'COMPLETED',
        paidAt: { gte: todayStart, lte: todayEnd },
      },
      _sum: { amount: true },
    }),
    prisma.kitchenOrderTicket.count({
      where: { ...branchWhere, status: { in: ['PENDING', 'PREPARING', 'READY'] } },
    }),
  ]);

  const tables = {
    total: 0,
    available: 0,
    occupied: 0,
    reserved: 0,
    needsCleaning: 0,
  };
  for (const row of tableGroups) {
    const count = row._count._all;
    tables.total += count;
    if (row.status === 'AVAILABLE') tables.available = count;
    if (row.status === 'OCCUPIED') tables.occupied = count;
    if (row.status === 'RESERVED') tables.reserved = count;
    if (row.status === 'NEEDS_CLEANING') tables.needsCleaning = count;
  }

  const rooms = {
    total: 0,
    vacant: 0,
    occupied: 0,
    reserved: 0,
    housekeeping: 0,
    maintenance: 0,
  };
  for (const row of roomGroups) {
    const count = row._count._all;
    rooms.total += count;
    if (row.status === 'VACANT') rooms.vacant = count;
    if (row.status === 'OCCUPIED') rooms.occupied = count;
    if (row.status === 'RESERVED') rooms.reserved = count;
    if (row.status === 'HOUSEKEEPING') rooms.housekeeping = count;
    if (row.status === 'MAINTENANCE') rooms.maintenance = count;
  }

  const todayRevenue = {
    dineIn: 0,
    roomService: 0,
    lodging: 0,
    other: 0,
    total: 0,
  };
  for (const item of todayInvoiceItems) {
    const amt = Number(item.lineTotal || 0);
    if (item.revenueCategory === 'DINE_IN') todayRevenue.dineIn += amt;
    else if (item.revenueCategory === 'ROOM_SERVICE') todayRevenue.roomService += amt;
    else if (item.revenueCategory === 'LODGING') todayRevenue.lodging += amt;
    else todayRevenue.other += amt;
    todayRevenue.total += amt;
  }

  return {
    tables,
    rooms,
    activeStays: activeStaysCount,
    todayBookings: todayBookingsCount,
    activeKots: activeKotCount,
    pendingPayments: {
      count: pendingInvoices._count._all || 0,
      amount: Number(roundMoney(pendingInvoices._sum.balanceAmount || 0)),
    },
    todayRevenue: {
      dineIn: Number(todayRevenue.dineIn.toFixed(2)),
      roomService: Number(todayRevenue.roomService.toFixed(2)),
      lodging: Number(todayRevenue.lodging.toFixed(2)),
      other: Number(todayRevenue.other.toFixed(2)),
      total: Number(todayRevenue.total.toFixed(2)),
    },
    todayCollections: Number(roundMoney(todayPaymentsAgg._sum.amount || 0)),
  };
};

export const getRevenueReport = async (scope, { fromDate, toDate } = {}) => {
  const branchWhere = getBranchWhere(scope);
  const { start, end } = parseRange(fromDate, toDate, 14);

  const invoiceItems = await prisma.invoiceItem.findMany({
    where: {
      invoice: {
        ...branchWhere,
        status: { notIn: ['CANCELLED', 'REFUNDED'] },
        createdAt: { gte: start, lte: end },
      },
    },
    include: {
      invoice: {
        select: { id: true, createdAt: true, finalizedAt: true, invoiceType: true },
      },
    },
  });

  const payments = await prisma.payment.findMany({
    where: {
      ...branchWhere,
      status: 'COMPLETED',
      paidAt: { gte: start, lte: end },
    },
    select: { amount: true, method: true, paidAt: true },
  });

  const daily = aggregateRevenueByDay(invoiceItems, start, end);

  const monthlyMap = new Map();
  for (const row of daily) {
    const mKey = toIsoMonth(row.date);
    if (!monthlyMap.has(mKey)) {
      monthlyMap.set(mKey, {
        month: mKey,
        dineIn: 0,
        roomService: 0,
        lodging: 0,
        other: 0,
        total: 0,
      });
    }
    const m = monthlyMap.get(mKey);
    m.dineIn += row.dineIn;
    m.roomService += row.roomService;
    m.lodging += row.lodging;
    m.other += row.other;
    m.total += row.total;
  }

  const totals = daily.reduce(
    (acc, row) => {
      acc.dineIn += row.dineIn;
      acc.roomService += row.roomService;
      acc.lodging += row.lodging;
      acc.other += row.other;
      acc.total += row.total;
      return acc;
    },
    { dineIn: 0, roomService: 0, lodging: 0, other: 0, total: 0 }
  );

  const paymentMethodsMap = {};
  let totalCollected = 0;
  for (const p of payments) {
    const amt = Number(p.amount || 0);
    totalCollected += amt;
    paymentMethodsMap[p.method] = (paymentMethodsMap[p.method] || 0) + amt;
  }

  return {
    range: { fromDate: toIsoDay(start), toDate: toIsoDay(end) },
    totals: {
      dineIn: Number(totals.dineIn.toFixed(2)),
      roomService: Number(totals.roomService.toFixed(2)),
      lodging: Number(totals.lodging.toFixed(2)),
      other: Number(totals.other.toFixed(2)),
      total: Number(totals.total.toFixed(2)),
      collected: Number(totalCollected.toFixed(2)),
    },
    byPaymentMethod: Object.entries(paymentMethodsMap).map(([method, amount]) => ({
      method,
      amount: Number(amount.toFixed(2)),
    })),
    daily,
    monthly: [...monthlyMap.values()].map((m) => ({
      ...m,
      dineIn: Number(m.dineIn.toFixed(2)),
      roomService: Number(m.roomService.toFixed(2)),
      lodging: Number(m.lodging.toFixed(2)),
      other: Number(m.other.toFixed(2)),
      total: Number(m.total.toFixed(2)),
    })),
  };
};

export const getOrderReport = async (scope, { fromDate, toDate } = {}) => {
  const branchWhere = getBranchWhere(scope);
  const { start, end } = parseRange(fromDate, toDate, 14);

  const orders = await prisma.restaurantOrder.findMany({
    where: {
      ...branchWhere,
      createdAt: { gte: start, lte: end },
    },
    include: {
      items: {
        select: { itemNameSnapshot: true, quantity: true, lineTotal: true },
      },
    },
  });

  const byType = { DINE_IN: 0, ROOM_SERVICE: 0 };
  const byStatus = {};
  const itemStats = new Map();
  let grossOrderValue = 0;

  for (const order of orders) {
    byType[order.type] = (byType[order.type] || 0) + 1;
    byStatus[order.status] = (byStatus[order.status] || 0) + 1;
    if (order.status !== 'CANCELLED') {
      grossOrderValue += Number(order.subtotal || 0);
      for (const item of order.items) {
        const key = item.itemNameSnapshot;
        if (!itemStats.has(key)) {
          itemStats.set(key, { name: key, quantity: 0, revenue: 0 });
        }
        const entry = itemStats.get(key);
        entry.quantity += item.quantity;
        entry.revenue += Number(item.lineTotal || 0);
      }
    }
  }

  const topItems = [...itemStats.values()]
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 10)
    .map((item) => ({ ...item, revenue: Number(item.revenue.toFixed(2)) }));

  return {
    range: { fromDate: toIsoDay(start), toDate: toIsoDay(end) },
    totalOrders: orders.length,
    grossOrderValue: Number(grossOrderValue.toFixed(2)),
    byType: Object.entries(byType).map(([type, count]) => ({ type, count })),
    byStatus: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
    topItems,
  };
};

export const getBookingReport = async (scope, { fromDate, toDate } = {}) => {
  const branchWhere = getBranchWhere(scope);
  const { start, end } = parseRange(fromDate, toDate, 30);

  const bookings = await prisma.booking.findMany({
    where: {
      ...branchWhere,
      createdAt: { gte: start, lte: end },
    },
    select: {
      id: true,
      status: true,
      requestedCategory: true,
      expectedTariff: true,
      createdAt: true,
    },
  });

  const byStatus = {};
  const byCategory = {};
  const trendMap = new Map();

  for (const booking of bookings) {
    byStatus[booking.status] = (byStatus[booking.status] || 0) + 1;
    byCategory[booking.requestedCategory] = (byCategory[booking.requestedCategory] || 0) + 1;
    const dayKey = toIsoDay(booking.createdAt);
    trendMap.set(dayKey, (trendMap.get(dayKey) || 0) + 1);
  }

  const totalExpectedTariff = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((sum, b) => sum.plus(toDecimal(b.expectedTariff || 0)), toDecimal(0));

  return {
    range: { fromDate: toIsoDay(start), toDate: toIsoDay(end) },
    totalBookings: bookings.length,
    expectedTariffTotal: Number(roundMoney(totalExpectedTariff)),
    byStatus: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
    byCategory: Object.entries(byCategory).map(([category, count]) => ({ category, count })),
    dailyTrend: [...trendMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count })),
  };
};

export const getOccupancyReport = async (scope, { fromDate, toDate } = {}) => {
  const branchWhere = getBranchWhere(scope);
  const { start, end } = parseRange(fromDate, toDate, 14);
  const totalActiveRooms = await prisma.room.count({ where: { ...branchWhere, isActive: true } });

  const stays = await prisma.guestStay.findMany({
    where: {
      ...branchWhere,
      status: { in: ['ACTIVE', 'CHECKED_OUT'] },
      checkInAt: { lte: end },
      OR: [{ actualCheckOutAt: null }, { actualCheckOutAt: { gte: start } }],
    },
    select: {
      checkInAt: true,
      actualCheckOutAt: true,
      expectedCheckOutDate: true,
      room: { select: { category: true } },
    },
  });

  const trend = [];
  const cursor = startOfDay(start);
  const limit = startOfDay(end);

  while (cursor <= limit) {
    const dayStart = startOfDay(cursor);
    const dayEnd = endOfDay(cursor);

    const occupiedCount = stays.filter((stay) => {
      const checkIn = new Date(stay.checkInAt);
      const checkOut = stay.actualCheckOutAt
        ? new Date(stay.actualCheckOutAt)
        : new Date(Math.max(Date.now(), new Date(stay.expectedCheckOutDate).getTime()));
      return checkIn <= dayEnd && checkOut >= dayStart;
    }).length;

    const rate =
      totalActiveRooms > 0
        ? Math.min(100, Math.round((occupiedCount / totalActiveRooms) * 100))
        : 0;

    trend.push({
      date: toIsoDay(cursor),
      occupiedRooms: occupiedCount,
      totalRooms: totalActiveRooms,
      occupancyRate: rate,
    });

    cursor.setDate(cursor.getDate() + 1);
  }

  const avgOccupancy =
    trend.length > 0
      ? Math.round(trend.reduce((sum, d) => sum + d.occupancyRate, 0) / trend.length)
      : 0;

  return {
    range: { fromDate: toIsoDay(start), toDate: toIsoDay(end) },
    totalActiveRooms,
    averageOccupancyRate: avgOccupancy,
    trend,
  };
};
