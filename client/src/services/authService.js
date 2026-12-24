import api from './api.js';

export const authService = {
  async login(credentials) {
    const { data } = await api.post('/auth/login', credentials);
    return data.data;
  },

  async googleLogin(idToken) {
    const { data } = await api.post('/auth/google', { idToken });
    return data.data;
  },

  async completeMfaChallenge({ mfaChallengeToken, code }) {
    const { data } = await api.post('/auth/mfa/challenge', { mfaChallengeToken, code });
    return data.data;
  },

  async logout() {
    await api.post('/auth/logout');
  },

  async logoutAll() {
    const { data } = await api.post('/auth/logout-all');
    return data;
  },

  async getCurrentUser() {
    const { data } = await api.get('/auth/me');
    return data.data;
  },

  async switchContext(payload) {
    const { data } = await api.post('/auth/switch-context', payload);
    return data.data;
  },

  async verifyEmail(token) {
    const { data } = await api.post('/auth/verify-email', { token });
    return data;
  },

  async resendVerification(email) {
    const { data } = await api.post('/auth/resend-verification', { email });
    return data;
  },

  async forgotPassword(email) {
    const { data } = await api.post('/auth/forgot-password', { email });
    return data;
  },

  async resetPassword({ token, newPassword }) {
    const { data } = await api.post('/auth/reset-password', { token, newPassword });
    return data;
  },

  async changePassword({ currentPassword, newPassword }) {
    const { data } = await api.post('/auth/change-password', { currentPassword, newPassword });
    return data;
  },

  async getSessions() {
    const { data } = await api.get('/auth/sessions');
    return data.data.sessions;
  },

  async revokeSession(sessionId) {
    await api.delete(`/auth/sessions/${sessionId}`);
  },

  async setupMfa() {
    const { data } = await api.post('/auth/mfa/setup');
    return data.data;
  },

  async verifyMfaSetup(code) {
    const { data } = await api.post('/auth/mfa/verify-setup', { code });
    return data;
  },
};
