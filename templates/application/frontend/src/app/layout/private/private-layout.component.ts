import { Component, DestroyRef, inject, signal } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { LAYOUT_SESSION } from '@core/auth/layout-session';
import { APP_BRAND } from '@core/config/brand';

@Component({
  selector: 'app-private-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, MatToolbarModule, MatSidenavModule,
    MatListModule, MatMenuModule, MatIconModule, MatButtonModule],
  templateUrl: './private-layout.component.html',
  styleUrl: './private-layout.component.scss',
})
export class PrivateLayoutComponent {
  readonly brand = APP_BRAND;
  private readonly auth = inject(LAYOUT_SESSION);
  private readonly router = inject(Router);
  private readonly mobileState = signal(false);
  private readonly navigationState = signal(true);
  readonly mobile = this.mobileState.asReadonly();
  readonly navigationOpen = this.navigationState.asReadonly();

  get administrator(): boolean { return this.auth.administrator; }
  get displayName(): string { return this.auth.displayName; }

  constructor() {
    inject(BreakpointObserver).observe('(max-width: 959px)')
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(({ matches }) => {
        this.mobileState.set(matches);
        this.navigationState.set(!matches);
      });
  }

  toggleNavigation(): void { this.navigationState.update((open) => !open); }
  setNavigation(open: boolean): void { this.navigationState.set(open); }
  closeMobileNavigation(): void { if (this.mobile()) this.navigationState.set(false); }
  signOut(): void {
    this.auth.clear();
    void this.router.navigateByUrl('/auth/login');
  }
}
