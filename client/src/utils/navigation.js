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
      },
      {
        title: 'Orders',
        path: '/restaurant/orders',
        icon: ClipboardList,
        roles: RESTAURANT_ROLES,
      },
      {
        title: 'Kitchen Display',
        path: '/restaurant/kitchen',
        icon: ChefHat,
        roles: RESTAURANT_ROLES,
      },
      {
        title: 'Menu Management',
        path: '/restaurant/menu',
        icon: BookOpen,
        roles: ADMIN_ONLY,
      },
      {
        title: 'Restaurant Billing',
        path: '/billing/restaurant',
        icon: UtensilsCrossed,
        roles: RESTAURANT_ROLES,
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
      },
      {
        title: 'Room Service',
        path: '/rooms/room-service',
        icon: ConciergeBell,
        roles: RESTAURANT_ROLES,
      },
      {
        title: 'Bookings',
        path: '/bookings',
        icon: CalendarCheck,
        roles: MANAGEMENT_ROLES,
      },
      {
        title: 'Guests',
        path: '/guests',
        icon: Users,
        roles: MANAGEMENT_ROLES,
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
      },
      {
        title: 'Reports',
        path: '/reports',
        icon: BarChart3,
        roles: MANAGEMENT_ROLES,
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
      },
      {
        title: 'Staff Management',
        path: '/admin/staff',
        icon: UserCog,
        roles: ADMIN_ONLY,
      },
      {
        title: 'Settings',
        path: '/admin/settings',
        icon: Settings,
        roles: ADMIN_ONLY,
      },
    ],
  },
];

export const getVisibleNavigation = (role) => {
  if (!role) return [];
  return NAVIGATION_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.roles.includes(role)),
  })).filter((section) => section.items.length > 0);
};
