import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Truck,
  ShoppingCart,
  MapPin,
  Bell,
  Package,
  FileText,
  BarChart3,
  Users,
  Settings,
  Key,
  Warehouse,
  ListChecks,
} from 'lucide-react';

export type AdminMenuItem = {
  key: string;
  label: string;
  icon?: LucideIcon;
  permission?: string;
  children?: AdminMenuItem[];
};

export const ADMIN_MENU: AdminMenuItem[] = [
  { key: '/admin', icon: LayoutDashboard, label: 'Хянах самбар', permission: 'dashboard:view_dashboard' },
  { key: '/admin/delivery', icon: Truck, label: 'Хүргэлт', permission: 'delivery:view_delivery' },
  { key: '/admin/order', icon: ShoppingCart, label: 'Татан авалт', permission: 'order:view_order' },
  { key: '/admin/region', icon: MapPin, label: 'Бүс', permission: 'region:view_region' },
  { key: '/admin/notification', icon: Bell, label: 'Масс мэдэгдэл', permission: 'notification:view_notification' },
  { key: '/admin/good', icon: Package, label: 'Агуулахын бараа', permission: 'good:view_good' },
  {
    key: 'report',
    icon: FileText,
    label: 'Тайлан',
    permission: 'reports:view_reports',
    children: [
      { key: '/admin/report', label: 'Тайлан', permission: 'log:view_log' },
      { key: '/admin/general', label: 'Ерөнхий тайлан', permission: 'reports:view_reports' },
      { key: '/admin/summary', label: 'Барааны тайлан', permission: 'reports:view_reports' },
    ],
  },
  {
    key: 'user',
    icon: Users,
    label: 'Хэрэглэгч',
    permission: 'log:view_log',
    children: [
      { key: '/admin/user', label: 'Хэрэглэгч нар', permission: 'log:view_log' },
      { key: '/admin/request', label: 'Ирсэн хүсэлтүүд', permission: 'log:view_log' },
    ],
  },
  {
    key: 'settings',
    icon: Settings,
    label: 'Тохиргоо',
    permission: 'settings:view_settings',
    children: [
      { key: '/admin/status', label: 'Хүргэлтийн төлөвүүд', icon: ListChecks, permission: 'status:view_status' },
      { key: '/admin/role', label: 'Эрхийн зохицуулалт', icon: Key, permission: 'role:view_role' },
      { key: '/admin/warehouse', label: 'Агуулах бүртгэх', icon: Warehouse, permission: 'warehouse:view_warehouse' },
    ],
  },
];

export function filterMenuByPermission(items: AdminMenuItem[], perms: string[]): AdminMenuItem[] {
  return items
    .filter((item) => !item.permission || perms.includes(item.permission))
    .map((item) =>
      item.children
        ? { ...item, children: filterMenuByPermission(item.children, perms) }
        : item,
    )
    .filter((item) => !item.children || item.children.length > 0);
}

export function hasAccessToPath(pathname: string, items: AdminMenuItem[], perms: string[]): boolean {
  for (const item of items) {
    if (item.key === pathname) {
      return !item.permission || perms.includes(item.permission);
    }
    if (item.children && hasAccessToPath(pathname, item.children, perms)) return true;
  }
  return false;
}