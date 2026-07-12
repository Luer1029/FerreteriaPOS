import type { UserRole } from '../types/user';

export type Permission =
  | 'manage_users'
  | 'manage_settings'
  | 'manage_backups'
  | 'view_advanced_reports'
  | 'manage_products'
  | 'adjust_inventory'
  | 'view_categories'
  | 'view_suppliers'
  | 'register_purchases'
  | 'view_purchase_history'
  | 'register_sales'
  | 'view_sale_history'
  | 'manage_cash_register'
  | 'create_sale_return'
  | 'print_sale_ticket'
  | 'share_sale_ticket'
  | 'manage_customers'
  | 'view_customers'
  | 'create_credit_sale'
  | 'view_credit_accounts'
  | 'create_customer_payment'
  | 'view_dashboard';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    'manage_users',
    'manage_settings',
    'manage_backups',
    'view_advanced_reports',
    'manage_products',
    'adjust_inventory',
    'view_categories',
    'view_suppliers',
    'register_purchases',
    'view_purchase_history',
    'register_sales',
    'view_sale_history',
    'manage_cash_register',
    'create_sale_return',
    'print_sale_ticket',
    'share_sale_ticket',
    'manage_customers',
    'view_customers',
    'create_credit_sale',
    'view_credit_accounts',
    'create_customer_payment',
    'view_dashboard'
  ],
  cashier: [
    'view_dashboard',
    'register_sales',
    'view_sale_history',
    'manage_cash_register',
    'create_sale_return',
    'print_sale_ticket',
    'share_sale_ticket',
    'manage_customers',
    'view_customers',
    'create_credit_sale',
    'view_credit_accounts',
    'create_customer_payment'
  ],
  inventory: [
    'view_dashboard',
    'manage_products',
    'adjust_inventory',
    'view_categories',
    'view_suppliers',
    'register_purchases',
    'view_purchase_history',
    'view_customers'
  ]
};

export function canRole(role: UserRole | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}
