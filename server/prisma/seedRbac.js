import { PrismaClient, RoleKey, SubscriptionPlanCode } from '@prisma/client';

export const PERMISSION_DEFINITIONS = [
  // Organization & Branches
  { key: 'organization.manage', module: 'organization', description: 'Update organization details and settings' },
  { key: 'branches.view', module: 'branches', description: 'View organization branches' },
  { key: 'branches.manage', module: 'branches', description: 'Create, edit, and deactivate branches' },

  // Staff & Invitations
  { key: 'staff.view', module: 'staff', description: 'View staff accounts and invitations' },
  { key: 'staff.manage', module: 'staff', description: 'Invite, edit, assign roles/branches, and deactivate staff' },

  // Restaurant Operations
  { key: 'tables.view', module: 'restaurant', description: 'View floor map and table statuses' },
  { key: 'tables.manage', module: 'restaurant', description: 'Open sessions, manage reservations, and mark cleaned' },
  { key: 'tables.configure', module: 'restaurant', description: 'Create, edit, and deactivate tables' },
  { key: 'menu.view', module: 'restaurant', description: 'Browse menu categories and items' },
  { key: 'menu.manage', module: 'restaurant', description: 'Manage menu categories, items, pricing, and stock' },
  { key: 'orders.view', module: 'restaurant', description: 'View dine-in and room-service orders' },
  { key: 'orders.manage', module: 'restaurant', description: 'Create, update, and cancel orders' },
  { key: 'kot.view', module: 'kitchen', description: 'View kitchen display system tickets' },
  { key: 'kot.send', module: 'kitchen', description: 'Dispatch orders as KOT to the kitchen' },
  { key: 'kot.update', module: 'kitchen', description: 'Update KOT preparation and completion status' },

  // Hotel & Lodging Operations
  { key: 'rooms.view', module: 'lodging', description: 'View room grid and room details' },
  { key: 'rooms.status', module: 'lodging', description: 'Update housekeeping/maintenance room statuses' },
  { key: 'rooms.configure', module: 'lodging', description: 'Create, edit, and configure rooms and tariffs' },
  { key: 'guests.view', module: 'lodging', description: 'Search and view guest profiles' },
  { key: 'guests.manage', module: 'lodging', description: 'Register and update guest information' },
  { key: 'bookings.view', module: 'lodging', description: 'View room bookings and availability' },
  { key: 'bookings.manage', module: 'lodging', description: 'Create, edit, and cancel room bookings' },
  { key: 'stays.manage', module: 'lodging', description: 'Perform guest check-in, extra charges, and check-out' },
  { key: 'room_service.manage', module: 'lodging', description: 'Create and view room-service orders for active stays' },

  // Billing, Payments, Settings & Reports
  { key: 'billing.restaurant', module: 'billing', description: 'Generate restaurant bills and invoices' },
  { key: 'billing.lodging', module: 'billing', description: 'Generate consolidated lodging invoices' },
  { key: 'billing.view', module: 'billing', description: 'View invoices and billing history' },
  { key: 'billing.discount_limited', module: 'billing', description: 'Apply discounts up to 10%' },
  { key: 'billing.discount_full', module: 'billing', description: 'Apply unrestricted discounts' },
  { key: 'payments.collect', module: 'billing', description: 'Collect and record invoice payments' },
  { key: 'payments.view', module: 'billing', description: 'View payment history' },
  { key: 'settings.manage', module: 'settings', description: 'Manage tax rates and business invoice settings' },
  { key: 'reports.view', module: 'reports', description: 'View financial, occupancy, booking, and order reports' },
  { key: 'dashboard.view', module: 'dashboard', description: 'View operational dashboard' },
  { key: 'audit.view', module: 'audit', description: 'View organization audit logs' },
];

