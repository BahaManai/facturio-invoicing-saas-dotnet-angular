import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { LifecycleStepperComponent } from './lifecycle-stepper.component';

describe('LifecycleStepperComponent', () => {
  it('renders 4 steps for an accepted quote', () => {
    const fixture = TestBed.createComponent(LifecycleStepperComponent);
    fixture.componentRef.setInput('kind', 'quote');
    fixture.componentRef.setInput('status', 'Accepted');
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Brouillon');
    expect(text).toContain('Envoyé');
    expect(text).toContain('Accepté');
    expect(text).toContain('Converti');
  });

  it('highlights overdue state for an overdue invoice', () => {
    const fixture = TestBed.createComponent(LifecycleStepperComponent);
    fixture.componentRef.setInput('kind', 'invoice');
    fixture.componentRef.setInput('status', 'Overdue');
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('En retard');
  });
});
