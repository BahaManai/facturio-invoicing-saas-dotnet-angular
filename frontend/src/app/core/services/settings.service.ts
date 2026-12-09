import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AuditLogEntry,
  CreateTeamUserRequest,
  PagedResult,
  TeamUser,
  TenantProfile,
  UpdateTenantProfileRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);

  getCurrentTenant(): Observable<TenantProfile> {
    return this.http.get<TenantProfile>('/api/tenants/current');
  }

  updateCurrentTenant(req: UpdateTenantProfileRequest): Observable<TenantProfile> {
    return this.http.put<TenantProfile>('/api/tenants/current', req);
  }

  uploadLogo(file: File): Observable<TenantProfile> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<TenantProfile>('/api/tenants/current/logo', formData);
  }

  deleteLogo(): Observable<TenantProfile> {
    return this.http.delete<TenantProfile>('/api/tenants/current/logo');
  }

  getUsers(): Observable<TeamUser[]> {
    return this.http.get<TeamUser[]>('/api/users');
  }

  createUser(req: CreateTeamUserRequest): Observable<TeamUser> {
    return this.http.post<TeamUser>('/api/users', req);
  }

  setUserStatus(userId: string, isActive: boolean): Observable<TeamUser> {
    return this.http.patch<TeamUser>(`/api/users/${userId}/status`, { isActive });
  }

  getAuditLogs(page = 1, pageSize = 25): Observable<PagedResult<AuditLogEntry>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<AuditLogEntry>>('/api/audit-logs', { params });
  }
}
