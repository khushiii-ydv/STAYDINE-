-- =============================================================================
-- StayDine Phase 2: Non-Destructive Multi-Tenant Foundation Migration
-- Strategy: EXPAND -> BACKFILL -> TIGHTEN (preserves ALL existing data!)
-- =============================================================================

-- 1. Create new multi-tenant SaaS enums
CREATE TYPE "BusinessType" AS ENUM ('RESTAURANT', 'HOTEL', 'BOTH');
CREATE TYPE "OrganizationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');
CREATE TYPE "RoleKey" AS ENUM ('BUSINESS_OWNER', 'BUSINESS_MANAGER', 'RECEPTIONIST', 'WAITER', 'KITCHEN_STAFF', 'CASHIER');
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');
CREATE TYPE "VerificationTokenType" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');
CREATE TYPE "SubscriptionPlanCode" AS ENUM ('FREE_TRIAL', 'BASIC', 'PROFESSIONAL', 'ENTERPRISE');
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED');

-- 2. Extend users table non-destructively (all new fields nullable or defaulted)
ALTER TABLE "users"
    ADD COLUMN "avatarUrl" TEXT,
    ADD COLUMN "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
    ADD COLUMN "googleId" TEXT,
    ADD COLUMN "isPlatformAdmin" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "lastLoginAt" TIMESTAMP(3),
    ADD COLUMN "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "mfaSecretEnc" TEXT,
    ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    ALTER COLUMN "passwordHash" DROP NOT NULL,
    ALTER COLUMN "role" SET DEFAULT 'WAITER';

-- 3. Create multi-tenant, RBAC, invitation, auth session, and subscription tables
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "businessType" "BusinessType" NOT NULL DEFAULT 'BOTH',
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "status" "OrganizationStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "suspendedAt" TIMESTAMP(3),
    "suspendedReason" TEXT,
    "ownerId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "branches" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "key" "RoleKey" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "role_permissions" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("roleId","permissionId")
);

CREATE TABLE "memberships" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "allBranches" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "membership_branches" (
    "membershipId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "membership_branches_pkey" PRIMARY KEY ("membershipId","branchId")
);

CREATE TABLE "invitations" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "invitedById" TEXT NOT NULL,
    "acceptedById" TEXT,
    "email" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "allBranches" BOOLEAN NOT NULL DEFAULT false,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "invitation_branches" (
    "invitationId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    CONSTRAINT "invitation_branches_pkey" PRIMARY KEY ("invitationId","branchId")
);

