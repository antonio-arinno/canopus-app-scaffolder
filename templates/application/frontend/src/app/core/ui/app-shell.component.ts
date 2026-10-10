import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { APP_BRAND } from './brand';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, MatToolbarModule, MatSidenavModule,
    MatListModule, MatMenuModule, MatIconModule, MatButtonModule],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
})
export class AppShellComponent {
  readonly brand = APP_BRAND;
  readonly authenticated = input(false);
  readonly administrator = input(false);
  readonly displayName = input('');
  readonly logout = output<void>();
  private readonly mobileState = signal(false);
  private readonly navigationState = signal(true);
  readonly mobile = this.mobileState.asReadonly();
  readonly navigationOpen = this.navigationState.asReadonly();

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
}
