import { Component, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSelectModule } from '@angular/material/select';
import { IdentityRequest, UserView } from '@shared/models/identity.models';
import { AccessLevel, ACCESS_LEVEL_DESCRIPTIONS } from '@shared/models/access-level';
import { bcryptByteLimit } from '@shared/validators/password.validators';

@Component({
  selector: 'app-identity-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatSelectModule],
  templateUrl: './identity-form.component.html',
})
export class IdentityFormComponent {
  readonly user = input<UserView | null>(null);
  readonly creating = input(false);
  readonly allowAccessLevel = input(false);
  readonly pending = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly saved = output<IdentityRequest>();
  protected readonly levelDescriptions = ACCESS_LEVEL_DESCRIPTIONS;
  readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.maxLength(100)]],
    displayName: ['', [Validators.required, Validators.maxLength(160)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.maxLength(72)]],
    accessLevel: ['USER' as AccessLevel, Validators.required],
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
    const { username, displayName, email, password, accessLevel } = this.form.getRawValue();
    this.saved.emit(this.creating()
      ? { username, displayName, email, password, ...(this.allowAccessLevel() ? { accessLevel } : {}) }
      : { username, displayName, email });
  }
}
