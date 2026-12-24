import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient, UserRole } from '@prisma/client';

dotenv.config();

const prisma = new PrismaClient();

/**
 * CLI-only provisioning script for Platform Super Admin accounts.
 * There is intentionally NO public Super Admin registration endpoint.
 *
 * Usage:
 *   Set SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD in server/.env
 *   Run: node prisma/provisionSuperAdmin.js
 */
async function main() {
  const email = (process.env.SEED_SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD || '';
  const fullName = process.env.SEED_SUPER_ADMIN_NAME || 'StayDine Platform Super Admin';

  if (!email || !password) {
    console.error(
      '[super-admin] Please set SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD in server/.env before running this script.'
    );
    process.exit(1);
  }

  if (password.length < 10) {
    console.error('[super-admin] Password must be at least 10 characters long.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      isPlatformAdmin: true,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      isActive: true,
    },
    create: {
      fullName,
      email,
      passwordHash,
      role: UserRole.ADMIN,
      isPlatformAdmin: true,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      isActive: true,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      isPlatformAdmin: true,
      mfaEnabled: true,
    },
  });

  console.log('[super-admin] Provisioned Platform Super Admin:', user);
  console.log('[super-admin] Note: Enable MFA on first sign-in in Phase 3+.');
}

main()
  .catch((error) => {
    console.error('[super-admin] Failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
