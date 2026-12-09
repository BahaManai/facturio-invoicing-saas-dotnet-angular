import { FormControl, Validators } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { getControlError, isControlInvalid } from './form-validation.utils';

describe('form-validation.utils', () => {
  it('returns null before touch and French message once touched', () => {
    const ctrl = new FormControl('', [Validators.required, Validators.email]);
    expect(isControlInvalid(ctrl)).toBe(false);
    expect(getControlError(ctrl)).toBeNull();

    ctrl.markAsTouched();
    expect(isControlInvalid(ctrl)).toBe(true);
    expect(getControlError(ctrl)).toContain('obligatoire');

    ctrl.setValue('pas-un-email');
    expect(getControlError(ctrl)).toContain('e-mail valide');

    ctrl.setValue('client@facturio.tn');
    expect(getControlError(ctrl)).toBeNull();
  });

  it('reports min and max numeric bounds accurately', () => {
    const ctrl = new FormControl(400, [Validators.min(0), Validators.max(365)]);
    ctrl.markAsDirty();
    expect(getControlError(ctrl)).toContain('365');
  });
});
