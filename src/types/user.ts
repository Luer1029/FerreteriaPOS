export type UserRole = 'admin' | 'cashier' | 'inventory';

export interface User {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthenticatedUser extends User {}

export interface CreateUserInput {
  name: string;
  username: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserInput {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  isActive: boolean;
  password?: string;
}
