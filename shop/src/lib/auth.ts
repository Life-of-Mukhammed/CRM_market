'use client';
import { Customer } from '@/types';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('shop_token');
}

export function getCustomer(): Customer | null {
  if (typeof window === 'undefined') return null;
  const data = localStorage.getItem('shop_customer');
  if (!data) return null;
  try { return JSON.parse(data); } catch { return null; }
}

export function setAuth(token: string, customer: Customer) {
  localStorage.setItem('shop_token', token);
  localStorage.setItem('shop_customer', JSON.stringify(customer));
}

export function clearAuth() {
  localStorage.removeItem('shop_token');
  localStorage.removeItem('shop_customer');
}

export function isAuthenticated(): boolean {
  return !!getToken();
}
