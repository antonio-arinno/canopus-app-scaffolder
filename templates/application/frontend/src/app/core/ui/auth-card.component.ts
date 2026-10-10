import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { APP_BRAND } from './brand';
import { LoginRequest, RegistrationRequest } from './identity.models';
import { bcryptByteLimit } from './password.validators';

@Component({
  selector: 'app-auth-card',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  templateUrl: './auth-card.component.html',
  styleUrl: './auth-card.component.scss',
})
export class AuthCardComponent {
  readonly brand = APP_BRAND;
  readonly registration = input(false);
  readonly pending = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly loginRequested = output<LoginRequest>();
  readonly registrationRequested = output<RegistrationRequest>();
  private readonly passwordVisibleState = signal(false);
  readonly passwordVisible = this.passwordVisibleState.asReadonly();
  readonly form = inject(FormBuilder).nonNullable.group({
    companyName: ['', [Validators.maxLength(160)]],
    displayName: ['', [Validators.maxLength(160)]],
    email: ['', [Validators.email, Validators.maxLength(254)]],
    username: ['', [Validators.required, Validators.maxLength(100)]],
    password: ['', [Validators.required, Validators.maxLength(72)]],
  });

  constructor() {
    effect(() => {
      for (const control of [this.form.controls.companyName, this.form.controls.displayName, this.form.controls.email]) {
        if (this.registration()) control.addValidators(Validators.required);
        else control.removeValidators(Validators.required);
        control.updateValueAndValidity({ emitEvent: false });
      }
      this.form.controls.password.setValidators(this.registration()
        ? [Validators.required, Validators.minLength(12), bcryptByteLimit] : [Validators.required]);
      this.form.controls.password.updateValueAndValidity({ emitEvent: false });
    });
  }

  togglePassword(): void { this.passwordVisibleState.update((visible) => !visible); }
  submit(): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    if (this.registration()) this.registrationRequested.emit(value);
    else this.loginRequested.emit({ username: value.username, password: value.password });
  }
}
