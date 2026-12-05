import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreateQuoteRequest,
  InvoiceDetail,
  PagedResult,
  QuoteDetail,
  QuoteStatus,
  QuoteSummary,
  UpdateQuoteRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class QuotesService {
  private readonly http = inject(HttpClient);

  getAll(
    filters: { status?: QuoteStatus | ''; search?: string; page?: number; pageSize?: number } = {},
  ): Observable<PagedResult<QuoteSummary>> {
    let params = new HttpParams()
      .set('page', filters.page ?? 1)
      .set('pageSize', filters.pageSize ?? 25);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    return this.http.get<PagedResult<QuoteSummary>>('/api/quotes', { params });
  }

  getById(id: string): Observable<QuoteDetail> {
    return this.http.get<QuoteDetail>(`/api/quotes/${id}`);
  }

  create(req: CreateQuoteRequest): Observable<QuoteDetail> {
    return this.http.post<QuoteDetail>('/api/quotes', req);
  }

  update(id: string, req: UpdateQuoteRequest): Observable<QuoteDetail> {
    return this.http.put<QuoteDetail>(`/api/quotes/${id}`, req);
  }

  send(id: string): Observable<QuoteDetail> {
    return this.http.post<QuoteDetail>(`/api/quotes/${id}/send`, {});
  }

  accept(id: string, acceptedByName?: string): Observable<QuoteDetail> {
    return this.http.post<QuoteDetail>(`/api/quotes/${id}/accept`, {
      acceptedByName: acceptedByName || null,
    });
  }

  reject(id: string): Observable<QuoteDetail> {
    return this.http.post<QuoteDetail>(`/api/quotes/${id}/reject`, {});
  }

  convertToInvoice(id: string, issueImmediately = false): Observable<InvoiceDetail> {
    return this.http.post<InvoiceDetail>(`/api/quotes/${id}/convert-to-invoice`, {
      issueImmediately,
    });
  }

  downloadPdf(id: string): Observable<Blob> {
    return this.http.get(`/api/quotes/${id}/pdf`, { responseType: 'blob' });
  }
}
