import api from './api.js';

export const platformService = {
  async getOverview() {
    const { data } = await api.get('/platform/overview');
    return data.data;
  },

  async getOrganizations(params = {}) {
    const { data } = await api.get('/platform/organizations', { params });
    return { organizations: data.data.organizations, meta: data.meta };
  },

  async getOrganizationById(id) {
    const { data } = await api.get(`/platform/organizations/${id}`);
    return data.data.organization;
  },

  async manualOnboard(payload) {
    const { data } = await api.post('/platform/organizations/manual', payload);
    return data.data;
  },

  async approveOrganization(id) {
    const { data } = await api.patch(`/platform/organizations/${id}/approve`);
    return data.data.organization;
  },

  async rejectOrganization(id, reason) {
    const { data } = await api.patch(`/platform/organizations/${id}/reject`, { reason });
    return data.data.organization;
  },

  async suspendOrganization(id, reason) {
    const { data } = await api.patch(`/platform/organizations/${id}/suspend`, { reason });
    return data.data.organization;
  },

  async reactivateOrganization(id) {
    const { data } = await api.patch(`/platform/organizations/${id}/reactivate`);
    return data.data.organization;
  },

  async getUsers(params = {}) {
    const { data } = await api.get('/platform/users', { params });
    return { users: data.data.users, meta: data.meta };
  },

  async toggleUserStatus(id, isActive) {
    const { data } = await api.patch(`/platform/users/${id}/status`, { isActive });
    return data.data.user;
  },

  async getSubscriptions(params = {}) {
    const { data } = await api.get('/platform/subscriptions', { params });
    return data.data;
  },

  async updateSubscription(organizationId, payload) {
    const { data } = await api.put(`/platform/subscriptions/${organizationId}`, payload);
    return data.data.subscription;
  },

  async getAuditLogs(params = {}) {
    const { data } = await api.get('/platform/audit-logs', { params });
    return { logs: data.data.logs, meta: data.meta };
  },
};
