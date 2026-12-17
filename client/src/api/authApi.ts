import { apiFetch, post } from './httpClient';
import type { AuthResponse, User } from '../types/auth.types';

export function getSession() {
  return apiFetch<AuthResponse>('/api/auth/me');
}

export function login(email: string, password: string) {
  return post<AuthResponse>('/api/auth/login', { email, password });
}

export function register(email: string, password: string, fullName?: string) {
  return post<AuthResponse>('/api/auth/register', { email, password, fullName });
}

export function logout() {
  return post<{ ok: true }>('/api/auth/logout', {});
}

export function forgotPassword(email: string) {
  return post<{ message: string }>('/api/auth/forgot-password', { email });
}

export function resetPassword(token: string, password: string) {
  return post<{ message: string }>('/api/auth/reset-password', { token, password });
}

export type { User };
