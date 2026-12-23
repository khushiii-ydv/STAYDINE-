import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
} from '../utils/jwt.js';
import { getCurrentUser, loginUser, logoutUser } from '../services/authService.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const ipAddress = req.ip || req.socket?.remoteAddress || null;

  const { user, token } = await loginUser({ email, password, ipAddress });

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

  return sendSuccess(res, {
    message: 'Signed in successfully',
    data: { user },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.socket?.remoteAddress || null;
  await logoutUser({ userId: req.user?.id, ipAddress });

  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());

  return sendSuccess(res, {
    message: 'Signed out successfully',
  });
});

export const me = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id);
  return sendSuccess(res, {
    message: 'Current user profile fetched',
    data: { user },
  });
});
