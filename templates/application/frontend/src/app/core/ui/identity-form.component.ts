import { Component, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { IdentityRequest, UserView } from './identity.models';
import { bcryptByteLimit } from './password.validators';

@Component({
  selector: 'app-identity-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  templateUrl: './identity-form.component.html',
})
export class IdentityFormComponent {
  readonly user = input<UserView | null>(null);
  readonly creating = input(false);
  readonly pending = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly saved = output<IdentityRequest>();
  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.maxLength(100)]],
    displayName: ['', [Validators.required, Validators.maxLength(160)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.maxLength(72)]],
  });

  constructor() {
    effect(() => {
      const user = this.user();
      if (user) this.form.patchValue({ username: user.username, displayName: user.displayName, email: user.email });
    });
    effect(() => {
      const password = this.form.controls.password;
      password.setValidators(this.creating()
        ? [Validators.required, Validators.minLength(12), bcryptByteLimit] : []);
      password.updateValueAndValidity({ emitEvent: false });
    });
  }

  submit(): void {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { username, displayName, email, password } = this.form.getRawValue();
    this.saved.emit(this.creating() ? { username, displayName, email, password } : { username, displayName, email });
  }
}
