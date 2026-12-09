import { AbstractControl } from '@angular/forms';

export function isControlInvalid(control: AbstractControl | null | undefined): boolean {
  return Boolean(control && control.invalid && (control.dirty || control.touched));
}

export function getControlError(
  control: AbstractControl | null | undefined,
  patternMessage = 'Format invalide.',
): string | null {
  if (!isControlInvalid(control) || !control?.errors) {
    return null;
  }

  const errors = control.errors;
  if (errors['required']) {
    return 'Ce champ est obligatoire.';
  }
  if (errors['email']) {
    return 'Veuillez saisir une adresse e-mail valide.';
  }
  if (errors['minlength']) {
    const req = (errors['minlength'] as { requiredLength: number }).requiredLength;
    return `Minimum ${req} caractères requis.`;
  }
  if (errors['maxlength']) {
    const max = (errors['maxlength'] as { requiredLength: number }).requiredLength;
    return `Maximum ${max} caractères autorisés.`;
  }
  if (errors['min']) {
    const min = (errors['min'] as { min: number }).min;
    return `La valeur minimale autorisée est ${min}.`;
  }
  if (errors['max']) {
    const max = (errors['max'] as { max: number }).max;
    return `La valeur maximale autorisée est ${max}.`;
  }
  if (errors['pattern']) {
    return patternMessage;
  }

  return 'Valeur invalide.';
}
