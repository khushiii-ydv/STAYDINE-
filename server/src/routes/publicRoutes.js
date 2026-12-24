import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { myRegistrationStatus, registerBusiness } from '../controllers/onboardingController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { registerBusinessSchema } from '../validators/onboardingValidator.js';

const router = Router();

const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many registration attempts from this IP. Please try again later.',
  },
});

router.post(
  '/register-business',
  registrationLimiter,
  validateBody(registerBusinessSchema),
  registerBusiness
);

router.get('/registration-status', authenticate, myRegistrationStatus);

export default router;
