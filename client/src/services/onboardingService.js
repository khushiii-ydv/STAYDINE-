import api from './api.js';

export const onboardingService = {
  async registerBusiness(payload) {
    const { data } = await api.post('/public/register-business', payload);
    return data;
  },

  async getRegistrationStatus() {
    const { data } = await api.get('/public/registration-status');
    return data.data;
  },
};
