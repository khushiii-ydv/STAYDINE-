import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  getMyRegistrationStatus,
  registerBusiness as registerBusinessService,
} from '../services/onboardingService.js';

export const registerBusiness = asyncHandler(async (req, res) => {
  const result = await registerBusinessService(
    req.body,
    req.ip || req.socket?.remoteAddress || null
  );

  return sendSuccess(res, {
    statusCode: 201,
    message:
      'Business registered! Please verify your email address. Your application is pending Platform Admin approval.',
    data: result,
  });
});

export const myRegistrationStatus = asyncHandler(async (req, res) => {
  const status = await getMyRegistrationStatus(
    req.user.id,
    req.activeOrganization?.id || null
  );

  return sendSuccess(res, {
    message: 'Registration status fetched',
    data: status,
  });
});