CREATE TABLE "auth_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "activeOrganizationId" TEXT,
    "activeBranchId" TEXT,
    "mfaVerified" BOOLEAN NOT NULL DEFAULT false,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "verification_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "VerificationTokenType" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "verification_tokens_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "subscription_plans" (
    "id" TEXT NOT NULL,
    "code" "SubscriptionPlanCode" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "monthlyPrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "maxBranches" INTEGER NOT NULL DEFAULT 1,
    "maxStaff" INTEGER NOT NULL DEFAULT 10,
    "maxTables" INTEGER NOT NULL DEFAULT 25,
    "maxRooms" INTEGER NOT NULL DEFAULT 20,
    "features" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "subscriptions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIALING',
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trialEndsAt" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- 4. EXPAND: Add organizationId and branchId columns as NULLABLE first
ALTER TABLE "app_settings" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "bookings" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "dining_sessions" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "discounts" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "guest_stays" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "guests" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "invoices" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "kitchen_order_tickets" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "menu_categories" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "menu_items" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "payments" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "restaurant_orders" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "restaurant_tables" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "room_charges" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "rooms" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "table_reservations" ADD COLUMN "organizationId" TEXT, ADD COLUMN "branchId" TEXT;
ALTER TABLE "tax_configurations" ADD COLUMN "organizationId" TEXT;

-- 5. BACKFILL: Create default organization & main branch for existing single-tenant records
INSERT INTO "organizations" (
    "id", "name", "slug", "businessType", "email", "phone", "address",
    "status", "approvedAt", "ownerId", "isActive", "createdAt", "updatedAt"
)
VALUES (
    'org_staydine_default',
    COALESCE((SELECT "value" FROM "app_settings" WHERE "key" = 'business_name' LIMIT 1), 'StayDine Boutique Hotel & Kitchen'),
    'staydine-default',
    'BOTH',
    COALESCE((SELECT "email" FROM "users" WHERE "role" = 'ADMIN' ORDER BY "createdAt" ASC LIMIT 1), 'admin@staydine.local'),
    COALESCE((SELECT "value" FROM "app_settings" WHERE "key" = 'business_phone' LIMIT 1), '+91-9000000001'),
    COALESCE((SELECT "value" FROM "app_settings" WHERE "key" = 'business_address' LIMIT 1), 'Main Hospitality Campus'),
    'APPROVED',
    CURRENT_TIMESTAMP,
    (SELECT "id" FROM "users" WHERE "role" = 'ADMIN' ORDER BY "createdAt" ASC LIMIT 1),
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "branches" (
    "id", "organizationId", "name", "code", "phone", "address",
    "isDefault", "isActive", "createdAt", "updatedAt"
)
VALUES (
    'br_staydine_main',
    'org_staydine_default',
    'Main Branch',
    'MAIN',
    COALESCE((SELECT "value" FROM "app_settings" WHERE "key" = 'business_phone' LIMIT 1), '+91-9000000001'),
    COALESCE((SELECT "value" FROM "app_settings" WHERE "key" = 'business_address' LIMIT 1), 'Main Hospitality Campus'),
    true,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO NOTHING;

-- Backfill all existing operational records into default org & main branch
UPDATE "app_settings" SET "organizationId" = 'org_staydine_default' WHERE "organizationId" IS NULL;
UPDATE "discounts" SET "organizationId" = 'org_staydine_default' WHERE "organizationId" IS NULL;
UPDATE "guests" SET "organizationId" = 'org_staydine_default' WHERE "organizationId" IS NULL;
UPDATE "menu_categories" SET "organizationId" = 'org_staydine_default' WHERE "organizationId" IS NULL;
UPDATE "menu_items" SET "organizationId" = 'org_staydine_default' WHERE "organizationId" IS NULL;
UPDATE "tax_configurations" SET "organizationId" = 'org_staydine_default' WHERE "organizationId" IS NULL;

UPDATE "restaurant_tables" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "table_reservations" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "dining_sessions" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "restaurant_orders" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "kitchen_order_tickets" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "rooms" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "bookings" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "guest_stays" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "room_charges" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "invoices" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "payments" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL OR "branchId" IS NULL;
UPDATE "audit_logs" SET "organizationId" = 'org_staydine_default', "branchId" = 'br_staydine_main' WHERE "organizationId" IS NULL;

-- Mark pre-existing seeded users as email-verified so login stays seamless
UPDATE "users" SET "emailVerified" = true, "emailVerifiedAt" = CURRENT_TIMESTAMP WHERE "emailVerified" = false;

-- 6. TIGHTEN: Enforce NOT NULL on tenant-owned columns (audit_logs stays nullable for platform events)
ALTER TABLE "app_settings" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "discounts" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "guests" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "menu_categories" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "menu_items" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "tax_configurations" ALTER COLUMN "organizationId" SET NOT NULL;

ALTER TABLE "bookings" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "dining_sessions" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "guest_stays" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "invoices" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "kitchen_order_tickets" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "payments" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "restaurant_orders" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "restaurant_tables" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "room_charges" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "rooms" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "table_reservations" ALTER COLUMN "organizationId" SET NOT NULL, ALTER COLUMN "branchId" SET NOT NULL;

-- 7. Replace old global unique constraints & indexes with tenant-scoped constraints
DROP INDEX IF EXISTS "app_settings_key_key";
DROP INDEX IF EXISTS "bookings_bookingNumber_key";
DROP INDEX IF EXISTS "bookings_status_checkInDate_idx";
DROP INDEX IF EXISTS "discounts_code_key";
DROP INDEX IF EXISTS "guest_stays_stayNumber_key";
DROP INDEX IF EXISTS "guests_fullName_idx";
DROP INDEX IF EXISTS "guests_idProofType_idProofNumber_key";
DROP INDEX IF EXISTS "guests_phone_idx";
DROP INDEX IF EXISTS "invoices_invoiceNumber_key";
DROP INDEX IF EXISTS "invoices_invoiceType_status_createdAt_idx";
DROP INDEX IF EXISTS "kitchen_order_tickets_idempotencyKey_key";
DROP INDEX IF EXISTS "kitchen_order_tickets_kotNumber_key";
DROP INDEX IF EXISTS "kitchen_order_tickets_status_createdAt_idx";
DROP INDEX IF EXISTS "menu_categories_isActive_sortOrder_idx";
DROP INDEX IF EXISTS "menu_categories_name_key";
DROP INDEX IF EXISTS "menu_items_categoryId_isActive_isAvailable_idx";
DROP INDEX IF EXISTS "menu_items_name_idx";
DROP INDEX IF EXISTS "payments_idempotencyKey_key";
DROP INDEX IF EXISTS "payments_method_paidAt_idx";
DROP INDEX IF EXISTS "payments_paymentNumber_key";
DROP INDEX IF EXISTS "restaurant_orders_idempotencyKey_key";
DROP INDEX IF EXISTS "restaurant_orders_orderNumber_key";
DROP INDEX IF EXISTS "restaurant_tables_status_isActive_idx";
DROP INDEX IF EXISTS "restaurant_tables_tableNumber_key";
DROP INDEX IF EXISTS "rooms_floor_category_status_idx";
DROP INDEX IF EXISTS "rooms_isActive_idx";
DROP INDEX IF EXISTS "rooms_roomNumber_key";
DROP INDEX IF EXISTS "tax_configurations_name_key";

-- New table indexes
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");
CREATE INDEX "organizations_status_businessType_idx" ON "organizations"("status", "businessType");
CREATE INDEX "organizations_email_idx" ON "organizations"("email");
CREATE INDEX "organizations_ownerId_idx" ON "organizations"("ownerId");

CREATE INDEX "branches_organizationId_isActive_idx" ON "branches"("organizationId", "isActive");
CREATE UNIQUE INDEX "branches_organizationId_code_key" ON "branches"("organizationId", "code");

CREATE UNIQUE INDEX "roles_key_key" ON "roles"("key");
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");
CREATE INDEX "permissions_module_idx" ON "permissions"("module");

CREATE INDEX "memberships_organizationId_isActive_idx" ON "memberships"("organizationId", "isActive");
CREATE INDEX "memberships_userId_isActive_idx" ON "memberships"("userId", "isActive");
CREATE INDEX "memberships_roleId_idx" ON "memberships"("roleId");
CREATE UNIQUE INDEX "memberships_userId_organizationId_key" ON "memberships"("userId", "organizationId");
CREATE INDEX "membership_branches_branchId_idx" ON "membership_branches"("branchId");

CREATE UNIQUE INDEX "invitations_tokenHash_key" ON "invitations"("tokenHash");
CREATE INDEX "invitations_organizationId_status_idx" ON "invitations"("organizationId", "status");
CREATE INDEX "invitations_email_status_idx" ON "invitations"("email", "status");
CREATE INDEX "invitation_branches_branchId_idx" ON "invitation_branches"("branchId");

CREATE UNIQUE INDEX "auth_sessions_tokenHash_key" ON "auth_sessions"("tokenHash");
CREATE INDEX "auth_sessions_userId_revokedAt_idx" ON "auth_sessions"("userId", "revokedAt");
CREATE INDEX "auth_sessions_expiresAt_idx" ON "auth_sessions"("expiresAt");

CREATE UNIQUE INDEX "verification_tokens_tokenHash_key" ON "verification_tokens"("tokenHash");
CREATE INDEX "verification_tokens_userId_type_idx" ON "verification_tokens"("userId", "type");
CREATE INDEX "verification_tokens_expiresAt_idx" ON "verification_tokens"("expiresAt");

CREATE UNIQUE INDEX "subscription_plans_code_key" ON "subscription_plans"("code");
CREATE INDEX "subscriptions_organizationId_status_idx" ON "subscriptions"("organizationId", "status");
CREATE INDEX "subscriptions_planId_idx" ON "subscriptions"("planId");

CREATE UNIQUE INDEX "users_googleId_key" ON "users"("googleId");
CREATE INDEX "users_isPlatformAdmin_isActive_idx" ON "users"("isPlatformAdmin", "isActive");

-- Tenant-scoped unique & query indexes on existing models
CREATE INDEX "app_settings_organizationId_idx" ON "app_settings"("organizationId");
CREATE UNIQUE INDEX "app_settings_organizationId_key_key" ON "app_settings"("organizationId", "key");

CREATE INDEX "audit_logs_organizationId_createdAt_idx" ON "audit_logs"("organizationId", "createdAt");

CREATE INDEX "bookings_organizationId_branchId_status_checkInDate_idx" ON "bookings"("organizationId", "branchId", "status", "checkInDate");
CREATE UNIQUE INDEX "bookings_organizationId_bookingNumber_key" ON "bookings"("organizationId", "bookingNumber");

CREATE INDEX "dining_sessions_organizationId_branchId_status_idx" ON "dining_sessions"("organizationId", "branchId", "status");

CREATE INDEX "discounts_organizationId_isActive_idx" ON "discounts"("organizationId", "isActive");
CREATE UNIQUE INDEX "discounts_organizationId_code_key" ON "discounts"("organizationId", "code");

CREATE INDEX "guest_stays_organizationId_branchId_status_idx" ON "guest_stays"("organizationId", "branchId", "status");
CREATE UNIQUE INDEX "guest_stays_organizationId_stayNumber_key" ON "guest_stays"("organizationId", "stayNumber");

CREATE INDEX "guests_organizationId_phone_idx" ON "guests"("organizationId", "phone");
CREATE INDEX "guests_organizationId_fullName_idx" ON "guests"("organizationId", "fullName");
CREATE UNIQUE INDEX "guests_organizationId_idProofType_idProofNumber_key" ON "guests"("organizationId", "idProofType", "idProofNumber");

CREATE INDEX "invoices_organizationId_branchId_invoiceType_status_created_idx" ON "invoices"("organizationId", "branchId", "invoiceType", "status", "createdAt");
CREATE UNIQUE INDEX "invoices_organizationId_invoiceNumber_key" ON "invoices"("organizationId", "invoiceNumber");

CREATE INDEX "kitchen_order_tickets_organizationId_branchId_status_create_idx" ON "kitchen_order_tickets"("organizationId", "branchId", "status", "createdAt");
CREATE UNIQUE INDEX "kitchen_order_tickets_organizationId_kotNumber_key" ON "kitchen_order_tickets"("organizationId", "kotNumber");
CREATE UNIQUE INDEX "kitchen_order_tickets_organizationId_idempotencyKey_key" ON "kitchen_order_tickets"("organizationId", "idempotencyKey");

CREATE INDEX "menu_categories_organizationId_isActive_sortOrder_idx" ON "menu_categories"("organizationId", "isActive", "sortOrder");
CREATE UNIQUE INDEX "menu_categories_organizationId_name_key" ON "menu_categories"("organizationId", "name");

CREATE INDEX "menu_items_organizationId_categoryId_isActive_isAvailable_idx" ON "menu_items"("organizationId", "categoryId", "isActive", "isAvailable");
CREATE INDEX "menu_items_organizationId_name_idx" ON "menu_items"("organizationId", "name");

CREATE INDEX "payments_organizationId_branchId_method_paidAt_idx" ON "payments"("organizationId", "branchId", "method", "paidAt");
CREATE UNIQUE INDEX "payments_organizationId_paymentNumber_key" ON "payments"("organizationId", "paymentNumber");
CREATE UNIQUE INDEX "payments_organizationId_idempotencyKey_key" ON "payments"("organizationId", "idempotencyKey");

CREATE INDEX "restaurant_orders_organizationId_branchId_status_idx" ON "restaurant_orders"("organizationId", "branchId", "status");
CREATE UNIQUE INDEX "restaurant_orders_organizationId_orderNumber_key" ON "restaurant_orders"("organizationId", "orderNumber");
CREATE UNIQUE INDEX "restaurant_orders_organizationId_idempotencyKey_key" ON "restaurant_orders"("organizationId", "idempotencyKey");

CREATE INDEX "restaurant_tables_organizationId_branchId_status_isActive_idx" ON "restaurant_tables"("organizationId", "branchId", "status", "isActive");
CREATE UNIQUE INDEX "restaurant_tables_branchId_tableNumber_key" ON "restaurant_tables"("branchId", "tableNumber");

CREATE INDEX "room_charges_organizationId_branchId_idx" ON "room_charges"("organizationId", "branchId");

CREATE INDEX "rooms_organizationId_branchId_floor_category_status_idx" ON "rooms"("organizationId", "branchId", "floor", "category", "status");
CREATE INDEX "rooms_organizationId_isActive_idx" ON "rooms"("organizationId", "isActive");
CREATE UNIQUE INDEX "rooms_branchId_roomNumber_key" ON "rooms"("branchId", "roomNumber");

CREATE INDEX "table_reservations_organizationId_branchId_status_idx" ON "table_reservations"("organizationId", "branchId", "status");

CREATE INDEX "tax_configurations_organizationId_appliesTo_isActive_idx" ON "tax_configurations"("organizationId", "appliesTo", "isActive");
CREATE UNIQUE INDEX "tax_configurations_organizationId_name_key" ON "tax_configurations"("organizationId", "name");

-- 8. Foreign Keys
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "branches" ADD CONSTRAINT "branches_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "membership_branches" ADD CONSTRAINT "membership_branches_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "membership_branches" ADD CONSTRAINT "membership_branches_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_acceptedById_fkey" FOREIGN KEY ("acceptedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "invitation_branches" ADD CONSTRAINT "invitation_branches_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invitation_branches" ADD CONSTRAINT "invitation_branches_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_activeOrganizationId_fkey" FOREIGN KEY ("activeOrganizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_activeBranchId_fkey" FOREIGN KEY ("activeBranchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "verification_tokens" ADD CONSTRAINT "verification_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "restaurant_tables" ADD CONSTRAINT "restaurant_tables_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "restaurant_tables" ADD CONSTRAINT "restaurant_tables_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "table_reservations" ADD CONSTRAINT "table_reservations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "table_reservations" ADD CONSTRAINT "table_reservations_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "dining_sessions" ADD CONSTRAINT "dining_sessions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "dining_sessions" ADD CONSTRAINT "dining_sessions_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "restaurant_orders" ADD CONSTRAINT "restaurant_orders_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "restaurant_orders" ADD CONSTRAINT "restaurant_orders_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "kitchen_order_tickets" ADD CONSTRAINT "kitchen_order_tickets_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "kitchen_order_tickets" ADD CONSTRAINT "kitchen_order_tickets_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guests" ADD CONSTRAINT "guests_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_stays" ADD CONSTRAINT "guest_stays_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_stays" ADD CONSTRAINT "guest_stays_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "room_charges" ADD CONSTRAINT "room_charges_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "room_charges" ADD CONSTRAINT "room_charges_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tax_configurations" ADD CONSTRAINT "tax_configurations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "discounts" ADD CONSTRAINT "discounts_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "app_settings" ADD CONSTRAINT "app_settings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
