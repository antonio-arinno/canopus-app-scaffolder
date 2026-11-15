import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { UserView } from '@shared/models/identity.models';
import { AccessLevel, ACCESS_LEVEL_DESCRIPTIONS, ACCESS_LEVEL_LABELS } from '@shared/models/access-level';

export interface AccessLevelDialogData {
  readonly user: UserView;
}

@Component({
  selector: 'app-access-level-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatSelectModule],
  templateUrl: './access-level-dialog.component.html',
})
export class AccessLevelDialogComponent {
  protected readonly data = inject<AccessLevelDialogData>(MAT_DIALOG_DATA);
  protected readonly labels = ACCESS_LEVEL_LABELS;
  protected readonly descriptions = ACCESS_LEVEL_DESCRIPTIONS;
  readonly level = new FormControl<AccessLevel>(this.data.user.accessLevel, { nonNullable: true });
  private readonly dialogRef = inject<MatDialogRef<AccessLevelDialogComponent, AccessLevel | undefined>>(MatDialogRef);

  confirm(): void {
    if (this.level.value !== this.data.user.accessLevel) this.dialogRef.close(this.level.value);
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
