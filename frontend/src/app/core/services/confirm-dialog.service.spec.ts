import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ConfirmDialogService } from './confirm-dialog.service';

describe('ConfirmDialogService', () => {
  it('resolves true when confirmed and false when cancelled', async () => {
    const service = TestBed.inject(ConfirmDialogService);

    const p1 = service.confirm({ title: 'Archiver ?', message: 'Test' });
    expect(service.pending()?.title).toBe('Archiver ?');
    service.respond(true);
    expect(await p1).toBe(true);
    expect(service.pending()).toBeNull();

    const p2 = service.confirm({ title: 'Annuler ?', message: 'Test 2' });
    service.respond(false);
    expect(await p2).toBe(false);
  });
});
