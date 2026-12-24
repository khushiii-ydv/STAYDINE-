import api from './api.js';

export const orgService = {
  async getOrganization() {
    const { data } = await api.get('/organization');
    return data.data;
  },

  async updateOrganization(payload) {
    const { data } = await api.put('/organization', payload);
    return data.data.organization;
  },

  async getBranches(params = {}) {
    const { data } = await api.get('/branches', { params });
    return data.data.branches;
  },

  async createBranch(payload) {
    const { data } = await api.post('/branches', payload);
    return data.data.branch;
  },

  async updateBranch(id, payload) {
    const { data } = await api.put(`/branches/${id}`, payload);
    return data.data.branch;
  },
};
