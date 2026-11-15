import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { PublicLayoutComponent } from '@layout/public/public-layout.component';
import { PrivateLayoutComponent } from '@layout/private/private-layout.component';
import { LAYOUT_SESSION } from '@core/auth/layout-session';
import { AuthCardComponent } from '@features/auth/ui/auth-card/auth-card.component';
import { IdentityFormComponent } from '@shared/ui/identity-form/identity-form.component';
import { PasswordFormComponent } from '@shared/ui/password-form/password-form.component';
import { UsersCardComponent } from '@features/users/ui/users-card/users-card.component';
import { UserCardComponent } from '@shared/ui/user-card/user-card.component';
import { AccessLevelDialogComponent } from '@features/users/ui/access-level-dialog/access-level-dialog.component';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { IdentityRequest, LoginRequest } from '@shared/models/identity.models';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NotificationService } from '@core/notifications/notification.service';
import { FormStateService } from '@core/ui/form-state.service';
import { FormValidationService } from '@core/ui/form-validation.service';
import { RequestStateService } from '@core/ui/request-state.service';
import { FormControl, Validators } from '@angular/forms';
import { PreviewUserDetailComponent, previewRoutes, previewUser } from './preview';

describe('bundled identity UI', () => {
  it('uses the bundled Material error snackbar configuration', () => {
    const calls: unknown[][] = [];
    TestBed.configureTestingModule({ providers: [
      { provide: MatSnackBar, useValue: { open: (...args: unknown[]) => calls.push(args) } }
    ] });
    TestBed.inject(NotificationService).error('No se pudo completar la operación.');
    TestBed.inject(NotificationService).success('Operación completada.');
    expect(calls).toEqual([[
      'No se pudo completar la operación.', 'Cerrar',
      { duration: 5000, horizontalPosition: 'center', verticalPosition: 'bottom', panelClass: ['app-snackbar-error'] }
    ], [
      'Operación completada.', 'Cerrar',
      { duration: 3500, horizontalPosition: 'center', verticalPosition: 'bottom', panelClass: ['app-snackbar-success'] }
    ]]);
  });

  it('isolates form state per operation and emits one success or error notification', () => {
    const calls: unknown[][] = [];
    TestBed.configureTestingModule({ providers: [
      { provide: MatSnackBar, useValue: { open: (...args: unknown[]) => calls.push(args) } }
    ] });
    const forms = TestBed.inject(FormStateService);
    const login = forms.createState();
    const registration = forms.createState();
    const oldRequest = login.start();
    const currentRequest = login.start();
    login.fail(oldRequest, 'Respuesta obsoleta');
    expect(login.pending()).toBe(true);
    expect(login.error()).toBe('');
    expect(registration.pending()).toBe(false);
    login.fail(currentRequest, 'Usuario no disponible', { username: 'Ya existe.' });
    expect(login.pending()).toBe(false);
    expect(login.fieldErrors()).toEqual({ username: 'Ya existe.' });
    expect(registration.error()).toBe('');
    login.succeed(currentRequest, 'Guardado');
    expect(calls).toHaveLength(1);
    login.succeed(login.start(), 'Guardado');
    expect(calls).toHaveLength(2);
  });

  it('keeps request state isolated and ignores completion of a superseded request', () => {
    const requests = TestBed.inject(RequestStateService);
    const list = requests.createState();
    const profile = requests.createState();
    const first = list.start();
    const latest = list.start();
    list.finish(first);
    expect(list.loading()).toBe(true);
    list.fail(latest, 'No tienes permisos para realizar esta operación.');
    expect(list.loading()).toBe(false);
    expect(list.error()).toContain('permisos');
    expect(profile.loading()).toBe(false);
    expect(profile.error()).toBe('');
  });

  it('centralizes touched-control and server field validation messages', () => {
    const validation = new FormValidationService();
    const control = new FormControl('', Validators.required);
    expect(validation.getErrorMessage(control)).toBeNull();
    control.markAsTouched();
    expect(validation.getErrorMessage(control)).toBe('Este campo es obligatorio.');
    expect(validation.getErrorMessage(control, 'Este usuario ya existe.')).toBe('Este usuario ya existe.');
  });
  it('bootstraps and navigates the root redirect without invalid route configuration', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(previewRoutes)] });
    const router = TestBed.inject(Router);
    expect(await router.navigateByUrl('/')).toBe(true);
    expect(router.url).toBe('/auth/login');
  });

  it('public layout has only the public brand, welcome menu, outlet and footer', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(PublicLayoutComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Atlas');
    expect(fixture.nativeElement.querySelector('.brand-mark').textContent.trim()).toBe('A');
    expect(fixture.nativeElement.querySelector('button[aria-label="Alternar navegación"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/users"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.public-toolbar')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.welcome-button').textContent).toContain('Bienvenido');
    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.app-footer').textContent).toContain('Atlas');
  });

  it('private layout offers navigation by permissions and adapts to mobile', async () => {
    const breakpoint = new BehaviorSubject({ matches: false, breakpoints: {} });
    const session = { displayName: 'Ada Lovelace', administrator: false, clear: () => undefined };
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: LAYOUT_SESSION, useValue: session },
      { provide: BreakpointObserver, useValue: { observe: () => breakpoint } },
    ] });
    const fixture = TestBed.createComponent(PrivateLayoutComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.public-toolbar')).toBeNull();
    expect(fixture.nativeElement.querySelector('.welcome-button')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/users"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.account-pill').getAttribute('aria-label')).toBe('Cuenta de Ada Lovelace');
    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
    breakpoint.next({ matches: true, breakpoints: {} });
    fixture.detectChanges();
    expect(fixture.componentInstance.mobile()).toBe(true);
    expect(fixture.componentInstance.navigationOpen()).toBe(false);
    fixture.componentInstance.toggleNavigation();
    expect(fixture.componentInstance.navigationOpen()).toBe(true);
    fixture.componentInstance.closeMobileNavigation();
    expect(fixture.componentInstance.navigationOpen()).toBe(false);
  });

  it('shows user navigation for an administrator', () => {
    const session = { displayName: 'Ada Lovelace', administrator: true, clear: () => undefined };
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: LAYOUT_SESSION, useValue: session },
      { provide: BreakpointObserver, useValue: { observe: () => new BehaviorSubject({ matches: false, breakpoints: {} }) } },
    ] });
    const fixture = TestBed.createComponent(PrivateLayoutComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/users"]')).not.toBeNull();
  });

  it('login emits only credentials, rejects invalid input and prevents duplicate pending submission', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AuthCardComponent);
    fixture.detectChanges();
    const values: LoginRequest[] = [];
    expect(fixture.nativeElement.querySelectorAll('mat-card-footer button[type="submit"]')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('mat-card-footer a')).toBeNull();
    fixture.componentInstance.loginRequested.subscribe((request) => values.push(request));
    fixture.componentInstance.submit();
    expect(values).toHaveLength(0);
    fixture.componentInstance.form.patchValue({ username: 'vista', password: crypto.randomUUID() });
    fixture.componentInstance.submit();
    expect(Object.keys(values[0]).sort()).toEqual(['password', 'username']);
    fixture.componentRef.setInput('pending', true);
    fixture.detectChanges();
    fixture.componentInstance.submit();
    expect(values).toHaveLength(1);
  });

  it('registration requires company/identity and enforces UTF-8 password bytes', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AuthCardComponent);
    fixture.componentRef.setInput('registration', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('mat-card-footer button[type="submit"]')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('mat-card-footer a')).toBeNull();
    fixture.componentInstance.form.patchValue({ username: 'vista', password: crypto.randomUUID() });
    expect(fixture.componentInstance.form.invalid).toBe(true);
    fixture.componentInstance.form.patchValue({ companyName: 'Prueba', displayName: 'Vista', email: 'vista@example.invalid' });
    expect(fixture.componentInstance.form.valid).toBe(true);
    fixture.componentInstance.form.controls.password.setValue('é'.repeat(37));
    expect(fixture.componentInstance.form.controls.password.hasError('passwordBytes')).toBe(true);
    fixture.componentRef.setInput('registration', false);
    fixture.detectChanges();
    expect(fixture.componentInstance.form.controls.password.valid).toBe(true);
  });

  it('keeps field errors inline without duplicating general errors or producing side effects', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AuthCardComponent);
    fixture.componentRef.setInput('error', 'No se pudo iniciar sesión');
    fixture.componentRef.setInput('fieldErrors', { username: 'Usuario no disponible' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Usuario no disponible');
    expect(fixture.nativeElement.textContent).not.toContain('No se pudo iniciar sesión');
    fixture.componentInstance.togglePassword();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[formControlName="password"]').type).toBe('text');
  });

  it('user creation requires explicit password; profile payload omits credentials', () => {
    const fixture = TestBed.createComponent(IdentityFormComponent);
    fixture.componentRef.setInput('user', previewUser);
    fixture.detectChanges();
    const requests: unknown[] = [];
    fixture.componentInstance.saved.subscribe((value) => requests.push(value));
    fixture.componentInstance.submit();
    expect(requests).toEqual([{ username: 'vista', displayName: previewUser.displayName, email: previewUser.email }]);
    fixture.componentRef.setInput('creating', true);
    fixture.detectChanges();
    expect(fixture.componentInstance.form.invalid).toBe(true);
    fixture.componentInstance.form.controls.password.setValue(crypto.randomUUID());
    expect(fixture.componentInstance.form.valid).toBe(true);
  });

  it('password change validates current password and can clear secrets after success', () => {
    const fixture = TestBed.createComponent(PasswordFormComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.form.invalid).toBe(true);
    fixture.componentInstance.form.setValue({ currentPassword: crypto.randomUUID(), newPassword: crypto.randomUUID() });
    expect(fixture.componentInstance.form.valid).toBe(true);
    fixture.componentInstance.reset();
    expect(fixture.componentInstance.form.getRawValue()).toEqual({ currentPassword: '', newPassword: '' });
  });

  it('user list supports loading, error, empty, typed rows and server pagination', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(UsersCardComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hay usuarios');
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('error', 'Error de carga');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Error de carga');
    fixture.componentRef.setInput('error', '');
    fixture.componentRef.setInput('users', [previewUser]);
    fixture.componentRef.setInput('totalElements', 60);
    fixture.componentRef.setInput('administrator', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(previewUser.email);
    expect(fixture.componentInstance.trackUser(0, previewUser)).toBe(1);
    expect(fixture.nativeElement.querySelector('a[href="/users/new"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.mat-column-actions')).toBeNull();
    expect(fixture.nativeElement.querySelector('button[aria-label^="Eliminar"]')).toBeNull();
    const row = fixture.nativeElement.querySelector('tr[role="link"]');
    expect(row.getAttribute('aria-label')).toBe(previewUser.username);
    expect(row.tabIndex).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('Usuarios por página');
    const pages: unknown[] = [];
    fixture.componentInstance.pageChanged.subscribe((event) => pages.push(event));
    fixture.componentInstance.pageChanged.emit({ pageIndex: 1, pageSize: 20, length: 60 });
    expect(pages).toEqual([{ pageIndex: 1, pageSize: 20, length: 60 }]);
  });

  it('whole user rows navigate from cells and keyboard but not while loading', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(previewRoutes)] });
    const fixture = TestBed.createComponent(UsersCardComponent);
    fixture.componentRef.setInput('users', [previewUser]);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const row = fixture.nativeElement.querySelector('tr[role="link"]');
    row.querySelector('.mat-column-email').click();
    await fixture.whenStable();
    expect(router.url).toBe('/users/1');
    await router.navigateByUrl('/auth/login');
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await fixture.whenStable();
    expect(router.url).toBe('/users/1');
    await router.navigateByUrl('/auth/login');
    row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    await fixture.whenStable();
    expect(router.url).toBe('/users/1');
    await router.navigateByUrl('/auth/login');
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    row.click();
    await fixture.whenStable();
    expect(router.url).toBe('/auth/login');
    expect(row.tabIndex).toBe(-1);
  });

  it('profile shows password form; another user detail does not', () => {
    const fixture = TestBed.createComponent(UserCardComponent);
    fixture.componentRef.setInput('user', previewUser);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-password-form')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain(previewUser.email);
    fixture.componentRef.setInput('ownProfile', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-password-form')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.detail-section')).toHaveLength(2);
  });

  it('detail displays access level and preserves real roles when present or absent', () => {
    const fixture = TestBed.createComponent(UserCardComponent);
    fixture.componentRef.setInput('user', previewUser);
    fixture.detectChanges();
    expect(Array.from(fixture.nativeElement.querySelectorAll('dt'), (field: Element) => field.textContent))
      .toEqual(['Usuario', 'Nombre', 'Email', 'Roles', 'Nivel de acceso']);
    expect(fixture.nativeElement.querySelector('dd').textContent).toBe(previewUser.username);
    expect(fixture.nativeElement.querySelector('.role-list li').textContent).toBe('ROLE_ADMIN');
    expect(fixture.nativeElement.textContent).toContain('Administrador');
    fixture.componentRef.setInput('user', { ...previewUser, roles: [] });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('section[aria-label="Acceso"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Nivel de acceso');
    expect(fixture.nativeElement.querySelector('.single-section')).not.toBeNull();
    fixture.componentRef.setInput('creating', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-identity-form')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('section[aria-label="Acceso"]')).toBeNull();
  });

  it('administrative creation offers USER by default and emits it; public registration omits it', () => {
    const fixture = TestBed.createComponent(IdentityFormComponent);
    fixture.componentRef.setInput('creating', true);
    fixture.componentRef.setInput('allowAccessLevel', true);
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector('mat-select');
    expect(select).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Acceso a las funciones habituales');
    const emitted: IdentityRequest[] = [];
    fixture.componentInstance.saved.subscribe(value => emitted.push(value));
    fixture.componentInstance.form.patchValue({
      username: 'test-user', displayName: 'Test User', email: 'test@example.invalid',
      password: 'valid-password-123',
    });
    fixture.componentInstance.submit();
    expect(emitted[0]).toMatchObject({ accessLevel: 'USER' });
    fixture.componentRef.setInput('allowAccessLevel', false);
    fixture.detectChanges();
    fixture.componentInstance.submit();
    expect(emitted[1]).not.toHaveProperty('accessLevel');
  });

  it('access-level confirmation starts at the current level and closes only for an actual change', () => {
    let closedWith: unknown = 'not-closed';
    const fixture = TestBed.configureTestingModule({
      imports: [AccessLevelDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { user: previewUser } },
        { provide: MatDialogRef, useValue: { close: (value?: unknown) => { closedWith = value; } } },
      ],
    }).createComponent(AccessLevelDialogComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.level.value).toBe('ADMIN');
    expect(fixture.nativeElement.textContent).toContain('funciones de administración de su empresa');
    const confirm = fixture.nativeElement.querySelector('mat-dialog-actions button:last-child');
    expect(confirm.disabled).toBe(true);
    fixture.componentInstance.level.setValue('USER');
    fixture.detectChanges();
    expect(confirm.disabled).toBe(false);
    confirm.click();
    expect(closedWith).toBe('USER');
  });

  it('return action uses the supplied internal UrlTree including page and filters', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(previewRoutes)] });
    const fixture = TestBed.createComponent(UserCardComponent);
    fixture.componentRef.setInput('user', previewUser);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.card-actions a')).toBeNull();
    const router = TestBed.inject(Router);
    fixture.componentRef.setInput('returnUrl', router.createUrlTree(['/users'], { queryParams: { page: 3, search: 'Ada' } }));
    fixture.componentRef.setInput('returnLabel', 'Volver a usuarios');
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('.card-actions a');
    expect(link.textContent.trim()).toBe('Volver a usuarios');
    expect(link.getAttribute('href')).toBe('/users?page=3&search=Ada');
    link.click();
    await fixture.whenStable();
    expect(router.url).toBe('/users?page=3&search=Ada');
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.card-actions a')).not.toBeNull();
  });

  it('detail preview integrates the fallback return and simulated deactivation action inside the card', () => {
    TestBed.configureTestingModule({ providers: [provideRouter(previewRoutes)] });
    const fixture = TestBed.createComponent(PreviewUserDetailComponent);
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('mat-card');
    expect(card.querySelector('.card-actions a').getAttribute('href')).toBe('/users');
    const button = card.querySelector('.card-actions button');
    expect(button.textContent).toBe('Deshabilitar usuario');
    button.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.disableRequested()).toBe(true);
    expect(card.querySelector('[role="status"]').textContent).toContain('no hay API');
  });
});
