import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './apiResponse.js';

export const AUTH_COOKIE_NAME = 'staydine_token';
export const CSRF_COOKIE_NAME = 'staydine_csrf';

export const parseExpiryToMs = (value) => {
  const defaultMs = (env.SESSION_TTL_HOURS || 24) * 60 * 60 * 1000;
  if (!value || typeof value !== 'string') return defaultMs;

  const match = value.trim().match(/^(\d+)([smhd])$/i);
  if (!match) return defaultMs;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return amount * (multipliers[unit] || 60 * 60 * 1000);
};

export const signAuthToken = (payload, expiresIn = env.JWT_EXPIRES_IN || '8h') => {
  if (!env.JWT_SECRET) {
    throw new AppError('Authentication secret is not configured.', 500);
  }
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn });
};

export const verifyAuthToken = (token) => {
  if (!env.JWT_SECRET) {
    throw new AppError('Authentication secret is not configured.', 500);
  }
  return jwt.verify(token, env.JWT_SECRET);
};

export const signMfaChallengeToken = (userId) =>
  signAuthToken({ sub: userId, purpose: 'mfa_challenge' }, '5m');

export const verifyMfaChallengeToken = (token) => {
  const decoded = verifyAuthToken(token);
  if (decoded?.purpose !== 'mfa_challenge' || !decoded?.sub) {
    throw new AppError('Invalid or expired MFA challenge token.', 401);
  }
  return decoded;
};

export const getAuthCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/',
  maxAge: parseExpiryToMs(env.JWT_EXPIRES_IN),
});

export const getCsrfCookieOptions = () => ({
  httpOnly: false, // Must be readable by client JS for double-submit CSRF header
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/',
  maxAge: parseExpiryToMs(env.JWT_EXPIRES_IN),
});

export const getClearCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/',
});

export const getClearCsrfCookieOptions = () => ({
  httpOnly: false,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/',
});
