export const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  RECEPTIONIST: 'RECEPTIONIST',
  WAITER: 'WAITER',
});

export const ROLE_LABELS = {
  ADMIN: 'Administrator',
  RECEPTIONIST: 'Receptionist / Manager',
  WAITER: 'Waiter / Steward',
};

export const ALL_ROLES = [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.WAITER];
export const MANAGEMENT_ROLES = [ROLES.ADMIN, ROLES.RECEPTIONIST];
export const RESTAURANT_ROLES = [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.WAITER];
export const ADMIN_ONLY = [ROLES.ADMIN];
