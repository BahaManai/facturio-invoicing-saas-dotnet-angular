import { HttpErrorResponse } from '@angular/common/http';

export type UserRole = 'TenantAdmin' | 'Staff';

export interface AuthUser {
  id: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface AuthTenantSummary {
  id: string;
  name: string;
  defaultCurrency: string;
  defaultVatRate: number;
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  user: AuthUser;
  tenant: AuthTenantSummary;
}

export interface CurrentUserResponse {
  user: AuthUser;
  tenant: AuthTenantSummary;
}

export interface RegisterTenantRequest {
  companyName: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  defaultCurrency: string;
  defaultVatRate: number;
  taxId?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface Client {
  id: string;
  companyName: string;
  contactName: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  taxNumber: string | null;
  defaultPaymentTermsDays: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateClientRequest {
  companyName: string;
  email: string;
  contactName?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  taxNumber?: string | null;
  defaultPaymentTermsDays?: number | null;
  notes?: string | null;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string[]>;
}

export function extractApiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Impossible de contacter le serveur API Facturio. Vérifiez que le backend .NET est démarré.';
    }

    const body = err.error as ProblemDetails | null;
    if (body?.errors) {
      const messages = Object.values(body.errors).flat().filter(Boolean);
      if (messages.length > 0) {
        return messages.join(' ');
      }
    }

    if (body?.detail) {
      return body.detail;
    }

    if (body?.title) {
      return body.title;
    }
  }

  return 'Une erreur inattendue est survenue.';
}
