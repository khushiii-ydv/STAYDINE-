import {
  LayoutDashboard,
  UtensilsCrossed,
  Grid3X3,
  ClipboardList,
  ChefHat,
  BookOpen,
  BedDouble,
  ConciergeBell,
  CalendarCheck,
  Users,
  Receipt,
  BarChart3,
  UserCog,
  GitBranch,
  Settings,
} from 'lucide-react';
import { ADMIN_ONLY, ALL_ROLES, MANAGEMENT_ROLES, RESTAURANT_ROLES } from './roles.js';

export const NAVIGATION_SECTIONS = [
  {
    label: 'Overview',
    items: [
      {
        title: 'Dashboard',
        path: '/dashboard',
        icon: LayoutDashboard,
        roles: ALL_ROLES,
        permissions: ['dashboard.view'],
      },
    ],
  },
  {
    label: 'Restaurant',
    items: [
      {
        title: 'Tables',
        path: '/restaurant/tables',
        icon: Grid3X3,
        roles: RESTAURANT_ROLES,
        permissions: ['tables.view', 'tables.manage', 'tables.configure'],
      },
      {
        title: 'Orders',
        path: '/restaurant/orders',
        icon: ClipboardList,
        roles: RESTAURANT_ROLES,
        permissions: ['orders.view', 'orders.manage'],
      },
      {
        title: 'Kitchen Display',
        path: '/restaurant/kitchen',
        icon: ChefHat,
        roles: RESTAURANT_ROLES,
        permissions: ['kot.view', 'kot.send', 'kot.update'],
      },
      {
        title: 'Menu Management',
        path: '/restaurant/menu',
        icon: BookOpen,
        roles: ADMIN_ONLY,
        permissions: ['menu.manage'],
      },
      {
        title: 'Restaurant Billing',
        path: '/billing/restaurant',
        icon: UtensilsCrossed,
        roles: RESTAURANT_ROLES,
        permissions: ['billing.restaurant'],
      },
    ],
  },
  {
    label: 'Lodging',
    items: [
      {
        title: 'Rooms',
        path: '/rooms',
        icon: BedDouble,
        roles: MANAGEMENT_ROLES,
        permissions: ['rooms.view', 'rooms.status', 'rooms.configure'],
      },
      {
        title: 'Room Service',
        path: '/rooms/room-service',
        icon: ConciergeBell,
        roles: RESTAURANT_ROLES,
        permissions: ['room_service.manage'],
      },
      {
        title: 'Bookings',
        path: '/bookings',
        icon: CalendarCheck,
        roles: MANAGEMENT_ROLES,
        permissions: ['bookings.view', 'bookings.manage'],
      },
      {
        title: 'Guests',
        path: '/guests',
        icon: Users,
        roles: MANAGEMENT_ROLES,
        permissions: ['guests.view', 'guests.manage'],
      },
    ],
  },
  {
    label: 'Finance & Insights',
    items: [
      {
        title: 'Billing',
        path: '/billing',
        icon: Receipt,
        roles: MANAGEMENT_ROLES,
        permissions: ['billing.view', 'billing.restaurant', 'billing.lodging', 'payments.view'],
      },
      {
        title: 'Reports',
        path: '/reports',
        icon: BarChart3,
        roles: MANAGEMENT_ROLES,
        permissions: ['reports.view'],
      },
    ],
  },
  {
    label: 'Administration',
    items: [
      {
        title: 'Branches',
        path: '/admin/branches',
        icon: GitBranch,
        roles: ADMIN_ONLY,
        permissions: ['branches.view', 'branches.manage'],
      },
      {
        title: 'Staff Management',
        path: '/admin/staff',
        icon: UserCog,
        roles: ADMIN_ONLY,
        permissions: ['staff.view', 'staff.manage'],
      },
      {
        title: 'Settings',
        path: '/admin/settings',
        icon: Settings,
        roles: ADMIN_ONLY,
        permissions: ['settings.manage', 'organization.manage'],
      },
    ],
  },
];

export const getVisibleNavigation = (roleOrOptions, maybePermissions) => {
  // New signature: getVisibleNavigation({ roleKey, permissions, isPlatformAdmin })
  if (roleOrOptions && typeof roleOrOptions === 'object') {
    const { roleKey, permissions = [], isPlatformAdmin = false } = roleOrOptions;
    const permSet = new Set(permissions);
    const hasAll = isPlatformAdmin || roleKey === 'BUSINESS_OWNER';

    return NAVIGATION_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (hasAll) return true;
        if (!item.permissions?.length) return true;
        return item.permissions.some((p) => permSet.has(p));
      }),
    })).filter((section) => section.items.length > 0);
  }

  // Backward-compatible signature: getVisibleNavigation(role, permissions)
  const role = roleOrOptions;
  if (!role && !maybePermissions?.length) return [];
  if (Array.isArray(maybePermissions) && maybePermissions.length > 0) {
    const permSet = new Set(maybePermissions);
    return NAVIGATION_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) =>
        item.permissions?.some((p) => permSet.has(p))
      ),
    })).filter((section) => section.items.length > 0);
  }

  return NAVIGATION_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.roles.includes(role)),
  })).filter((section) => section.items.length > 0);
};
