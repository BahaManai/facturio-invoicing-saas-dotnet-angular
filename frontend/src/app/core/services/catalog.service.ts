import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CatalogItem,
  CreateCatalogItemRequest,
  PagedResult,
  UpdateCatalogItemRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);

  getAll(search = '', activeOnly = false, page = 1, pageSize = 50): Observable<PagedResult<CatalogItem>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (search.trim()) params = params.set('search', search.trim());
    if (activeOnly) params = params.set('activeOnly', true);
    return this.http.get<PagedResult<CatalogItem>>('/api/catalog-items', { params });
  }

  create(req: CreateCatalogItemRequest): Observable<CatalogItem> {
    return this.http.post<CatalogItem>('/api/catalog-items', req);
  }

  update(id: string, req: UpdateCatalogItemRequest): Observable<CatalogItem> {
    return this.http.put<CatalogItem>(`/api/catalog-items/${id}`, req);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/catalog-items/${id}`);
  }
}
