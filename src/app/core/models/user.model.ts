import { AuthUser } from './auth.model';

export type UserRole = AuthUser['role'];

export interface User {
  id: string;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserPayload {
  role?: UserRole;
  active?: boolean;
  password?: string;
}