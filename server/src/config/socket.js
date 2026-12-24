import { Server } from 'socket.io';
import { env } from './env.js';
import { prisma } from './database.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt.js';
import { loadUserMemberships } from '../middleware/authMiddleware.js';

let ioInstance = null;

export const getOrgRoom = (organizationId) => `org:${organizationId}`;
export const getBranchRoom = (organizationId, branchId) =>
  `org:${organizationId}:branch:${branchId}`;

const parseCookieHeader = (cookieHeader = '') => {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
};

const resolveAuthorizedRooms = async (userId, sessionId) => {
  let session = null;
  if (sessionId) {
    session = await prisma.authSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        userId: true,
        activeOrganizationId: true,
        activeBranchId: true,
        expiresAt: true,
        revokedAt: true,
      },
    });
    if (!session || session.userId !== userId || session.revokedAt || session.expiresAt < new Date()) {
      return { valid: false, rooms: [], organizationId: null, branchId: null };
    }
  }

  const memberships = await loadUserMemberships(userId);
  const activeMembership =
    (session?.activeOrganizationId
      ? memberships.find((m) => m.organizationId === session.activeOrganizationId)
      : null) ||
    memberships.find((m) => m.organization.status === 'APPROVED') ||
    null;

  if (
    !activeMembership ||
    !activeMembership.organization.isActive ||
    activeMembership.organization.status !== 'APPROVED'
  ) {
    return { valid: true, rooms: [], organizationId: null, branchId: null };
  }

  const organizationId = activeMembership.organizationId;
  const activeBranch =
    (session?.activeBranchId
      ? activeMembership.branches.find((b) => b.id === session.activeBranchId)
      : null) ||
    activeMembership.branches.find((b) => b.isDefault) ||
    activeMembership.branches[0] ||
    null;

  const rooms = [getOrgRoom(organizationId)];
  if (activeBranch?.id) {
    rooms.push(getBranchRoom(organizationId, activeBranch.id));
  } else if (activeMembership.allBranches) {
    for (const branch of activeMembership.branches) {
      rooms.push(getBranchRoom(organizationId, branch.id));
    }
  }

  return {
    valid: true,
    rooms,
    organizationId,
    branchId: activeBranch?.id || null,
  };
};

const syncSocketRooms = async (socket) => {
  const { userId, sessionId } = socket.data;
  if (!userId) return;

  // Leave previously joined tenant/branch rooms
  for (const room of socket.rooms) {
    if (room.startsWith('org:')) {
      socket.leave(room);
    }
  }

  const resolved = await resolveAuthorizedRooms(userId, sessionId);
  if (!resolved.valid) {
    socket.disconnect(true);
    return;
  }

  for (const room of resolved.rooms) {
    socket.join(room);
  }
  socket.data.organizationId = resolved.organizationId;
  socket.data.branchId = resolved.branchId;
};

export const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers?.cookie || '');
      const authHeader = socket.handshake.headers?.authorization || '';
      const token =
        cookies[AUTH_COOKIE_NAME] ||
        socket.handshake.auth?.token ||
        (authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null);

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyAuthToken(token);
      if (!decoded?.sub || decoded?.purpose === 'mfa_challenge') {
        return next(new Error('Invalid authentication token'));
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.sub },
        select: { id: true, isActive: true, tokenVersion: true },
      });

      if (!user || !user.isActive) {
        return next(new Error('Account is inactive'));
      }
      if (typeof decoded.tv === 'number' && decoded.tv !== user.tokenVersion) {
        return next(new Error('Session revoked'));
      }

      const resolved = await resolveAuthorizedRooms(user.id, decoded.sid || null);
      if (!resolved.valid) {
        return next(new Error('Session expired or revoked'));
      }

      socket.data.userId = user.id;
      socket.data.sessionId = decoded.sid || null;
      socket.data.initialRooms = resolved.rooms;
      socket.data.organizationId = resolved.organizationId;
      socket.data.branchId = resolved.branchId;
      return next();
    } catch {
      return next(new Error('Unauthorized socket connection'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const initialRooms = socket.data.initialRooms || [];
    for (const room of initialRooms) {
      socket.join(room);
    }

    socket.on('context:refresh', async () => {
      try {
        await syncSocketRooms(socket);
      } catch (err) {
        console.warn('[socket] Failed to refresh rooms:', err.message);
      }
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

/**
 * Emits a real-time event strictly scoped to the tenant organization and branch.
 * Fail-closed: events without an organizationId are never broadcast globally.
 */
export const emitEvent = (eventName, payload, scope = null) => {
  if (!ioInstance) return;
  const organizationId = scope?.organizationId;
  const branchId = scope?.branchId;

  if (!organizationId) {
    console.warn(`[socket] Refusing to emit unscoped event "${eventName}" without organizationId`);
    return;
  }

  if (branchId) {
    ioInstance.to(getBranchRoom(organizationId, branchId)).emit(eventName, payload);
    return;
  }

  ioInstance.to(getOrgRoom(organizationId)).emit(eventName, payload);
};
