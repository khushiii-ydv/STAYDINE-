import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import {
  PrismaClient,
  UserRole,
  RoleKey,
  RoomCategory,
  BusinessType,
  OrganizationStatus,
  SubscriptionPlanCode,
  SubscriptionStatus,
} from '@prisma/client';
import { seedRbacAndPlans } from './seedRbac.js';

dotenv.config();

const prisma = new PrismaClient();
const SALT_ROUNDS = 12;

const DEFAULT_ORG_ID = 'org_staydine_default';
const DEFAULT_BRANCH_ID = 'br_staydine_main';

async function seedDefaultOrgAndBranch() {
  const organization = await prisma.organization.upsert({
    where: { id: DEFAULT_ORG_ID },
    update: {},
    create: {
      id: DEFAULT_ORG_ID,
      name: 'StayDine Boutique Hotel & Kitchen',
      slug: 'staydine-default',
      businessType: BusinessType.BOTH,
      email: process.env.SEED_ADMIN_EMAIL || 'admin@staydine.local',
      phone: '+91-9000000001',
      address: 'Main Hospitality Campus',
      status: OrganizationStatus.APPROVED,
      approvedAt: new Date(),
      isActive: true,
    },
  });

  const branch = await prisma.branch.upsert({
    where: { id: DEFAULT_BRANCH_ID },
    update: {},
    create: {
      id: DEFAULT_BRANCH_ID,
      organizationId: organization.id,
      name: 'Main Branch',
      code: 'MAIN',
      phone: '+91-9000000001',
      address: 'Main Hospitality Campus',
      isDefault: true,
      isActive: true,
    },
  });

  console.log('[seed] Default organization & main branch ensured');
  return { organization, branch };
}

async function seedSubscription(organizationId, planMap) {
  const existing = await prisma.subscription.findFirst({
    where: { organizationId },
  });

  if (!existing) {
    const proPlanId = planMap.get(SubscriptionPlanCode.PROFESSIONAL);
    await prisma.subscription.create({
      data: {
        organizationId,
        planId: proPlanId,
        status: SubscriptionStatus.ACTIVE,
        notes: 'Default organization seeded subscription',
      },
    });
  }
  console.log('[seed] Organization subscription ensured');
}

async function seedUsersAndMemberships(organizationId, branchId, roleMap) {
  const users = [
    {
      fullName: 'StayDine Admin',
      email: process.env.SEED_ADMIN_EMAIL || 'admin@staydine.local',
      phone: '+91-9000000001',
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
      legacyRole: UserRole.ADMIN,
      roleKey: RoleKey.BUSINESS_OWNER,
      allBranches: true,
    },
    {
      fullName: 'Priya Sharma (Reception)',
      email: process.env.SEED_MANAGER_EMAIL || 'reception@staydine.local',
      phone: '+91-9000000002',
      password: process.env.SEED_MANAGER_PASSWORD || 'Manager@123',
      legacyRole: UserRole.RECEPTIONIST,
      roleKey: RoleKey.RECEPTIONIST,
      allBranches: false,
    },
    {
      fullName: 'Rohan Verma (Steward)',
      email: process.env.SEED_WAITER_EMAIL || 'waiter@staydine.local',
      phone: '+91-9000000003',
      password: process.env.SEED_WAITER_PASSWORD || 'Waiter@123',
      legacyRole: UserRole.WAITER,
      roleKey: RoleKey.WAITER,
      allBranches: false,
    },
  ];

  let ownerUserId = null;

  for (const userDef of users) {
    let user = await prisma.user.findUnique({ where: { email: userDef.email } });
    if (!user) {
      const passwordHash = await bcrypt.hash(userDef.password, SALT_ROUNDS);
      user = await prisma.user.create({
        data: {
          fullName: userDef.fullName,
          email: userDef.email,
          phone: userDef.phone,
          passwordHash,
          role: userDef.legacyRole,
          emailVerified: true,
          emailVerifiedAt: new Date(),
        },
      });
    } else if (!user.emailVerified) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true, emailVerifiedAt: new Date() },
      });
    }

    if (userDef.roleKey === RoleKey.BUSINESS_OWNER) {
      ownerUserId = user.id;
    }

    const roleId = roleMap.get(userDef.roleKey);
    const membership = await prisma.membership.upsert({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId,
        },
      },
      update: {},
      create: {
        userId: user.id,
        organizationId,
        roleId,
        allBranches: userDef.allBranches,
        isActive: true,
      },
    });

    await prisma.membershipBranch.upsert({
      where: {
        membershipId_branchId: {
          membershipId: membership.id,
          branchId,
        },
      },
      update: {},
      create: {
        membershipId: membership.id,
        branchId,
      },
    });
  }

  // Ensure any other pre-existing users in the default org also have memberships
  const allUsers = await prisma.user.findMany({
    where: { isPlatformAdmin: false },
    select: { id: true, role: true },
  });
  for (const u of allUsers) {
    const existingMem = await prisma.membership.findUnique({
      where: { userId_organizationId: { userId: u.id, organizationId } },
    });
    if (existingMem) continue;
    const mappedRole =
      u.role === UserRole.ADMIN
        ? RoleKey.BUSINESS_OWNER
        : u.role === UserRole.RECEPTIONIST
        ? RoleKey.RECEPTIONIST
        : RoleKey.WAITER;
    const mem = await prisma.membership.create({
      data: {
        userId: u.id,
        organizationId,
        roleId: roleMap.get(mappedRole),
        allBranches: mappedRole === RoleKey.BUSINESS_OWNER,
        isActive: true,
      },
    });
    await prisma.membershipBranch.create({
      data: { membershipId: mem.id, branchId },
    });
  }

  if (ownerUserId) {
    await prisma.organization.update({
      where: { id: organizationId },
      data: { ownerId: ownerUserId },
    });
  }

  console.log('[seed] Users & RBAC memberships seeded');
}

