import api from './api.js';

export const billingService = {
  // Settings / Taxes
  async getTaxes(params = {}) {
    const { data } = await api.get('/settings/taxes', { params });
    return data.data.taxes;
  },

  async createTax(payload) {
    const { data } = await api.post('/settings/taxes', payload);
    return data.data.tax;
  },

  async updateTax(id, payload) {
    const { data } = await api.put(`/settings/taxes/${id}`, payload);
    return data.data.tax;
  },

  async getAppSettings() {
    const { data } = await api.get('/settings/app');
    return data.data.settings;
  },

  async updateAppSettings(payload) {
    const { data } = await api.put('/settings/app', payload);
    return data.data.settings;
  },

  // Restaurant Billing
  async getBillableRestaurantSessions() {
    const { data } = await api.get('/billing/restaurant/sessions');
    return data.data.sessions;
  },

  async previewRestaurantBill(sessionId, params = {}) {
    const { data } = await api.get(`/billing/restaurant/preview/${sessionId}`, { params });
    return data.data;
  },

  async generateRestaurantInvoice(sessionId, payload) {
    const { data } = await api.post(`/billing/restaurant/${sessionId}`, payload);
    return data.data.invoice;
  },

  // Lodging / Consolidated Billing (used in Phase 6)
  async previewStayBill(stayId, params = {}) {
    const { data } = await api.get(`/billing/stay/preview/${stayId}`, { params });
    return data.data;
  },

  async generateStayInvoice(stayId, payload) {
    const { data } = await api.post(`/billing/stay/${stayId}`, payload);
    return data.data.invoice;
  },

  // Invoices
  async getInvoices(params = {}) {
    const { data } = await api.get('/invoices', { params });
    return { invoices: data.data.invoices, meta: data.meta };
  },

  async getInvoiceById(id) {
    const { data } = await api.get(`/invoices/${id}`);
    return data.data; // { invoice, business }
  },

  // Payments
  async recordPayment(payload) {
    const { data } = await api.post('/payments', payload);
    return data.data;
  },

  async getPayments(params = {}) {
    const { data } = await api.get('/payments', { params });
    return { payments: data.data.payments, meta: data.meta };
  },
};
