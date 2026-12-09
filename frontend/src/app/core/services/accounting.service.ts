import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { InvoiceStatus, VatSummary } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AccountingService {
  private readonly http = inject(HttpClient);

  getVatSummary(fromDate?: string, toDate?: string): Observable<VatSummary> {
    let params = new HttpParams();
    if (fromDate) params = params.set('fromDate', fromDate);
    if (toDate) params = params.set('toDate', toDate);
    return this.http.get<VatSummary>('/api/accounting/vat-summary', { params });
  }

  exportInvoicesCsv(options?: {
    fromDate?: string;
    toDate?: string;
    status?: InvoiceStatus | '';
  }): Observable<Blob> {
    let params = new HttpParams();
    if (options?.fromDate) params = params.set('fromDate', options.fromDate);
    if (options?.toDate) params = params.set('toDate', options.toDate);
    if (options?.status) params = params.set('status', options.status);
    return this.http.get('/api/accounting/exports/invoices', {
      params,
      responseType: 'blob',
    });
  }

  exportPaymentsCsv(fromDate?: string, toDate?: string): Observable<Blob> {
    let params = new HttpParams();
    if (fromDate) params = params.set('fromDate', fromDate);
    if (toDate) params = params.set('toDate', toDate);
    return this.http.get('/api/accounting/exports/payments', {
      params,
      responseType: 'blob',
    });
  }

  exportClientsCsv(): Observable<Blob> {
    return this.http.get('/api/accounting/exports/clients', {
      responseType: 'blob',
    });
  }

  downloadClientStatementPdf(
    clientId: string,
    fromDate?: string,
    toDate?: string,
  ): Observable<Blob> {
    let params = new HttpParams();
    if (fromDate) params = params.set('fromDate', fromDate);
    if (toDate) params = params.set('toDate', toDate);
    return this.http.get(`/api/clients/${clientId}/statement/pdf`, {
      params,
      responseType: 'blob',
    });
  }
}
