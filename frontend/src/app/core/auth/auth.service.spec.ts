import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { AuthResponse } from '../models/api.models';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should persist session signals on login and clear them on clearSession', () => {
    const mockResponse: AuthResponse = {
      accessToken: 'jwt-access-token',
      accessTokenExpiresAt: '2026-12-04T23:59:00Z',
      refreshToken: 'jwt-refresh-token',
      user: {
        id: 'u1',
        tenantId: 't1',
        firstName: 'Baha',
        lastName: 'Manai',
        fullName: 'Baha Manai',
        email: 'baha@facturio.tn',
        role: 'TenantAdmin',
      },
      tenant: {
        id: 't1',
        name: 'Facturio Studio',
        defaultCurrency: 'TND',
        defaultVatRate: 19,
      },
    };

    service.login({ email: 'baha@facturio.tn', password: 'Password123' }).subscribe();

    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush(mockResponse);

    expect(service.isAuthenticated()).toBe(true);
    expect(service.isAdmin()).toBe(true);
    expect(service.tenant()?.name).toBe('Facturio Studio');
    expect(service.getAccessToken()).toBe('jwt-access-token');

    service.clearSession();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.getAccessToken()).toBeNull();
  });
});
