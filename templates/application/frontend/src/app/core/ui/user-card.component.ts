import { Component, input, output } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatButtonModule } from '@angular/material/button';
import { IdentityFormComponent } from './identity-form.component';
import { PasswordFormComponent } from './password-form.component';
import { IdentityRequest, PasswordChangeRequest, UserView } from './identity.models';

@Component({
  selector: 'app-user-card',
  standalone: true,
  imports: [MatCardModule, MatProgressBarModule, MatButtonModule, IdentityFormComponent, PasswordFormComponent],
  templateUrl: './user-card.component.html',
})
export class UserCardComponent {
  readonly user = input<UserView | null>(null);
  readonly creating = input(false);
  readonly ownProfile = input(false);
  readonly loading = input(false);
  readonly pending = input(false);
  readonly error = input('');
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly passwordPending = input(false);
  readonly passwordError = input('');
  readonly passwordFieldErrors = input<Readonly<Record<string, string>>>({});
  readonly identitySaved = output<IdentityRequest>();
  readonly passwordChanged = output<PasswordChangeRequest>();
  readonly retry = output<void>();
}