async function seedTables(organizationId, branchId) {
  const tables = Array.from({ length: 15 }, (_, index) => {
    const num = index + 1;
    const section = num <= 6 ? 'Main Dining' : num <= 11 ? 'Terrace' : 'Private Lounge';
    const capacity = num <= 4 ? 2 : num <= 11 ? 4 : 6;
    const col = index % 5;
    const row = Math.floor(index / 5);

    return {
      organizationId,
      branchId,
      tableNumber: `T${num}`,
      capacity,
      section,
      positionX: col * 140 + 40,
      positionY: row * 120 + 40,
    };
  });

  for (const table of tables) {
    await prisma.restaurantTable.upsert({
      where: {
        branchId_tableNumber: {
          branchId,
          tableNumber: table.tableNumber,
        },
      },
      update: {},
      create: table,
    });
  }
  console.log('[seed] Restaurant tables T1–T15 seeded');
}

async function seedRooms(organizationId, branchId) {
  const rooms = [
    { roomNumber: '101', floor: 1, category: RoomCategory.STANDARD, capacity: 2, nightlyTariff: '2800.00', description: 'Cozy Standard room with garden view and queen bed.' },
    { roomNumber: '102', floor: 1, category: RoomCategory.STANDARD, capacity: 2, nightlyTariff: '2800.00', description: 'Standard queen room with workspace and high-speed Wi-Fi.' },
    { roomNumber: '103', floor: 1, category: RoomCategory.STANDARD, capacity: 2, nightlyTariff: '2950.00', description: 'Standard twin room ideal for business travelers.' },
    { roomNumber: '104', floor: 1, category: RoomCategory.STANDARD, capacity: 3, nightlyTariff: '3200.00', description: 'Spacious Standard room with extra daybed.' },
    { roomNumber: '201', floor: 2, category: RoomCategory.DELUXE, capacity: 2, nightlyTariff: '4500.00', description: 'Deluxe king room with balcony and artisanal decor.' },
    { roomNumber: '202', floor: 2, category: RoomCategory.DELUXE, capacity: 2, nightlyTariff: '4500.00', description: 'Deluxe king room with courtyard view and rain shower.' },
    { roomNumber: '203', floor: 2, category: RoomCategory.DELUXE, capacity: 3, nightlyTariff: '4900.00', description: 'Corner Deluxe room with lounge seating and coffee bar.' },
    { roomNumber: '204', floor: 2, category: RoomCategory.DELUXE, capacity: 4, nightlyTariff: '5400.00', description: 'Family Deluxe room with two queen beds.' },
    { roomNumber: '301', floor: 3, category: RoomCategory.SUITE, capacity: 3, nightlyTariff: '7800.00', description: 'Signature StayDine Suite with separate living area and soaking tub.' },
    { roomNumber: '302', floor: 3, category: RoomCategory.SUITE, capacity: 4, nightlyTariff: '8500.00', description: 'Grand Terrace Suite with private dining alcove and panoramic view.' },
  ];

  for (const room of rooms) {
    await prisma.room.upsert({
      where: {
        branchId_roomNumber: {
          branchId,
          roomNumber: room.roomNumber,
        },
      },
      update: {},
      create: {
        ...room,
        organizationId,
        branchId,
      },
    });
  }
  console.log('[seed] Rooms seeded');
}

