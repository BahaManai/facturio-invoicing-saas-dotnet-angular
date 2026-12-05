import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreateInvoiceRequest,
  InvoiceDetail,
  InvoiceStatus,
  InvoiceSummary,
  PagedResult,
  Payment,
  RecordPaymentRequest,
  Reminder,
  ReminderLevel,
  UpdateInvoiceRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class InvoicesService {
  private readonly http = inject(HttpClient);

  getAll(
    filters: {
      status?: InvoiceStatus | '';
      overdueOnly?: boolean;
      search?: string;
      page?: number;
      pageSize?: number;
    } = {},
  ): Observable<PagedResult<InvoiceSummary>> {
    let params = new HttpParams()
      .set('page', filters.page ?? 1)
      .set('pageSize', filters.pageSize ?? 25);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.overdueOnly) params = params.set('overdueOnly', true);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    return this.http.get<PagedResult<InvoiceSummary>>('/api/invoices', { params });
  }

  getById(id: string): Observable<InvoiceDetail> {
    return this.http.get<InvoiceDetail>(`/api/invoices/${id}`);
  }

  create(req: CreateInvoiceRequest): Observable<InvoiceDetail> {
    return this.http.post<InvoiceDetail>('/api/invoices', req);
  }

  update(id: string, req: UpdateInvoiceRequest): Observable<InvoiceDetail> {
    return this.http.put<InvoiceDetail>(`/api/invoices/${id}`, req);
  }

  issue(id: string): Observable<InvoiceDetail> {
    return this.http.post<InvoiceDetail>(`/api/invoices/${id}/issue`, {});
  }

  cancel(id: string): Observable<InvoiceDetail> {
    return this.http.post<InvoiceDetail>(`/api/invoices/${id}/cancel`, {});
  }

  sendEmail(id: string, customMessage?: string): Observable<void> {
    return this.http.post<void>(`/api/invoices/${id}/send-email`, {
      customMessage: customMessage || null,
    });
  }

  downloadPdf(id: string): Observable<Blob> {
    return this.http.get(`/api/invoices/${id}/pdf`, { responseType: 'blob' });
  }

  recordPayment(invoiceId: string, req: RecordPaymentRequest): Observable<Payment> {
    return this.http.post<Payment>(`/api/invoices/${invoiceId}/payments`, req);
  }

  generateReminder(invoiceId: string, level?: ReminderLevel): Observable<Reminder> {
    return this.http.post<Reminder>(`/api/invoices/${invoiceId}/reminders/generate`, {
      level: level ?? null,
    });
  }
}
