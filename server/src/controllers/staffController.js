import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  acceptInvitation as acceptInvitationService,
  createInvitation as createInvitationService,
  createStaff as createStaffService,
  listInvitations,
  listRoles,
  listStaff,
  previewInvitationToken,
  removeMembership as removeMembershipService,
  resendInvitation as resendInvitationService,
  revokeInvitation as revokeInvitationService,
  updateStaff as updateStaffService,
} from '../services/staffService.js';

export const getRoles = asyncHandler(async (_req, res) => {
  const roles = await listRoles();
  return sendSuccess(res, { message: 'Roles fetched', data: { roles } });
});

export const getStaff = asyncHandler(async (req, res) => {
  const staff = await listStaff({
    organizationId: req.activeOrganization.id,
    role: req.query.role || undefined,
    roleKey: req.query.roleKey || undefined,
    search: req.query.search || undefined,
  });
  return sendSuccess(res, { message: 'Staff accounts fetched', data: { staff } });
});

export const createStaff = asyncHandler(async (req, res) => {
  const user = await createStaffService({
    organizationId: req.activeOrganization.id,
    data: req.body,
    actorUserId: req.user.id,
    actorRoleKey: req.activeMembership.roleKey,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: `Staff account created for ${user.fullName}`,
    data: { user },
  });
});

export const updateStaff = asyncHandler(async (req, res) => {
  const user = await updateStaffService({
    organizationId: req.activeOrganization.id,
    targetId: req.params.id,
    data: req.body,
    actorUserId: req.user.id,
    actorRoleKey: req.activeMembership.roleKey,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    message: `Staff account updated for ${user.fullName}`,
    data: { user },
  });
});

export const removeMember = asyncHandler(async (req, res) => {
  await removeMembershipService({
    organizationId: req.activeOrganization.id,
    membershipId: req.params.membershipId,
    actorUserId: req.user.id,
    actorRoleKey: req.activeMembership.roleKey,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { message: 'Organization membership removed' });
});

export const getInvitations = asyncHandler(async (req, res) => {
  const invitations = await listInvitations({ organizationId: req.activeOrganization.id });
  return sendSuccess(res, { message: 'Invitations fetched', data: { invitations } });
});

export const inviteStaff = asyncHandler(async (req, res) => {
  const invitation = await createInvitationService({
    organizationId: req.activeOrganization.id,
    organizationName: req.activeOrganization.name,
    data: req.body,
    actorUserId: req.user.id,
    actorRoleKey: req.activeMembership.roleKey,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: `Invitation sent to ${invitation.email}`,
    data: { invitation },
  });
});

export const resendInvite = asyncHandler(async (req, res) => {
  const invitation = await resendInvitationService({
    organizationId: req.activeOrganization.id,
    organizationName: req.activeOrganization.name,
    invitationId: req.params.id,
    actorUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    message: `Invitation resent to ${invitation.email}`,
    data: { invitation },
  });
});

export const revokeInvite = asyncHandler(async (req, res) => {
  const invitation = await revokeInvitationService({
    organizationId: req.activeOrganization.id,
    invitationId: req.params.id,
    actorUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    message: `Invitation revoked for ${invitation.email}`,
    data: { invitation },
  });
});

export const previewInvite = asyncHandler(async (req, res) => {
  const data = await previewInvitationToken(String(req.query.token || ''));
  return sendSuccess(res, { message: 'Invitation is valid', data });
});

export const acceptInvite = asyncHandler(async (req, res) => {
  const data = await acceptInvitationService({
    token: req.body.token,
    fullName: req.body.fullName,
    password: req.body.password,
    authenticatedUser: req.user || null,
    ipAddress: req.ip,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: `Joined ${data.organizationName} as ${data.roleName}. You can now sign in.`,
    data,
  });
});
