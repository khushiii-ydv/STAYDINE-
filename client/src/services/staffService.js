import api from './api.js';

export const staffService = {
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
};
