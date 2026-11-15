import { Component, Injectable, inject, signal } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { RouterOutlet } from '@angular/router';
import { PublicLayoutComponent } from '@layout/public/public-layout.component';
import { PrivateLayoutComponent } from '@layout/private/private-layout.component';
import { LAYOUT_SESSION } from '@core/auth/layout-session';
import { AuthCardComponent } from '@features/auth/ui/auth-card/auth-card.component';
import { UsersCardComponent } from '@features/users/ui/users-card/users-card.component';
import { UserCardComponent } from '@shared/ui/user-card/user-card.component';
import { UserView } from '@shared/models/identity.models';
import { MatButtonModule } from '@angular/material/button';

@Injectable({ providedIn: 'root' })
export class PreviewSession {
  readonly authenticated = signal(false);
  readonly displayName = 'Vista de validación';
  get administrator(): boolean { return this.authenticated(); }
  clear(): void { this.authenticated.set(false); }
}

export const previewUser: UserView = {
  id: 1, username: 'vista', email: 'vista@example.invalid',
  displayName: 'Vista de validación', roles: ['ROLE_ADMIN'], accessLevel: 'ADMIN',
};

@Component({
  selector: 'app-root', standalone: true, imports: [RouterOutlet],
  template: `<router-outlet /><p class="preview-notice">Fixture visual sin API ni autenticación real</p>`,
  styles: [`.preview-notice { position: fixed; bottom: 0; right: 8px; font-size: 11px; margin: 0; color: #64748b; z-index: 3; background: white; }`],
})
export class PreviewRootComponent {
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
  template: `<app-user-card [creating]="true" [allowAccessLevel]="true" returnUrl="/users" returnLabel="Volver a usuarios" />`,
})
export class PreviewCreateUserComponent {}

@Component({
  standalone: true, imports: [UserCardComponent, MatButtonModule],
  template: `<app-user-card [user]="user" returnUrl="/users" returnLabel="Volver a usuarios">
    <button card-actions mat-flat-button type="button" color="warn" (click)="disableRequested.set(true)">Deshabilitar usuario</button>
    @if (disableRequested()) { <p card-actions role="status">Solicitud simulada de deshabilitación; no hay API.</p> }
  </app-user-card>`,
})
export class PreviewUserDetailComponent {
  readonly user = previewUser;
  readonly disableRequested = signal(false);
}

export const previewRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'auth/login' },
  {
    path: 'auth',
    component: PublicLayoutComponent,
    children: [
      { path: 'login', component: PreviewLoginComponent },
      { path: 'register', component: PreviewRegisterComponent },
    ],
  },
  {
    path: '',
    component: PrivateLayoutComponent,
    children: [
      { path: 'profile', component: PreviewProfileComponent },
      { path: 'users/new', component: PreviewCreateUserComponent },
      { path: 'users/:id', component: PreviewUserDetailComponent },
      { path: 'users', component: PreviewUsersComponent },
    ],
  },
  { path: '**', redirectTo: 'auth/login' },
];
