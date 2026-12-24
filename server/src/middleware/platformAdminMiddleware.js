import { env } from '../config/env.js';
import { AppError } from '../utils/apiResponse.js';

export const requirePlatformAdmin = (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (!req.user.isPlatformAdmin) {
    return next(
      new AppError('Platform Super Administrator access is required.', 403)
    );
  }

  // Always enforce MFA-verified session when MFA is enabled on the account,
  // and always require MFA enrollment/verification in production.
  if (req.user.mfaEnabled && !req.session?.mfaVerified) {
    return next(
      new AppError('MFA verification is required to access platform administration.', 403, {
        mfaRequired: true,
      })
    );
  }

  if (env.NODE_ENV === 'production' && (!req.user.mfaEnabled || !req.session?.mfaVerified)) {
    return next(
      new AppError('Platform Super Admin accounts must enable and verify MFA.', 403, {
        mfaSetupRequired: !req.user.mfaEnabled,
      })
    );
  }

  return next();
};
