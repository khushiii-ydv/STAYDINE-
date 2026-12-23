import { prisma } from '../config/database.js';
import { AppError } from '../utils/apiResponse.js';
import { AUTH_COOKIE_NAME, getClearCookieOptions, verifyAuthToken } from '../utils/jwt.js';

export const SAFE_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

const extractToken = (req) => {
  if (req.cookies?.[AUTH_COOKIE_NAME]) {
    return req.cookies[AUTH_COOKIE_NAME];
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
};

export const authenticate = async (req, res, next) => {
  try {
    const token = extractToken(req);

    if (!token) {
      throw new AppError('Authentication required. Please sign in.', 401);
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch (error) {
      res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
      if (error.name === 'TokenExpiredError') {
        throw new AppError('Your session has expired. Please sign in again.', 401);
      }
      throw new AppError('Invalid authentication session. Please sign in again.', 401);
    }

    if (!decoded?.sub) {
      res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
      throw new AppError('Invalid authentication payload.', 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: SAFE_USER_SELECT,
    });

    if (!user || !user.isActive) {
      res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
      throw new AppError('Account is inactive or no longer exists.', 401);
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const optionalAuthenticate = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return next();

    const decoded = verifyAuthToken(token);
    if (!decoded?.sub) return next();

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: SAFE_USER_SELECT,
    });

    if (user?.isActive) {
      req.user = user;
    }
  } catch {
    // Ignore invalid/expired token for optional auth (e.g., logout)
  }
  return next();
};
