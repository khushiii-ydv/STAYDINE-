import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './apiResponse.js';

export const AUTH_COOKIE_NAME = 'staydine_token';

const parseExpiryToMs = (value) => {
  const defaultMs = 8 * 60 * 60 * 1000;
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

export const signAuthToken = (payload) => {
  if (!env.JWT_SECRET) {
    throw new AppError('Authentication secret is not configured.', 500);
  }
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN || '8h',
  });
};

export const verifyAuthToken = (token) => {
  if (!env.JWT_SECRET) {
    throw new AppError('Authentication secret is not configured.', 500);
  }
  return jwt.verify(token, env.JWT_SECRET);
};

export const getAuthCookieOptions = () => ({
  httpOnly: true,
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
