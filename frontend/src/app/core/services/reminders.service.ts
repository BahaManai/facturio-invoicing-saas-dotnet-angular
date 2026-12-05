import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  OverdueScanSummary,
  PagedResult,
  Reminder,
  ReminderLevel,
  ReminderStatus,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class RemindersService {
  private readonly http = inject(HttpClient);

  getAll(
    filters: { status?: ReminderStatus | ''; level?: ReminderLevel | ''; page?: number; pageSize?: number } = {},
  ): Observable<PagedResult<Reminder>> {
    let params = new HttpParams()
      .set('page', filters.page ?? 1)
      .set('pageSize', filters.pageSize ?? 25);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.level) params = params.set('level', filters.level);
    return this.http.get<PagedResult<Reminder>>('/api/reminders', { params });
  }

  update(id: string, subject: string, content: string): Observable<Reminder> {
    return this.http.put<Reminder>(`/api/reminders/${id}`, { subject, content });
  }

  send(id: string): Observable<Reminder> {
    return this.http.post<Reminder>(`/api/reminders/${id}/send`, {});
  }

  runOverdueScan(): Observable<OverdueScanSummary> {
    return this.http.post<OverdueScanSummary>('/api/reminders/run-overdue-scan', {});
  }
}
