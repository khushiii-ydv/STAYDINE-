import api from './api.js';

export const menuService = {
  async getCategories(params = {}) {
    const { data } = await api.get('/menu/categories', { params });
    return data.data.categories;
  },

  async createCategory(payload) {
    const { data } = await api.post('/menu/categories', payload);
    return data.data.category;
  },

  async updateCategory(id, payload) {
    const { data } = await api.put(`/menu/categories/${id}`, payload);
    return data.data.category;
  },

  async deleteCategory(id) {
    await api.delete(`/menu/categories/${id}`);
  },

  async getMenuItems(params = {}) {
    const { data } = await api.get('/menu', { params });
    return data.data.items;
  },

  async createMenuItem(payload) {
    const { data } = await api.post('/menu', payload);
    return data.data.item;
  },

  async updateMenuItem(id, payload) {
    const { data } = await api.put(`/menu/${id}`, payload);
    return data.data.item;
  },

  async toggleAvailability(id, isAvailable) {
    const { data } = await api.patch(`/menu/${id}/availability`, { isAvailable });
    return data.data.item;
  },

  async deleteMenuItem(id) {
    const { data } = await api.delete(`/menu/${id}`);
    return data;
  },
};