export const ROLE_DEFINITIONS = [
  {
    key: RoleKey.BUSINESS_OWNER,
    name: 'Business Owner',
    description: 'Full control over organization, branches, employees, billing, and reports.',
    permissions: PERMISSION_DEFINITIONS.map((p) => p.key),
  },
  {
    key: RoleKey.BUSINESS_MANAGER,
    name: 'Business Manager',
    description: 'Operational management, staff supervision, billing, and reports for assigned branches.',
    permissions: [
      'dashboard.view',
      'branches.view',
      'staff.view',
      'staff.manage',
      'tables.view',
      'tables.manage',
      'tables.configure',
      'menu.view',
      'menu.manage',
      'orders.view',
      'orders.manage',
      'kot.view',
      'kot.send',
      'kot.update',
      'rooms.view',
      'rooms.status',
      'guests.view',
      'guests.manage',
      'bookings.view',
      'bookings.manage',
      'stays.manage',
      'room_service.manage',
      'billing.restaurant',
      'billing.lodging',
      'billing.view',
      'billing.discount_limited',
      'payments.collect',
      'payments.view',
      'reports.view',
      'audit.view',
    ],
  },
  {
    key: RoleKey.RECEPTIONIST,
    name: 'Receptionist',
    description: 'Guest management, room bookings, check-in/out, room service, and lodging billing.',
    permissions: [
      'dashboard.view',
      'branches.view',
      'tables.view',
      'menu.view',
      'orders.view',
      'kot.view',
      'rooms.view',
      'rooms.status',
      'guests.view',
      'guests.manage',
      'bookings.view',
      'bookings.manage',
      'stays.manage',
      'room_service.manage',
      'billing.restaurant',
      'billing.lodging',
      'billing.view',
      'billing.discount_limited',
      'payments.collect',
      'payments.view',
      'reports.view',
    ],
  },
  {
    key: RoleKey.WAITER,
    name: 'Waiter',
    description: 'Table management, dining sessions, order creation, KOT dispatch, and restaurant bills.',
    permissions: [
      'dashboard.view',
      'tables.view',
      'tables.manage',
      'menu.view',
      'orders.view',
      'orders.manage',
      'kot.view',
      'kot.send',
      'room_service.manage',
      'billing.restaurant',
      'billing.view',
      'payments.collect',
    ],
  },
  {
    key: RoleKey.KITCHEN_STAFF,
    name: 'Kitchen Staff',
    description: 'Kitchen display queue, preparation statuses, and order completion.',
    permissions: [
      'dashboard.view',
      'menu.view',
      'orders.view',
      'kot.view',
      'kot.update',
    ],
  },
  {
    key: RoleKey.CASHIER,
    name: 'Cashier',
    description: 'Billing, invoice settlement, payments, and payment history.',
    permissions: [
      'dashboard.view',
      'tables.view',
      'orders.view',
      'billing.restaurant',
      'billing.lodging',
      'billing.view',
      'billing.discount_limited',
      'payments.collect',
      'payments.view',
      'reports.view',
    ],
  },
];

export const SUBSCRIPTION_PLANS = [
  {
    code: SubscriptionPlanCode.FREE_TRIAL,
    name: 'Free Trial',
    description: '14-day full-featured trial for new hospitality businesses.',
    monthlyPrice: '0.00',
    maxBranches: 1,
    maxStaff: 10,
    maxTables: 20,
    maxRooms: 15,
    features: { kitchenDisplay: true, roomService: true, pdfInvoices: true, reports: true },
  },
  {
    code: SubscriptionPlanCode.BASIC,
    name: 'Basic',
    description: 'Single-branch restaurants or boutique inns.',
    monthlyPrice: '1499.00',
    maxBranches: 1,
    maxStaff: 15,
    maxTables: 30,
    maxRooms: 25,
    features: { kitchenDisplay: true, roomService: true, pdfInvoices: true, reports: true },
  },
  {
    code: SubscriptionPlanCode.PROFESSIONAL,
    name: 'Professional',
    description: 'Growing hotels and multi-branch hospitality brands.',
    monthlyPrice: '3999.00',
    maxBranches: 5,
    maxStaff: 75,
    maxTables: 150,
    maxRooms: 150,
    features: { kitchenDisplay: true, roomService: true, pdfInvoices: true, reports: true, multiBranch: true },
  },
  {
    code: SubscriptionPlanCode.ENTERPRISE,
    name: 'Enterprise',
    description: 'Large hotel chains and resort groups with unlimited scale.',
    monthlyPrice: '9999.00',
    maxBranches: 50,
    maxStaff: 500,
    maxTables: 1000,
    maxRooms: 1000,
    features: { kitchenDisplay: true, roomService: true, pdfInvoices: true, reports: true, multiBranch: true, prioritySupport: true },
  },
];

export async function seedRbacAndPlans(prismaClient = new PrismaClient()) {
  const permissionMap = new Map();

  for (const perm of PERMISSION_DEFINITIONS) {
    const record = await prismaClient.permission.upsert({
      where: { key: perm.key },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
    permissionMap.set(perm.key, record.id);
  }

  const roleMap = new Map();
  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await prismaClient.role.upsert({
      where: { key: roleDef.key },
      update: { name: roleDef.name, description: roleDef.description },
      create: {
        key: roleDef.key,
        name: roleDef.name,
        description: roleDef.description,
        isSystem: true,
      },
    });
    roleMap.set(roleDef.key, role.id);

    for (const permKey of roleDef.permissions) {
      const permissionId = permissionMap.get(permKey);
      if (!permissionId) continue;
      await prismaClient.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  const planMap = new Map();
  for (const planDef of SUBSCRIPTION_PLANS) {
    const plan = await prismaClient.subscriptionPlan.upsert({
      where: { code: planDef.code },
      update: {
        name: planDef.name,
        description: planDef.description,
        monthlyPrice: planDef.monthlyPrice,
        maxBranches: planDef.maxBranches,
        maxStaff: planDef.maxStaff,
        maxTables: planDef.maxTables,
        maxRooms: planDef.maxRooms,
        features: planDef.features,
      },
      create: planDef,
    });
    planMap.set(planDef.code, plan.id);
  }

  return { permissionMap, roleMap, planMap };
}
