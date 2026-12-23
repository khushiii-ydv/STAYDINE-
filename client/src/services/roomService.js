import api from './api.js';

export const roomService = {
  async getRooms(params = {}) {
    const { data } = await api.get('/rooms', { params });
    return data.data.rooms;
  },

  async getRoomById(id) {
    const { data } = await api.get(`/rooms/${id}`);
    return data.data.room;
  },

  async createRoom(payload) {
    const { data } = await api.post('/rooms', payload);
    return data.data.room;
  },

  async updateRoom(id, payload) {
    const { data } = await api.put(`/rooms/${id}`, payload);
    return data.data.room;
  },

  async updateRoomStatus(id, status) {
    const { data } = await api.patch(`/rooms/${id}/status`, { status });
    return data.data.room;
  },

  // Guest Stays & Room Service (Phase 6 endpoints)
  async checkIn(payload) {
    const { data } = await api.post('/stays/check-in', payload);
    return data.data.stay;
  },

  async getActiveStays() {
    const { data } = await api.get('/stays', { params: { status: 'ACTIVE' } });
    return data.data.stays;
  },

  async getStayById(id) {
    const { data } = await api.get(`/stays/${id}`);
    return data.data.stay;
  },

  async addRoomCharge(stayId, payload) {
    const { data } = await api.post(`/stays/${stayId}/charges`, payload);
    return data.data.charge;
  },

  async checkOut(stayId, payload) {
    const { data } = await api.post(`/stays/${stayId}/check-out`, payload);
    return data.data;
  },

  async createRoomServiceOrder(payload) {
    const { data } = await api.post('/room-service/orders', payload);
    return data.data;
  },

  async getRoomServiceOrders(stayId) {
    const { data } = await api.get(`/room-service/orders/${stayId}`);
    return data.data.orders;
  },
};
