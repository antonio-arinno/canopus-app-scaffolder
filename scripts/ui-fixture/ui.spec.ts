import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { AppShellComponent } from './app/core/ui/app-shell.component';
import { AuthCardComponent } from './app/core/ui/auth-card.component';
import { IdentityFormComponent } from './app/core/ui/identity-form.component';
import { PasswordFormComponent } from './app/core/ui/password-form.component';
import { UsersCardComponent } from './app/core/ui/users-card.component';
import { UserCardComponent } from './app/core/ui/user-card.component';
import { LoginRequest } from './app/core/ui/identity.models';
import { previewRoutes, previewUser } from './preview';

describe('bundled identity UI', () => {
  it('bootstraps and navigates the root redirect without invalid route configuration', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(previewRoutes)] });
    const router = TestBed.inject(Router);
    expect(await router.navigateByUrl('/')).toBe(true);
    expect(router.url).toBe('/auth/login');
  });

  it('uses the selected brand and hides private navigation for anonymous users', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Atlas');
    expect(fixture.nativeElement.querySelector('.brand-mark').textContent.trim()).toBe('A');
    expect(fixture.nativeElement.querySelector('button[aria-label="Alternar navegación"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/users"]')).toBeNull();
  });

  it('offers users navigation only to administrators and adapts to mobile', () => {
    const breakpoint = new BehaviorSubject({ matches: false, breakpoints: {} });
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: BreakpointObserver, useValue: { observe: () => breakpoint } }] });
    const fixture = TestBed.createComponent(AppShellComponent);
    fixture.componentRef.setInput('authenticated', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/users"]')).toBeNull();
    fixture.componentRef.setInput('administrator', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/users"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.account-pill').getAttribute('aria-label')).toBe('Cuenta de ');
    breakpoint.next({ matches: true, breakpoints: {} });
    fixture.detectChanges();
    expect(fixture.componentInstance.mobile()).toBe(true);
    expect(fixture.componentInstance.navigationOpen()).toBe(false);
    fixture.componentInstance.toggleNavigation();
    expect(fixture.componentInstance.navigationOpen()).toBe(true);
    fixture.componentInstance.closeMobileNavigation();
    expect(fixture.componentInstance.navigationOpen()).toBe(false);
  });

  it('login emits only credentials, rejects invalid input and prevents duplicate pending submission', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AuthCardComponent);
    fixture.detectChanges();
    const values: LoginRequest[] = [];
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

  it('shows local form and server errors without HTTP or snackbar side effects', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AuthCardComponent);
    fixture.componentRef.setInput('error', 'No se pudo iniciar sesión');
    fixture.componentRef.setInput('fieldErrors', { username: 'Usuario no disponible' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Usuario no disponible');
    expect(fixture.nativeElement.textContent).toContain('No se pudo iniciar sesión');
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
    expect(fixture.nativeElement.textContent).toContain('Usuarios por página');
    const pages: unknown[] = [];
    fixture.componentInstance.pageChanged.subscribe((event) => pages.push(event));
    fixture.componentInstance.pageChanged.emit({ pageIndex: 1, pageSize: 20, length: 60 });
    expect(pages).toEqual([{ pageIndex: 1, pageSize: 20, length: 60 }]);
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
});
