import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Client, CreateClientRequest, PagedResult } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ClientsService {
  private readonly http = inject(HttpClient);

  getClients(search = '', page = 1, pageSize = 20): Observable<PagedResult<Client>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (search.trim()) {
      params = params.set('search', search.trim());
    }
    return this.http.get<PagedResult<Client>>('/api/clients', { params });
  }

  createClient(request: CreateClientRequest): Observable<Client> {
    return this.http.post<Client>('/api/clients', request);
  }

  updateClient(id: string, request: CreateClientRequest): Observable<Client> {
    return this.http.put<Client>(`/api/clients/${id}`, request);
  }

  deleteClient(id: string): Observable<void> {
    return this.http.delete<void>(`/api/clients/${id}`);
  }
}
