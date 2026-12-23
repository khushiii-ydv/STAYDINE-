import api from './api.js';

export const bookingService = {
  async checkAvailability(params) {
    const { data } = await api.get('/bookings/availability', { params });
    return data.data; // { nights, rooms }
  },

  async getBookings(params = {}) {
    const { data } = await api.get('/bookings', { params });
    return { bookings: data.data.bookings, meta: data.meta };
  },

  async getBookingById(id) {
    const { data } = await api.get(`/bookings/${id}`);
    return data.data.booking;
  },

  async createBooking(payload) {
    const { data } = await api.post('/bookings', payload);
    return data.data.booking;
  },

  async updateBooking(id, payload) {
    const { data } = await api.put(`/bookings/${id}`, payload);
    return data.data.booking;
  },

  async cancelBooking(id) {
    const { data } = await api.patch(`/bookings/${id}/cancel`);
    return data.data.booking;
  },
};
