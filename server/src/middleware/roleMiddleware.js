import { AppError } from '../utils/apiResponse.js';

export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  RECEPTIONIST: 'RECEPTIONIST',
  WAITER: 'WAITER',
});

export const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError('You do not have permission to perform this action.', 403, {
        requiredRoles: allowedRoles,
        currentRole: req.user.role,
      })
    );
  }

  return next();
};