async function seedMenu(organizationId) {
  const categories = [
    {
      name: 'Starters',
      description: 'Light bites and freshly prepared appetizers',
      sortOrder: 1,
      items: [
        { name: 'Crispy Paneer Tikka', description: 'Char-grilled cottage cheese cubes marinated in smoked spices', price: '320.00', isVeg: true },
        { name: 'Herb Garlic Bruschetta', description: 'Toasted sourdough topped with heirloom tomatoes and basil', price: '260.00', isVeg: true },
        { name: 'Spiced Chicken Skewers', description: 'Tender grilled chicken skewers with mint yogurt dip', price: '380.00', isVeg: false },
      ],
    },
    {
      name: 'Main Course',
      description: 'Signature curries, pastas, and comforting classics',
      sortOrder: 2,
      items: [
        { name: 'Dal StayDine', description: 'Slow-simmered black lentils finished with cultured butter and cream', price: '390.00', isVeg: true },
        { name: 'Paneer Butter Masala', description: 'Soft paneer simmered in velvety tomato-cashew gravy', price: '420.00', isVeg: true },
        { name: 'Butter Chicken Classic', description: 'Tandoor-roasted chicken in rich aromatic tomato gravy', price: '490.00', isVeg: false },
        { name: 'Wild Mushroom Risotto', description: 'Creamy arborio rice with truffle oil and aged parmesan', price: '540.00', isVeg: true },
      ],
    },
    {
      name: 'Breads & Rice',
      description: 'Artisanal flatbreads and fragrant biryanis',
      sortOrder: 3,
      items: [
        { name: 'Butter Garlic Naan', description: 'Clay-oven leavened bread brushed with roasted garlic butter', price: '95.00', isVeg: true },
        { name: 'Jeera Basmati Rice', description: 'Fluffy aged basmati rice tempered with cumin seeds', price: '220.00', isVeg: true },
        { name: 'Awadhi Veg Biryani', description: 'Layered fragrant rice with saffron and seasonal vegetables', price: '380.00', isVeg: true },
      ],
    },
    {
      name: 'Beverages',
      description: 'Artisanal coffee, fresh juices, and house coolers',
      sortOrder: 4,
      items: [
        { name: 'Cardamom Masala Chai', description: 'Brewed Assam tea infused with crushed cardamom and ginger', price: '120.00', isVeg: true },
        { name: 'Fresh Lime Soda', description: 'Chilled sparkling citrus refresher (sweet or salted)', price: '140.00', isVeg: true },
        { name: 'Cold Brew Tonic', description: 'Smooth 16-hour cold brew over artisanal tonic water', price: '210.00', isVeg: true },
      ],
    },
    {
      name: 'Desserts',
      description: 'Warm finishes and house-made sweets',
      sortOrder: 5,
      items: [
        { name: 'Warm Gulab Jamun', description: 'Classic saffron-cardamom syrup dumplings', price: '180.00', isVeg: true },
        { name: 'Terracotta Tiramisu', description: 'Espresso-soaked ladyfingers layered with mascarpone cream', price: '290.00', isVeg: true },
      ],
    },
  ];

  for (const cat of categories) {
    const category = await prisma.menuCategory.upsert({
      where: {
        organizationId_name: {
          organizationId,
          name: cat.name,
        },
      },
      update: { description: cat.description, sortOrder: cat.sortOrder },
      create: {
        organizationId,
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
    });

    for (const item of cat.items) {
      const existing = await prisma.menuItem.findFirst({
        where: { organizationId, name: item.name, categoryId: category.id },
      });
      if (!existing) {
        await prisma.menuItem.create({
          data: {
            organizationId,
            categoryId: category.id,
            name: item.name,
            description: item.description,
            price: item.price,
            isVeg: item.isVeg,
          },
        });
      }
    }
  }
  console.log('[seed] Menu categories and items seeded');
}

async function seedConfig(organizationId) {
  const taxes = [
    {
      name: 'Restaurant GST (5%)',
      rate: '5.00',
      appliesTo: 'RESTAURANT',
      isDefault: true,
      description: 'Standard GST applied to dine-in and room-service food orders',
    },
    {
      name: 'Lodging GST (12%)',
      rate: '12.00',
      appliesTo: 'LODGING',
      isDefault: true,
      description: 'Standard GST applied to hotel room tariffs',
    },
  ];

  for (const tax of taxes) {
    await prisma.taxConfiguration.upsert({
      where: { organizationId_name: { organizationId, name: tax.name } },
      update: {},
      create: { ...tax, organizationId },
    });
  }

  const settings = [
    { key: 'business_name', value: 'StayDine Boutique Hotel & Kitchen', description: 'Business name displayed on invoices and headers' },
    { key: 'currency_code', value: 'INR', description: 'ISO currency code' },
    { key: 'currency_symbol', value: '₹', description: 'Currency symbol for UI and invoices' },
    { key: 'invoice_prefix', value: 'SD', description: 'Prefix for generated invoice numbers' },
  ];

  for (const setting of settings) {
    await prisma.appSetting.upsert({
      where: { organizationId_key: { organizationId, key: setting.key } },
      update: {},
      create: { ...setting, organizationId },
    });
  }
  console.log('[seed] Tax configurations and app settings seeded');
}

async function main() {
  const { roleMap, planMap } = await seedRbacAndPlans(prisma);
  console.log('[seed] RBAC roles, permissions, and subscription plans seeded');

  const { organization, branch } = await seedDefaultOrgAndBranch();
  await seedSubscription(organization.id, planMap);
  await seedUsersAndMemberships(organization.id, branch.id, roleMap);
  await seedTables(organization.id, branch.id);
  await seedRooms(organization.id, branch.id);
  await seedMenu(organization.id);
  await seedConfig(organization.id);

  console.log('[seed] StayDine multi-tenant seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('[seed] Failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
