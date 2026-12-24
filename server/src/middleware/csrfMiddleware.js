import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME } from '../utils/jwt.js';
import { AppError } from '../utils/apiResponse.js';
import { safeCompare } from '../utils/tokens.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const EXEMPT_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/google',
  '/api/auth/logout',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/verify-email',
  '/api/auth/resend-verification',
  '/api/auth/mfa/challenge',
  '/api/public/register-business',
  '/api/invitations/accept',
]);

/**
 * Double-submit cookie CSRF protection for cookie-authenticated state-changing requests.
 * Requests authenticated via Authorization: Bearer (e.g., Postman/API clients) are exempt.
 */
export const csrfProtection = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  if (EXEMPT_PATHS.has(req.path)) return next();

  // Bearer token API requests are not vulnerable to cookie CSRF
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) return next();

  // Only enforce when auth cookie is present
  if (!req.cookies?.[AUTH_COOKIE_NAME]) return next();

  const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.headers['x-csrf-token'];

  if (!csrfCookie || !csrfHeader || !safeCompare(csrfCookie, csrfHeader)) {
    return next(new AppError('Invalid or missing CSRF token. Please refresh and try again.', 403));
  }

  return next();
};
