import { Component, Injectable, inject, signal } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { AppShellComponent } from './app/core/ui/app-shell.component';
import { AuthCardComponent } from './app/core/ui/auth-card.component';
import { UsersCardComponent } from './app/core/ui/users-card.component';
import { UserCardComponent } from './app/core/ui/user-card.component';
import { UserView } from './app/core/ui/identity.models';

@Injectable({ providedIn: 'root' })
export class PreviewSession {
  readonly authenticated = signal(false);
}

export const previewUser: UserView = {
  id: 1, username: 'vista', email: 'vista@example.invalid',
  displayName: 'Vista de validación', roles: ['ROLE_ADMIN'],
};

@Component({
  selector: 'app-root', standalone: true, imports: [AppShellComponent],
  template: `
    <app-shell [authenticated]="session.authenticated()" [administrator]="session.authenticated()"
      [displayName]="'Vista de validación'" (logout)="logout()" />
    <p class="preview-notice">Fixture visual sin API ni autenticación real</p>`,
  styles: [`.preview-notice { position: fixed; bottom: 0; right: 8px; font-size: 11px; margin: 0; color: #64748b; z-index: 3; background: white; }`],
})
export class PreviewRootComponent {
  readonly session = inject(PreviewSession);
  private readonly router = inject(Router);
  logout(): void { this.session.authenticated.set(false); void this.router.navigateByUrl('/auth/login'); }
}

@Component({
  standalone: true, imports: [AuthCardComponent],
  template: `<app-auth-card (loginRequested)="enter()" />`,
})
export class PreviewLoginComponent {
  private readonly session = inject(PreviewSession);
  private readonly router = inject(Router);
  enter(): void { this.session.authenticated.set(true); void this.router.navigateByUrl('/profile'); }
}

@Component({
  standalone: true, imports: [AuthCardComponent],
  template: `<app-auth-card [registration]="true" />`,
})
export class PreviewRegisterComponent {}

@Component({
  standalone: true, imports: [UsersCardComponent],
  template: `<app-users-card [users]="users" [administrator]="true" [totalElements]="1" />`,
})
export class PreviewUsersComponent { readonly users = [previewUser]; }

@Component({
  standalone: true, imports: [UserCardComponent],
  template: `<app-user-card [user]="user" [ownProfile]="true" />`,
})
export class PreviewProfileComponent { readonly user = previewUser; }

@Component({
  standalone: true, imports: [UserCardComponent],
  template: `<app-user-card [creating]="true" />`,
})
export class PreviewCreateUserComponent {}

@Component({
  standalone: true, imports: [UserCardComponent],
  template: `<app-user-card [user]="user" />`,
})
export class PreviewUserDetailComponent { readonly user = previewUser; }

export const previewRoutes: Routes = [
  { path: 'auth/login', component: PreviewLoginComponent },
  { path: 'auth/register', component: PreviewRegisterComponent },
  { path: 'profile', component: PreviewProfileComponent },
  { path: 'users/new', component: PreviewCreateUserComponent },
  { path: 'users/:id', component: PreviewUserDetailComponent },
  { path: 'users', component: PreviewUsersComponent },
  { path: '', pathMatch: 'full', redirectTo: 'auth/login' },
  { path: '**', redirectTo: 'auth/login' },
];
