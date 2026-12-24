import { prisma } from '../config/database.js';

export const recordAuditLog = async ({
  tx = prisma,
  organizationId = null,
  branchId = null,
  userId = null,
  action,
  entityType,
  entityId = null,
  metadata = undefined,
  ipAddress = null,
}) => {
  try {
    await tx.auditLog.create({
      data: {
        organizationId,
        branchId,
        userId,
        action,
        entityType,
        entityId,
        metadata,
        ipAddress,
      },
    });
  } catch (error) {
    console.warn('[audit] Failed to record audit log:', error.message);
  }
};
