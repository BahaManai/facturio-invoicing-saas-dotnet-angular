import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, of, tap } from 'rxjs';
import {
  AuthResponse,
  AuthTenantSummary,
  AuthUser,
  CurrentUserResponse,
  LoginRequest,
  RegisterTenantRequest,
} from '../models/api.models';

const ACCESS_TOKEN_KEY = 'facturio_access_token';
const REFRESH_TOKEN_KEY = 'facturio_refresh_token';
const USER_KEY = 'facturio_user';
const TENANT_KEY = 'facturio_tenant';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _user = signal<AuthUser | null>(this.readJson<AuthUser>(USER_KEY));
  private readonly _tenant = signal<AuthTenantSummary | null>(
    this.readJson<AuthTenantSummary>(TENANT_KEY),
  );
  private readonly _accessToken = signal<string | null>(this.readStorage(ACCESS_TOKEN_KEY));

  readonly user = this._user.asReadonly();
  readonly tenant = this._tenant.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._accessToken() && this._user()));
  readonly isAdmin = computed(() => this._user()?.role === 'TenantAdmin');

  getAccessToken(): string | null {
    return this._accessToken();
  }

  getRefreshToken(): string | null {
    return this.readStorage(REFRESH_TOKEN_KEY);
  }

  registerTenant(request: RegisterTenantRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/register-tenant', request)
      .pipe(tap((res) => this.persistSession(res)));
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/login', request)
      .pipe(tap((res) => this.persistSession(res)));
  }

  refreshTokens(): Observable<AuthResponse> {
    const refreshToken = this.getRefreshToken();
    return this.http
      .post<AuthResponse>('/api/auth/refresh', { refreshToken })
      .pipe(tap((res) => this.persistSession(res)));
  }

  loadMe(): Observable<CurrentUserResponse | null> {
    if (!this._accessToken()) {
      return of(null);
    }

    return this.http.get<CurrentUserResponse>('/api/auth/me').pipe(
      tap((res) => {
        this._user.set(res.user);
        this._tenant.set(res.tenant);
        this.writeJson(USER_KEY, res.user);
        this.writeJson(TENANT_KEY, res.tenant);
      }),
      catchError(() => {
        this.clearSession();
        return of(null);
      }),
    );
  }

  logout(): void {
    const refreshToken = this.getRefreshToken();
    if (refreshToken && this._accessToken()) {
      this.http
        .post('/api/auth/logout', { refreshToken })
        .pipe(catchError(() => of(null)))
        .subscribe();
    }

    this.clearSession();
    void this.router.navigateByUrl('/login');
  }

  clearSession(): void {
    this._accessToken.set(null);
    this._user.set(null);
    this._tenant.set(null);
    this.removeStorage(ACCESS_TOKEN_KEY);
    this.removeStorage(REFRESH_TOKEN_KEY);
    this.removeStorage(USER_KEY);
    this.removeStorage(TENANT_KEY);
  }

  private persistSession(res: AuthResponse): void {
    this._accessToken.set(res.accessToken);
    this._user.set(res.user);
    this._tenant.set(res.tenant);
    this.writeStorage(ACCESS_TOKEN_KEY, res.accessToken);
    this.writeStorage(REFRESH_TOKEN_KEY, res.refreshToken);
    this.writeJson(USER_KEY, res.user);
    this.writeJson(TENANT_KEY, res.tenant);
  }

  private readStorage(key: string): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  private removeStorage(key: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
  }

  private readJson<T>(key: string): T | null {
    const raw = this.readStorage(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  private writeJson(key: string, value: unknown): void {
    this.writeStorage(key, JSON.stringify(value));
  }
}
