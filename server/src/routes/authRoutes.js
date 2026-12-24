import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  changePassword,
  forgotPassword,
  getSessions,
  googleLogin,
  login,
  logout,
  logoutAll,
  me,
  mfaChallenge,
  resendVerification,
  resetPassword,
  revokeSession,
  setupMfa,
  switchContext,
  verifyEmail,
  verifyMfaSetup,
} from '../controllers/authController.js';
import { authenticate, optionalAuthenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  googleLoginSchema,
  loginSchema,
  mfaChallengeSchema,
  mfaCodeSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  switchContextSchema,
  verifyEmailSchema,
} from '../validators/authValidator.js';

const router = Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again after 15 minutes.',
  },
});

const sensitiveActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please try again later.',
  },
});

// Public authentication routes
router.post('/login', loginRateLimiter, validateBody(loginSchema), login);
router.post('/google', loginRateLimiter, validateBody(googleLoginSchema), googleLogin);
router.post('/mfa/challenge', loginRateLimiter, validateBody(mfaChallengeSchema), mfaChallenge);
router.post('/logout', optionalAuthenticate, logout);
router.post('/verify-email', validateBody(verifyEmailSchema), verifyEmail);
router.post(
  '/resend-verification',
  sensitiveActionLimiter,
  validateBody(resendVerificationSchema),
  resendVerification
);
router.post(
  '/forgot-password',
  sensitiveActionLimiter,
  validateBody(forgotPasswordSchema),
  forgotPassword
);
router.post(
  '/reset-password',
  sensitiveActionLimiter,
  validateBody(resetPasswordSchema),
  resetPassword
);

// Authenticated routes
router.get('/me', authenticate, me);
router.post('/logout-all', authenticate, logoutAll);
router.post('/switch-context', authenticate, validateBody(switchContextSchema), switchContext);
router.post('/change-password', authenticate, validateBody(changePasswordSchema), changePassword);
router.get('/sessions', authenticate, getSessions);
router.delete('/sessions/:sessionId', authenticate, revokeSession);
router.post('/mfa/setup', authenticate, setupMfa);
router.post('/mfa/verify-setup', authenticate, validateBody(mfaCodeSchema), verifyMfaSetup);

export default router;
