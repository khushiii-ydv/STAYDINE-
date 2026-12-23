import api from './api.js';

export const guestService = {
  async getGuests(params = {}) {
    const { data } = await api.get('/guests', { params });
    return { guests: data.data.guests, meta: data.meta };
  },

  async getGuestById(id) {
    const { data } = await api.get(`/guests/${id}`);
    return data.data.guest;
  },

  async createGuest(payload) {
    const { data } = await api.post('/guests', payload);
    return data.data.guest;
  },

  async updateGuest(id, payload) {
    const { data } = await api.put(`/guests/${id}`, payload);
    return data.data.guest;
  },
};
