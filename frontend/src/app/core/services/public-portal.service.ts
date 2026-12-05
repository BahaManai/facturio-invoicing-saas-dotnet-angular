import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PublicInvoice, PublicQuote } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class PublicPortalService {
  private readonly http = inject(HttpClient);

  getQuote(token: string): Observable<PublicQuote> {
    return this.http.get<PublicQuote>(`/api/public/quotes/${encodeURIComponent(token)}`);
  }

  downloadQuotePdf(token: string): Observable<Blob> {
    return this.http.get(`/api/public/quotes/${encodeURIComponent(token)}/pdf`, {
      responseType: 'blob',
    });
  }

  acceptQuote(token: string, clientName?: string): Observable<PublicQuote> {
    return this.http.post<PublicQuote>(`/api/public/quotes/${encodeURIComponent(token)}/accept`, {
      clientName: clientName || null,
    });
  }

  rejectQuote(token: string, clientName?: string): Observable<PublicQuote> {
    return this.http.post<PublicQuote>(`/api/public/quotes/${encodeURIComponent(token)}/reject`, {
      clientName: clientName || null,
    });
  }

  getInvoice(token: string): Observable<PublicInvoice> {
    return this.http.get<PublicInvoice>(`/api/public/invoices/${encodeURIComponent(token)}`);
  }

  downloadInvoicePdf(token: string): Observable<Blob> {
    return this.http.get(`/api/public/invoices/${encodeURIComponent(token)}/pdf`, {
      responseType: 'blob',
    });
  }
}
