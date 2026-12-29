import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ContactsApiService } from '../../core/services/contacts-api.service';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatProgressSpinnerModule, MatSnackBarModule],
  template: `
    <h2 mat-dialog-title>Add Contact</h2>
    <mat-dialog-content>
      @if (error) { <div class="error" role="alert">{{ error }}</div> }
      <form [formGroup]="contactForm" class="contact-create-form" novalidate>
        <label for="createContactName">Contact Name</label>
        <input id="createContactName" formControlName="contactName" autocomplete="name" />
        @if (contactForm.controls.contactName.touched && contactForm.controls.contactName.invalid) {
          <small class="field-error">Contact name is required</small>
        }

        <label for="createEmailId">Contact Email ID</label>
        <input id="createEmailId" type="email" formControlName="emailId" autocomplete="email" />
        @if (contactForm.controls.emailId.touched && contactForm.controls.emailId.invalid) {
          <small class="field-error">Enter a valid email address</small>
        }

        <label for="createPhoneNumber">Contact Phone</label>
        <input id="createPhoneNumber" formControlName="phoneNumber" inputmode="numeric" maxlength="10" />
        @if (contactForm.controls.phoneNumber.touched && contactForm.controls.phoneNumber.invalid) {
          <small class="field-error">Phone number must contain exactly 10 digits</small>
        }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button type="button" mat-dialog-close [disabled]="saving">Cancel</button>
      <button type="button" class="primary" [disabled]="contactForm.invalid || saving" (click)="save()">
        {{ saving ? 'Saving...' : 'Save' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    mat-dialog-content{min-width:min(480px,80vw)}.contact-create-form{display:grid;gap:8px}
    @media(max-width:767px){mat-dialog-content{min-width:unset;width:calc(100vw - 32px)}}
  `]
})
export class AddContactDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ContactsApiService);
  private readonly dialogRef = inject(MatDialogRef<AddContactDialogComponent>);
  private readonly snackBar = inject(MatSnackBar);

  saving = false;
  error = '';

  readonly contactForm = this.fb.nonNullable.group({
    contactName: ['', [Validators.required]],
    emailId: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]]
  });

  save(): void {
    if (this.contactForm.invalid || this.saving) return;

    this.saving = true;
    this.error = '';
    const value = this.contactForm.getRawValue();

    this.api.createContact(value.contactName, value.emailId, value.phoneNumber).subscribe({
      next: () => {
        this.saving = false;
        this.snackBar.open('Contact created successfully', 'Close', { duration: 3000 });
        this.dialogRef.close(true);
      },
      error: err => {
        this.saving = false;
        this.error = err.error?.error || 'Unable to create the contact. Try again.';
      }
    });
  }
}
