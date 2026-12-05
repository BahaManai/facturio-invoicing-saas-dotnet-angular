import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { describe, expect, it, beforeEach } from 'vitest';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  let service: NotificationsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideRouter([])],
    });
    service = TestBed.inject(NotificationsService);
  });

  it('adds and dismisses local toast notifications', () => {
    service.notifyLocal('Devis accepté', 'Le client a signé le devis DEV-2026-0001.', 'QuoteAccepted');
    expect(service.toasts().length).toBe(1);
    expect(service.toasts()[0].title).toBe('Devis accepté');

    const toastId = service.toasts()[0].id;
    service.dismissToast(toastId);
    expect(service.toasts().length).toBe(0);
  });
});
