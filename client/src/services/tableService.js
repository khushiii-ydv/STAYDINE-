import api from './api.js';

export const tableService = {
  async getTables(params = {}) {
    const { data } = await api.get('/tables', { params });
    return data.data.tables;
  },

  async getTableById(id) {
    const { data } = await api.get(`/tables/${id}`);
    return data.data.table;
  },

  async createTable(payload) {
    const { data } = await api.post('/tables', payload);
    return data.data.table;
  },

  async updateTable(id, payload) {
    const { data } = await api.put(`/tables/${id}`, payload);
    return data.data.table;
  },

  async updateTableStatus(id, status) {
    const { data } = await api.patch(`/tables/${id}/status`, { status });
    return data.data.table;
  },

  async openSession(tableId, payload) {
    const { data } = await api.post(`/tables/${tableId}/open-session`, payload);
    return data.data.session;
  },

  async createReservation(tableId, payload) {
    const { data } = await api.post(`/tables/${tableId}/reservations`, payload);
    return data.data.reservation;
  },

  async updateReservationStatus(reservationId, status) {
    const { data } = await api.patch(`/tables/reservations/${reservationId}`, { status });
    return data.data.reservation;
  },
};
