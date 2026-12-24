import api from './api.js';

export const staffService = {
  async getRoles() {
    const { data } = await api.get('/staff/roles');
    return data.data.roles;
  },

  async getStaff(params = {}) {
    const { data } = await api.get('/staff', { params });
    return data.data.staff;
  },

  async createStaff(payload) {
    const { data } = await api.post('/staff', payload);
    return data.data.user;
  },

  async updateStaff(id, payload) {
    const { data } = await api.put(`/staff/${id}`, payload);
    return data.data.user;
  },

  async removeMember(membershipId) {
    await api.delete(`/staff/${membershipId}`);
  },

  async getInvitations() {
    const { data } = await api.get('/staff/invitations');
    return data.data.invitations;
  },

  async inviteStaff(payload) {
    const { data } = await api.post('/staff/invite', payload);
    return data.data.invitation;
  },

  async resendInvitation(id) {
    const { data } = await api.post(`/staff/invitations/${id}/resend`);
    return data.data.invitation;
  },

  async revokeInvitation(id) {
    const { data } = await api.patch(`/staff/invitations/${id}/revoke`);
    return data.data.invitation;
  },

  async previewInvitation(token) {
    const { data } = await api.get('/invitations/preview', { params: { token } });
    return data.data;
  },

  async acceptInvitation(payload) {
    const { data } = await api.post('/invitations/accept', payload);
    return data;
  },
};
