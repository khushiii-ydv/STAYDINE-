import api from './api.js';

export const orderService = {
  async getOrders(params = {}) {
    const { data } = await api.get('/orders', { params });
    return { orders: data.data.orders, meta: data.meta };
  },

  async getOrderById(id) {
    const { data } = await api.get(`/orders/${id}`);
    return data.data.order;
  },

  async createOrder(payload) {
    const { data } = await api.post('/orders', payload);
    return data.data.order;
  },

  async updateOrder(id, payload) {
    const { data } = await api.put(`/orders/${id}`, payload);
    return data.data.order;
  },

  async updateOrderStatus(id, status) {
    const { data } = await api.patch(`/orders/${id}/status`, { status });
    return data.data.order;
  },

  async getKots(params = {}) {
    const { data } = await api.get('/kot', { params });
    return data.data.kots;
  },

  async createKot(payload) {
    const { data } = await api.post('/kot', payload);
    return data.data.kot;
  },

  async updateKotStatus(id, status) {
    const { data } = await api.patch(`/kot/${id}/status`, { status });
    return data.data.kot;
  },
};
