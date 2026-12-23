import api from './api.js';

export const reportService = {
  async getDashboardStats() {
    const { data } = await api.get('/dashboard/stats');
    return data.data;
  },

  async getDashboardRevenue(params = {}) {
    const { data } = await api.get('/dashboard/revenue', { params });
    return data.data;
  },

  async getRevenueReport(params = {}) {
    const { data } = await api.get('/reports/revenue', { params });
    return data.data;
  },

  async getOrderReport(params = {}) {
    const { data } = await api.get('/reports/orders', { params });
    return data.data;
  },

  async getBookingReport(params = {}) {
    const { data } = await api.get('/reports/bookings', { params });
    return data.data;
  },

  async getOccupancyReport(params = {}) {
    const { data } = await api.get('/reports/occupancy', { params });
    return data.data;
  },
};
