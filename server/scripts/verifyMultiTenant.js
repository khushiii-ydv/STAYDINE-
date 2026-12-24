/**
 * StayDine Multi-Tenant SaaS — Comprehensive Phase 8 Verification Suite
 *
 * Runs end-to-end tests against the live PostgreSQL database using an ephemeral
 * HTTP + Socket.IO server and cleans up ALL test records in `finally`.
 *
 * Usage:
 *   cd server && node scripts/verifyMultiTenant.js
 */
import http from 'http';
import assert from 'assert/strict';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { io as ioClient } from '../../client/node_modules/socket.io-client/build/esm/index.js';
import app from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { emitEvent, initSocket } from '../src/config/socket.js';
import { hashToken as hashOpaqueToken } from '../src/utils/tokens.js';

const stamp = Date.now();
const server = http.createServer(app);
initSocket(server);
await new Promise((resolve) => server.listen(0, resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

// Local RFC 6238 generator so MFA setup + login challenge can be tested live
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const base32Decode = (input) => {
  const clean = String(input || '').toUpperCase().replace(/=+$/g, '').replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
};
const totpNow = (secret) => {
  const key = base32Decode(secret);
  const counter = Math.floor(Date.now() / 30000);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
};

const parseCookies = (res) => {
  const arr = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const jar = {};
  for (const raw of arr) {
    const [pair] = raw.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) jar[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
  }
  return jar;
};

const api = async (path, { method = 'GET', body, cookies = {}, extraHeaders = {} } = {}) => {
  const cookieHeader = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (cookieHeader) headers.Cookie = cookieHeader;
  if (cookies.staydine_csrf && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-CSRF-Token'] = cookies.staydine_csrf;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, cookies: { ...cookies, ...parseCookies(res) } };
};

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
};

const createdOrgIds = [];
const createdUserIds = [];

// Capture baseline row counts so we confirm zero residual pollution
const baselineCounts = {
  organizations: await prisma.organization.count(),
  users: await prisma.user.count(),
  tables: await prisma.restaurantTable.count(),
  rooms: await prisma.room.count(),
  bookings: await prisma.booking.count(),
  invoices: await prisma.invoice.count(),
};

try {
  console.log('=== StayDine Phase 8 Multi-Tenant Verification Suite ===');

  const roles = await prisma.role.findMany();
  const roleByKey = Object.fromEntries(roles.map((r) => [r.key, r]));
  for (const key of ['BUSINESS_OWNER', 'BUSINESS_MANAGER', 'RECEPTIONIST', 'WAITER', 'KITCHEN_STAFF', 'CASHIER']) {
    assert.ok(roleByKey[key], `Missing seeded role: ${key}`);
  }

  const superEmail = `p8-super-${stamp}@test.local`;
  const superPw = 'SuperPass@12345';
  const superUser = await prisma.user.create({
    data: {
      fullName: 'Phase 8 Super Admin',
      email: superEmail,
      passwordHash: await bcrypt.hash(superPw, 10),
      role: 'ADMIN',
      isPlatformAdmin: true,
      emailVerified: true,
      isActive: true,
    },
  });
  createdUserIds.push(superUser.id);

  // -------------------------------------------------------------------------
  // 1. Public Business Registration, Approval, Email Verify, Password Reset, MFA
  // -------------------------------------------------------------------------
  const ownerAEmail = `p8-owner-a-${stamp}@test.local`;
  const ownerBEmail = `p8-owner-b-${stamp}@test.local`;
  const pw = 'StrongPass@123';
  let orgAId = null;
  let orgBId = null;
  let ownerAId = null;
  let cookiesA = {};
  let cookiesB = {};
  let cookiesSuper = {};

  await test('Public registration creates PENDING org + owner + verification token', async () => {
    const regA = await api('/api/public/register-business', {
      method: 'POST',
      body: {
        ownerFullName: 'Alpha Owner',
        businessName: `P8 Alpha Hotel ${stamp}`,
        businessType: 'BOTH',
        businessEmail: ownerAEmail,
        phone: '9876500001',
        address: '101 Alpha Boulevard, Mumbai',
        password: pw,
        confirmPassword: pw,
      },
    });
    assert.equal(regA.status, 201, JSON.stringify(regA.json));
    orgAId = regA.json.data.organization.id;
    ownerAId = regA.json.data.owner.id;
    createdOrgIds.push(orgAId);
    createdUserIds.push(ownerAId);
    assert.equal(regA.json.data.organization.status, 'PENDING');
    const loginA = await api('/api/auth/login', {
      method: 'POST',
      body: { email: ownerAEmail, password: pw },
    });
    assert.equal(loginA.status, 200);
    cookiesA = loginA.cookies;

    const dup = await api('/api/public/register-business', {
      method: 'POST',
      body: {
        ownerFullName: 'Dup',
        businessName: 'Dup Hotel',
        businessType: 'HOTEL',
        businessEmail: ownerAEmail,
        phone: '9876500009',
        address: 'Dup Street',
        password: pw,
        confirmPassword: pw,
      },
    });
    assert.equal(dup.status, 409);
  });

  await test('PENDING org cannot access operational routes until approved', async () => {
    const blocked = await api('/api/tables', { cookies: cookiesA });
    assert.equal(blocked.status, 403);
    const statusRes = await api('/api/public/registration-status', { cookies: cookiesA });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.json.data.currentOrganization.status, 'PENDING');
  });

  await test('Non-super-admin is blocked from /api/platform routes', async () => {
    const res = await api('/api/platform/overview', { cookies: cookiesA });
    assert.equal(res.status, 403);
  });

  await test('Email verification token flow marks user verified', async () => {
    const rawTok = crypto.randomBytes(24).toString('hex');
    await prisma.verificationToken.create({
      data: {
        userId: ownerAId,
        type: 'EMAIL_VERIFICATION',
        tokenHash: hashOpaqueToken(rawTok),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const res = await api('/api/auth/verify-email', { method: 'POST', body: { token: rawTok } });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    const refreshed = await prisma.user.findUnique({ where: { id: ownerAId } });
    assert.equal(refreshed.emailVerified, true);
  });

  await test('Super Admin approves Org A and manually onboards + approves Org B', async () => {
    const loginS = await api('/api/auth/login', {
      method: 'POST',
      body: { email: superEmail, password: superPw },
    });
    assert.equal(loginS.status, 200);
    cookiesSuper = loginS.cookies;

    const approveA = await api(`/api/platform/organizations/${orgAId}/approve`, {
      method: 'PATCH',
      cookies: cookiesSuper,
    });
    assert.equal(approveA.status, 200);
    assert.equal(approveA.json.data.organization.status, 'APPROVED');

    const regB = await api('/api/public/register-business', {
      method: 'POST',
      body: {
        ownerFullName: 'Beta Owner',
        businessName: `P8 Beta Resort ${stamp}`,
        businessType: 'BOTH',
        businessEmail: ownerBEmail,
        phone: '9876500002',
        address: '202 Beta Avenue, Goa',
        password: pw,
        confirmPassword: pw,
      },
    });
    assert.equal(regB.status, 201);
    orgBId = regB.json.data.organization.id;
    createdOrgIds.push(orgBId);
    createdUserIds.push(regB.json.data.owner.id);

    const approveB = await api(`/api/platform/organizations/${orgBId}/approve`, {
      method: 'PATCH',
      cookies: cookiesSuper,
    });
    assert.equal(approveB.status, 200);

    const loginB = await api('/api/auth/login', {
      method: 'POST',
      body: { email: ownerBEmail, password: pw },
    });
    assert.equal(loginB.status, 200);
    cookiesB = loginB.cookies;

    const overview = await api('/api/platform/overview', { cookies: cookiesSuper });
    assert.equal(overview.status, 200);
    const logs = await api('/api/platform/audit-logs', { cookies: cookiesSuper });
    assert.equal(logs.status, 200);
    assert.ok(logs.json.data.logs.length > 0);
  });

  await test('Password reset, change password, MFA setup & challenge, and Google OAuth guard', async () => {
    // Forgot password anti-enumeration
    const forgotUnknown = await api('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: `nobody-${stamp}@test.local` },
    });
    assert.equal(forgotUnknown.status, 200);

    // Reset password using valid hashed token
    const rawReset = crypto.randomBytes(24).toString('hex');
    await prisma.verificationToken.create({
      data: {
        userId: ownerAId,
        type: 'PASSWORD_RESET',
        tokenHash: hashOpaqueToken(rawReset),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });
    const newPw = 'UpdatedPass@456';
    const resetRes = await api('/api/auth/reset-password', {
      method: 'POST',
      body: { token: rawReset, newPassword: newPw, confirmPassword: newPw },
    });
    assert.equal(resetRes.status, 200, JSON.stringify(resetRes.json));

    // Re-login with new password
    const relogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: ownerAEmail, password: newPw },
    });
    assert.equal(relogin.status, 200);
    cookiesA = relogin.cookies;

    // Change password back
    const chg = await api('/api/auth/change-password', {
      method: 'POST',
      cookies: cookiesA,
      body: { currentPassword: newPw, newPassword: pw, confirmPassword: pw },
    });
    assert.equal(chg.status, 200, JSON.stringify(chg.json));

    // MFA setup + verify-setup + login challenge on Super Admin
    const setup = await api('/api/auth/mfa/setup', { method: 'POST', cookies: cookiesSuper });
    assert.equal(setup.status, 200, JSON.stringify(setup.json));
    const secret = setup.json.data.secret;
    const ver = await api('/api/auth/mfa/verify-setup', {
      method: 'POST',
      cookies: cookiesSuper,
      body: { code: totpNow(secret) },
    });
    assert.equal(ver.status, 200, JSON.stringify(ver.json));

    const mfaLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: superEmail, password: superPw },
    });
    assert.equal(mfaLogin.status, 200);
    assert.equal(mfaLogin.json.data.mfaRequired, true);
    const challenge = await api('/api/auth/mfa/challenge', {
      method: 'POST',
      body: { mfaChallengeToken: mfaLogin.json.data.mfaChallengeToken, code: totpNow(secret) },
    });
    assert.equal(challenge.status, 200, JSON.stringify(challenge.json));
    cookiesSuper = challenge.cookies;

    // Google OAuth fails closed (503 unconfigured or 401 invalid token)
    const gRes = await api('/api/auth/google', {
      method: 'POST',
      body: { idToken: 'invalid-google-id-token-value' },
    });
    assert.ok([401, 503].includes(gRes.status), `Unexpected Google status: ${gRes.status}`);

    // Re-authenticate Owner A after change-password (tokenVersion rotated)
    cookiesA = (await api('/api/auth/login', { method: 'POST', body: { email: ownerAEmail, password: pw } })).cookies;
  });

  // -------------------------------------------------------------------------
  // 2. Branches & Staff Invitations (create, preview, accept, revoke, expired)
  // -------------------------------------------------------------------------
  const branchA1 = await prisma.branch.findFirst({ where: { organizationId: orgAId, isDefault: true } });
  let branchA2Id = null;

  await test('Owner creates second branch (after plan upgrade) & tests invitation lifecycle (accept/revoke/expire)', async () => {
    // Free Trial allows 1 branch -> 2nd branch blocked (403)
    const blockedBr = await api('/api/branches', {
      method: 'POST',
      cookies: cookiesA,
      body: { name: 'Alpha Rooftop', code: 'ROOF' },
    });
    assert.equal(blockedBr.status, 403);

    // Super Admin upgrades Org A to PROFESSIONAL
    const upgrade = await api(`/api/platform/subscriptions/${orgAId}`, {
      method: 'PUT',
      cookies: cookiesSuper,
      body: { planCode: 'PROFESSIONAL', status: 'ACTIVE' },
    });
    assert.equal(upgrade.status, 200, JSON.stringify(upgrade.json));

    const brRes = await api('/api/branches', {
      method: 'POST',
      cookies: cookiesA,
      body: { name: 'Alpha Rooftop', code: 'ROOF' },
    });
    assert.equal(brRes.status, 201, JSON.stringify(brRes.json));
    branchA2Id = brRes.json.data.branch.id;

    // Revoked invitation
    const invRev = await api('/api/staff/invite', {
      method: 'POST',
      cookies: cookiesA,
      body: { fullName: 'Revoked Staff', email: `rev-${stamp}@test.local`, roleKey: 'WAITER', allBranches: true },
    });
    assert.equal(invRev.status, 201, JSON.stringify(invRev.json));
    assert.equal(invRev.json.data.invitation.tokenHash, undefined);
    const revokeRes = await api(`/api/staff/invitations/${invRev.json.data.invitation.id}/revoke`, {
      method: 'PATCH',
      cookies: cookiesA,
    });
    assert.equal(revokeRes.status, 200);

    // Expired invitation rejected on preview/accept
    const rawExp = crypto.randomBytes(24).toString('hex');
    await prisma.invitation.create({
      data: {
        organizationId: orgAId,
        roleId: roleByKey.WAITER.id,
        invitedById: ownerAId,
        email: `exp-${stamp}@test.local`,
        fullName: 'Expired Staff',
        tokenHash: hashOpaqueToken(rawExp),
        allBranches: true,
        status: 'PENDING',
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const expPreview = await api(`/api/invitations/preview?token=${rawExp}`);
    assert.ok([400, 410].includes(expPreview.status), `Expected 400/410, got ${expPreview.status}`);

    // Real accept flow using known tokenHash replacement
    const invOk = await api('/api/staff/invite', {
      method: 'POST',
      cookies: cookiesA,
      body: {
        fullName: 'Invited Waiter',
        email: `inv-waiter-${stamp}@test.local`,
        roleKey: 'WAITER',
        allBranches: false,
        branchIds: [branchA1.id],
      },
    });
    assert.equal(invOk.status, 201);
    const rawOk = crypto.randomBytes(24).toString('hex');
    await prisma.invitation.update({
      where: { id: invOk.json.data.invitation.id },
      data: { tokenHash: hashOpaqueToken(rawOk) },
    });
    const preview = await api(`/api/invitations/preview?token=${rawOk}`);
    assert.equal(preview.status, 200);
    const accepted = await api('/api/invitations/accept', {
      method: 'POST',
      body: { token: rawOk, password: pw },
    });
    assert.equal(accepted.status, 201, JSON.stringify(accepted.json));
    if (accepted.json.data?.user?.id) {
      createdUserIds.push(accepted.json.data.user.id);
    }
    const acceptedEmailUser = await prisma.user.findUnique({ where: { email: `inv-waiter-${stamp}@test.local` } });
    if (acceptedEmailUser && !createdUserIds.includes(acceptedEmailUser.id)) {
      createdUserIds.push(acceptedEmailUser.id);
    }
    // Single-use: second accept fails
    const reused = await api('/api/invitations/accept', {
      method: 'POST',
      body: { token: rawOk, password: pw },
    });
    assert.ok([400, 409, 410].includes(reused.status));
  });

  // -------------------------------------------------------------------------
  // 3. RBAC Matrix Across All 6 Tenant Roles + Branch Isolation
  // -------------------------------------------------------------------------
  const createEmployeeCookies = async (roleKey, label, allBranches = false, branchIds = [branchA1.id]) => {
    const email = `p8-${label}-${stamp}@test.local`;
    const res = await api('/api/staff', {
      method: 'POST',
      cookies: cookiesA,
      body: { fullName: `Staff ${label}`, email, roleKey, allBranches, branchIds, password: pw },
    });
    assert.equal(res.status, 201, `Failed to create ${roleKey}: ${JSON.stringify(res.json)}`);
    createdUserIds.push(res.json.data.user.id);
    const login = await api('/api/auth/login', { method: 'POST', body: { email, password: pw } });
    assert.equal(login.status, 200);
    return login.cookies;
  };

  let cookiesManager, cookiesReception, cookiesWaiter, cookiesKitchen, cookiesCashier;

  await test('RBAC enforced across Manager, Receptionist, Waiter, Kitchen Staff & Cashier', async () => {
    cookiesManager = await createEmployeeCookies('BUSINESS_MANAGER', 'mgr', true, []);
    cookiesReception = await createEmployeeCookies('RECEPTIONIST', 'rec', false, [branchA1.id]);
    cookiesWaiter = await createEmployeeCookies('WAITER', 'wtr', false, [branchA1.id]);
    cookiesKitchen = await createEmployeeCookies('KITCHEN_STAFF', 'kit', false, [branchA1.id]);
    cookiesCashier = await createEmployeeCookies('CASHIER', 'csh', false, [branchA1.id]);

    // Manager: allowed reports & menu, blocked from org settings & platform
    assert.equal((await api('/api/reports/revenue', { cookies: cookiesManager })).status, 200);
    assert.equal((await api('/api/settings/app', { method: 'PUT', cookies: cookiesManager, body: { business_name: 'No' } })).status, 403);
    assert.equal((await api('/api/platform/overview', { cookies: cookiesManager })).status, 403);

    // Receptionist: allowed rooms/bookings/guests, blocked from menu create & room configure
    assert.equal((await api('/api/rooms', { cookies: cookiesReception })).status, 200);
    assert.equal((await api('/api/guests', { cookies: cookiesReception })).status, 200);
    assert.equal((await api('/api/menu/categories', { method: 'POST', cookies: cookiesReception, body: { name: 'Nope' } })).status, 403);
    assert.equal((await api('/api/rooms', { method: 'POST', cookies: cookiesReception, body: { roomNumber: '999', floor: 9, category: 'STANDARD', capacity: 2, nightlyTariff: 1000 } })).status, 403);

    // Waiter: allowed tables/orders, blocked from guests/reports/table configure/branch A2 switch
    assert.equal((await api('/api/tables', { cookies: cookiesWaiter })).status, 200);
    assert.equal((await api('/api/guests', { cookies: cookiesWaiter })).status, 403);
    assert.equal((await api('/api/reports/revenue', { cookies: cookiesWaiter })).status, 403);
    assert.equal((await api('/api/auth/switch-context', { method: 'POST', cookies: cookiesWaiter, body: { branchId: branchA2Id } })).status, 403);

    // Kitchen Staff: allowed KOT read, blocked from orders create, billing, rooms
    assert.equal((await api('/api/kot', { cookies: cookiesKitchen })).status, 200);
    assert.equal((await api('/api/billing/restaurant/sessions', { cookies: cookiesKitchen })).status, 403);
    assert.equal((await api('/api/rooms', { cookies: cookiesKitchen })).status, 403);

    // Cashier: allowed invoices/payments/reports, blocked from KOT update & room configure
    assert.equal((await api('/api/invoices', { cookies: cookiesCashier })).status, 200);
    assert.equal((await api('/api/payments', { cookies: cookiesCashier })).status, 200);
    assert.equal((await api('/api/reports/revenue', { cookies: cookiesCashier })).status, 200);
    assert.equal((await api('/api/kot/fake/status', { method: 'PATCH', cookies: cookiesCashier, body: { status: 'READY' } })).status, 403);
    assert.equal((await api('/api/rooms', { method: 'POST', cookies: cookiesCashier, body: { roomNumber: '998', floor: 9, category: 'STANDARD', capacity: 2, nightlyTariff: 1000 } })).status, 403);
  });

  // -------------------------------------------------------------------------
  // 4. Full Restaurant Regression + Cross-Tenant Isolation + Socket.IO
  // -------------------------------------------------------------------------
  let itemId = null;

  await test('Restaurant flow: T1 open -> order -> KOT -> KDS -> invoice -> pay -> NEEDS_CLEANING -> AVAILABLE', async () => {
    // Same table number T1 & category allowed in both orgs
    const tA = await api('/api/tables', { method: 'POST', cookies: cookiesA, body: { tableNumber: 'T1', capacity: 4, section: 'Main' } });
    const tB = await api('/api/tables', { method: 'POST', cookies: cookiesB, body: { tableNumber: 'T1', capacity: 4, section: 'Main' } });
    assert.equal(tA.status, 201);
    assert.equal(tB.status, 201);
    const tableAId = tA.json.data.table.id;
    const tableBId = tB.json.data.table.id;

    // Manipulating organizationId in body cannot touch Org B
    const spoofed = await api(`/api/tables/${tableBId}`, {
      cookies: cookiesA,
      extraHeaders: { 'X-Organization-Id': orgBId },
    });
    assert.equal(spoofed.status, 404);

    const catA = await api('/api/menu/categories', { method: 'POST', cookies: cookiesA, body: { name: 'Mains' } });
    assert.equal(catA.status, 201);
    const itemRes = await api('/api/menu', {
      method: 'POST',
      cookies: cookiesA,
      body: { categoryId: catA.json.data.category.id, name: 'Butter Paneer', price: 300 },
    });
    assert.equal(itemRes.status, 201);
    itemId = itemRes.json.data.item.id;

    const sess = await api(`/api/tables/${tableAId}/open-session`, {
      method: 'POST',
      cookies: cookiesWaiter,
      body: { guestCount: 2 },
    });
    assert.equal(sess.status, 201);
    const sessionId = sess.json.data.session.id;

    const orderKey = `p8-ord-${stamp}`;
    const ord = await api('/api/orders', {
      method: 'POST',
      cookies: cookiesWaiter,
      body: {
        type: 'DINE_IN',
        diningSessionId: sessionId,
        idempotencyKey: orderKey,
        items: [{ menuItemId: itemId, quantity: 2 }], // ₹600
      },
    });
    assert.equal(ord.status, 201);

    const kot = await api('/api/kot', {
      method: 'POST',
      cookies: cookiesWaiter,
      body: { orderId: ord.json.data.order.id, idempotencyKey: `p8-kot-${stamp}` },
    });
    assert.equal(kot.status, 201);
    const kotId = kot.json.data.kot.id;

    for (const nextStatus of ['PREPARING', 'READY', 'SERVED']) {
      const upd = await api(`/api/kot/${kotId}/status`, {
        method: 'PATCH',
        cookies: cookiesKitchen,
        body: { status: nextStatus },
      });
      assert.equal(upd.status, 200);
    }

    const inv = await api(`/api/billing/restaurant/${sessionId}`, {
      method: 'POST',
      cookies: cookiesCashier,
      body: { billedToName: 'Dine Guest' },
    });
    assert.equal(inv.status, 201);
    const invoiceId = inv.json.data.invoice.id;
    const totalAmt = Number(inv.json.data.invoice.totalAmount);

    const pay = await api('/api/payments', {
      method: 'POST',
      cookies: cookiesCashier,
      body: { invoiceId, amount: totalAmt, method: 'CARD', idempotencyKey: `p8-pay-${stamp}` },
    });
    assert.equal(pay.status, 201);

    // Table MUST be NEEDS_CLEANING after settlement (not AVAILABLE)
    assert.equal((await api(`/api/tables/${tableAId}`, { cookies: cookiesWaiter })).json.data.table.status, 'NEEDS_CLEANING');
    const clean = await api(`/api/tables/${tableAId}/status`, {
      method: 'PATCH',
      cookies: cookiesWaiter,
      body: { status: 'AVAILABLE' },
    });
    assert.equal(clean.status, 200);
  });

  // -------------------------------------------------------------------------
  // 5. Full Hotel Regression + Consolidated Billing + No Double-Counting
  // -------------------------------------------------------------------------
  await test('Hotel flow: booking overlap block, back-to-back allowed, room service KOT, consolidated checkout & non-double-counted revenue', async () => {
    const today = new Date();
    const fmt = (offsetDays) => {
      const d = new Date(today.getTime() + offsetDays * 86400000);
      return d.toISOString().slice(0, 10);
    };

    const guest = await api('/api/guests', {
      method: 'POST',
      cookies: cookiesReception,
      body: {
        fullName: 'Lodging Guest',
        phone: '9123456789',
        idProofType: 'PASSPORT',
        idProofNumber: `P8-${stamp}`,
      },
    });
    assert.equal(guest.status, 201);
    const guestId = guest.json.data.guest.id;

    const room = await api('/api/rooms', {
      method: 'POST',
      cookies: cookiesA,
      body: { roomNumber: '101', floor: 1, category: 'DELUXE', capacity: 2, nightlyTariff: 2000 },
    });
    assert.equal(room.status, 201);
    const roomId = room.json.data.room.id;

    // Booking 1: today -> +2 nights
    const b1 = await api('/api/bookings', {
      method: 'POST',
      cookies: cookiesReception,
      body: {
        guestId,
        roomId,
        requestedCategory: 'DELUXE',
        checkInDate: fmt(0),
        checkOutDate: fmt(2),
        numberOfGuests: 2,
      },
    });
    assert.equal(b1.status, 201, JSON.stringify(b1.json));

    // Overlapping booking (+1 -> +3) MUST be blocked (409)
    const overlap = await api('/api/bookings', {
      method: 'POST',
      cookies: cookiesReception,
      body: {
        guestId,
        roomId,
        requestedCategory: 'DELUXE',
        checkInDate: fmt(1),
        checkOutDate: fmt(3),
        numberOfGuests: 2,
      },
    });
    assert.equal(overlap.status, 409);

    // Back-to-back booking (+2 -> +4) MUST succeed (201)
    const backToBack = await api('/api/bookings', {
      method: 'POST',
      cookies: cookiesReception,
      body: {
        guestId,
        roomId,
        requestedCategory: 'DELUXE',
        checkInDate: fmt(2),
        checkOutDate: fmt(4),
        numberOfGuests: 2,
      },
    });
    assert.equal(backToBack.status, 201, JSON.stringify(backToBack.json));

    // Check-in booking 1
    const checkIn = await api(`/api/stays/${b1.json.data.booking.id}/check-in`, {
      method: 'POST',
      cookies: cookiesReception,
      body: { roomId, expectedCheckOutDate: fmt(2), numberOfGuests: 2 },
    });
    assert.equal(checkIn.status, 201, JSON.stringify(checkIn.json));
    const stayId = checkIn.json.data.stay.id;

    // Room-service order (₹300) linked strictly to GuestStay ID + auto KOT
    const rs = await api('/api/room-service/orders', {
      method: 'POST',
      cookies: cookiesWaiter,
      body: {
        guestStayId: stayId,
        items: [{ menuItemId: itemId, quantity: 1 }],
        sendToKitchen: true,
      },
    });
    assert.equal(rs.status, 201, JSON.stringify(rs.json));
    const rsKotId = rs.json.data.kot.id;

    // Extra room charge (₹500)
    const chg = await api(`/api/stays/${stayId}/charges`, {
      method: 'POST',
      cookies: cookiesReception,
      body: { category: 'LAUNDRY', description: 'Express pressing', quantity: 1, unitPrice: 500 },
    });
    assert.equal(chg.status, 201, JSON.stringify(chg.json));

    // Serve room-service KOT so checkout isn't blocked
    for (const s of ['PREPARING', 'READY', 'SERVED']) {
      assert.equal((await api(`/api/kot/${rsKotId}/status`, { method: 'PATCH', cookies: cookiesKitchen, body: { status: s } })).status, 200);
    }

    // Preview consolidated bill: 2 nights * 2000 (4000) + RS (300) + Laundry (500) = 4800 subtotal
    const prev = await api(`/api/billing/stay/preview/${stayId}`, { cookies: cookiesReception });
    assert.equal(prev.status, 200, JSON.stringify(prev.json));
    assert.equal(prev.json.data.totals.lodgingSubtotal, 4000);
    assert.equal(prev.json.data.totals.roomServiceSubtotal, 300);
    assert.equal(prev.json.data.totals.otherChargesSubtotal, 500);

    // Consolidated checkout with split payment (Cash + UPI)
    const grandTotal = Number(prev.json.data.totals.totalAmount);
    const part1 = Math.floor(grandTotal / 2);
    const part2 = Number((grandTotal - part1).toFixed(2));
    const co = await api(`/api/stays/${stayId}/check-out`, {
      method: 'POST',
      cookies: cookiesReception,
      body: {
        payments: [
          { amount: part1, method: 'CASH', idempotencyKey: `p8-co1-${stamp}` },
          { amount: part2, method: 'UPI', idempotencyKey: `p8-co2-${stamp}` },
        ],
      },
    });
    assert.equal(co.status, 200, JSON.stringify(co.json));
    assert.equal(co.json.data.invoice.invoiceType, 'CONSOLIDATED');

    // Room MUST be HOUSEKEEPING after checkout
    assert.equal((await api(`/api/rooms/${roomId}`, { cookies: cookiesReception })).json.data.room.status, 'HOUSEKEEPING');
    assert.equal((await api(`/api/rooms/${roomId}/status`, { method: 'PATCH', cookies: cookiesReception, body: { status: 'VACANT' } })).status, 200);

    // Non-double-counting revenue report check!
    const revA = await api(`/api/reports/revenue?fromDate=${fmt(0)}&toDate=${fmt(0)}`, { cookies: cookiesA });
    const revB = await api(`/api/reports/revenue?fromDate=${fmt(0)}&toDate=${fmt(0)}`, { cookies: cookiesB });
    assert.equal(revA.json.data.totals.dineIn, 600);
    assert.equal(revA.json.data.totals.roomService, 300);
    assert.equal(revA.json.data.totals.lodging, 4000);
    assert.equal(revA.json.data.totals.other, 500);
    assert.equal(revA.json.data.totals.total, 5400); // 600 + 300 + 4000 + 500 — NO double count!
    assert.equal(revB.json.data.totals.total, 0);
  });

  // -------------------------------------------------------------------------
  // 6. Session Revocation, Suspension & Socket.IO Isolation
  // -------------------------------------------------------------------------
  await test('Suspended org blocked, logout revokes session, and Socket.IO isolates tenants', async () => {
    // Socket isolation
    const connectWithCookies = (cookies) =>
      new Promise((resolve, reject) => {
        const s = ioClient(baseUrl, {
          transports: ['websocket'],
          reconnection: false,
          extraHeaders: { Cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ') },
        });
        s.on('connect', () => resolve(s));
        s.on('connect_error', reject);
      });

    const sA = await connectWithCookies(cookiesA);
    const sB = await connectWithCookies(cookiesB);
    const gotA = [];
    const gotB = [];
    sA.on('kot:created', (p) => gotA.push(p));
    sB.on('kot:created', (p) => gotB.push(p));
    emitEvent('kot:created', { tag: 'alpha-only' }, { organizationId: orgAId, branchId: branchA1.id });
    emitEvent('kot:created', { tag: 'drop-unscoped' }, null);
    await new Promise((r) => setTimeout(r, 200));
    sA.disconnect();
    sB.disconnect();
    assert.equal(gotA.length, 1);
    assert.equal(gotB.length, 0);

    // Suspend Org B
    assert.equal(
      (await api(`/api/platform/organizations/${orgBId}/suspend`, {
        method: 'PATCH',
        cookies: cookiesSuper,
        body: { reason: 'Phase 8 test suspension' },
      })).status,
      200
    );
    assert.equal((await api('/api/tables', { cookies: cookiesB })).status, 403);
    assert.equal(
      (await api(`/api/platform/organizations/${orgBId}/reactivate`, {
        method: 'PATCH',
        cookies: cookiesSuper,
      })).status,
      200
    );
    assert.equal((await api('/api/tables', { cookies: cookiesB })).status, 200);

    // Logout revokes JWT session immediately
    const sessions = await api('/api/auth/sessions', { cookies: cookiesA });
    assert.equal(sessions.status, 200);
    assert.ok(sessions.json.data.sessions.length >= 1);
    assert.equal((await api('/api/auth/logout', { method: 'POST', cookies: cookiesA })).status, 200);
    assert.equal((await api('/api/auth/me', { cookies: cookiesA })).status, 401);
  });

  console.log(`\nALL ${passed} TEST GROUPS PASSED SUCCESSFULLY.`);
} finally {
  for (const orgId of createdOrgIds) {
    await prisma.payment.deleteMany({ where: { organizationId: orgId } });
    await prisma.invoice.deleteMany({ where: { organizationId: orgId } });
    await prisma.roomCharge.deleteMany({ where: { organizationId: orgId } });
    await prisma.kitchenOrderTicket.deleteMany({ where: { organizationId: orgId } });
    await prisma.restaurantOrder.deleteMany({ where: { organizationId: orgId } });
    await prisma.diningSession.deleteMany({ where: { organizationId: orgId } });
    await prisma.tableReservation.deleteMany({ where: { organizationId: orgId } });
    await prisma.restaurantTable.deleteMany({ where: { organizationId: orgId } });
    await prisma.guestStay.deleteMany({ where: { organizationId: orgId } });
    await prisma.booking.deleteMany({ where: { organizationId: orgId } });
    await prisma.guest.deleteMany({ where: { organizationId: orgId } });
    await prisma.room.deleteMany({ where: { organizationId: orgId } });
    await prisma.menuItem.deleteMany({ where: { organizationId: orgId } });
    await prisma.menuCategory.deleteMany({ where: { organizationId: orgId } });
    await prisma.taxConfiguration.deleteMany({ where: { organizationId: orgId } });
    await prisma.discount.deleteMany({ where: { organizationId: orgId } });
    await prisma.appSetting.deleteMany({ where: { organizationId: orgId } });
    await prisma.invitation.deleteMany({ where: { organizationId: orgId } });
    await prisma.subscription.deleteMany({ where: { organizationId: orgId } });
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.branch.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
  }
  if (createdUserIds.length) {
    await prisma.verificationToken.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.auditLog.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }

  const finalCounts = {
    organizations: await prisma.organization.count(),
    users: await prisma.user.count(),
    tables: await prisma.restaurantTable.count(),
    rooms: await prisma.room.count(),
    bookings: await prisma.booking.count(),
    invoices: await prisma.invoice.count(),
  };
  console.log('DB baseline integrity:', JSON.stringify({ baselineCounts, finalCounts }));
  assert.deepEqual(finalCounts, baselineCounts, 'Test cleanup left residual database rows!');

  server.close();
  await prisma.$disconnect();
}
