import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { UserView } from './identity.models';
import { SpanishPaginatorIntl } from './paginator-intl';

@Component({
  selector: 'app-users-card',
  standalone: true,
  imports: [RouterLink, MatCardModule, MatTableModule, MatPaginatorModule, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './users-card.component.html',
  providers: [{ provide: MatPaginatorIntl, useClass: SpanishPaginatorIntl }],
})
export class UsersCardComponent {
  readonly users = input<UserView[]>([]);
  readonly totalElements = input(0);
  readonly pageIndex = input(0);
  readonly pageSize = input(20);
  readonly loading = input(false);
  readonly error = input('');
  readonly administrator = input(false);
  readonly pageChanged = output<PageEvent>();
  readonly retry = output<void>();
  readonly deleteRequested = output<UserView>();
  readonly columns = ['username', 'displayName', 'email', 'roles', 'actions'];
  readonly trackUser = (_index: number, user: UserView): number => user.id;
}
