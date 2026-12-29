import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { finalize } from 'rxjs';
import { ContactsApiService } from '../../core/services/contacts-api.service';
import { Contact, ContactPhone } from '../../core/models/contact.model';

interface PhoneRow extends ContactPhone {
  originalPhoneNumber: string;
  busy?: boolean;
  temporary?: boolean;
  phoneNumber: string;
}

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, MatDialogModule, MatProgressSpinnerModule, MatSnackBarModule],
  template: `
    <h2 mat-dialog-title>Update contact</h2>
    <mat-dialog-content>
      @if (loading) {
        <div class="busy"><mat-spinner diameter="36"></mat-spinner></div>
      } @else {
        @if (dialogError) { <div class="error" role="alert">{{ dialogError }}</div> }
        <form [formGroup]="contactForm" class="contact-form" novalidate>
          <label for="contactName">Contact Name</label>
          <input id="contactName" formControlName="contactName" />
          @if (contactForm.controls.contactName.touched && contactForm.controls.contactName.invalid) {
            <small class="field-error">Contact name is required</small>
          }
          <label for="emailId">Email ID</label>
          <input id="emailId" type="email" formControlName="emailId" />
          @if (contactForm.controls.emailId.touched && contactForm.controls.emailId.invalid) {
            <small class="field-error">Enter a valid email address</small>
          }
          <button type="button" class="primary" [disabled]="contactForm.invalid || !contactChanged || contactBusy" (click)="updateContact()">
            {{ contactBusy ? 'Updating...' : 'Update Contact' }}
          </button>
        </form>

        <h3>Phone numbers</h3>
        <div class="phone-table">
          @for (phone of phones; track phone.contactPhoneId || $index) {
            <div class="phone-row">
              <div>
                <label [for]="'phone-' + $index">Phone number</label>
                <input [id]="'phone-' + $index" [(ngModel)]="phone.phoneNumber" [ngModelOptions]="{standalone:true}" inputmode="numeric" />
              </div>
              <div class="phone-actions">
                @if (phone.temporary) {
                  <button type="button" class="primary" [disabled]="!validPhone(phone.phoneNumber) || phone.busy" (click)="createPhone(phone)">
                    {{ phone.busy ? 'Creating...' : 'Create' }}
                  </button>
                } @else {
                  <button type="button" [disabled]="!validPhone(phone.phoneNumber) || phone.phoneNumber === phone.originalPhoneNumber || phone.busy" (click)="updatePhone(phone)">
                    {{ phone.busy ? 'Updating...' : 'Update' }}
                  </button>
                  <button type="button" class="danger" [disabled]="phones.length <= 1 || phone.busy" [title]="phones.length <= 1 ? 'A contact must keep at least one phone number' : 'Delete phone number'" (click)="deletePhone(phone)">
                    Delete
                  </button>
                }
              </div>
            </div>
          }
        </div>
        <button type="button" class="secondary" (click)="addPhone()">Add phone number</button>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button type="button" mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: [`
    mat-dialog-content{min-width:min(720px,80vw)}.busy{display:grid;place-items:center;padding:32px}.contact-form{display:grid;gap:8px;max-width:520px}.contact-form button{justify-self:start;margin-top:8px}
    .phone-table{display:grid;gap:10px;margin-bottom:16px}.phone-row{display:grid;grid-template-columns:minmax(180px,1fr) auto;gap:12px;align-items:end;padding:12px;border:1px solid #e5e9f0;border-radius:8px}.phone-row>div:first-child{display:grid;gap:6px}.phone-actions{display:flex;gap:8px}
    @media(max-width:767px){mat-dialog-content{min-width:unset;width:calc(100vw - 32px)}.phone-row{grid-template-columns:1fr}.phone-actions{flex-wrap:wrap}}
  `]
})
export class ContactDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ContactsApiService);
  private readonly dialogRef = inject(MatDialogRef<ContactDialogComponent>);
  private readonly data = inject<{ contactId: number; refreshGrid?: () => void }>(MAT_DIALOG_DATA);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);

  loading = true;
  dialogError = '';
  contactBusy = false;
  originalContactName = '';
  originalEmail = '';
  phones: PhoneRow[] = [];
  contactForm = this.fb.nonNullable.group({
    contactName: ['', [Validators.required]],
    emailId: ['', [Validators.required, Validators.email]]
  });

  ngOnInit(): void {
    this.reload();
  }

  get contactChanged(): boolean {
    return this.contactForm.value.contactName !== this.originalContactName ||
      this.contactForm.value.emailId !== this.originalEmail;
  }

  validPhone(value: string): boolean {
    return /^\d{10}$/.test(value || '');
  }

  reload(): void {
    this.loading = true;
    this.dialogError = '';
    this.api.getContact(this.data.contactId).pipe(
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: contact => {
        const details = contact as typeof contact & { contactname?: string };
        this.originalContactName = details.contactName || details.contactname || '';
        this.originalEmail = contact.emailId || '';
        this.contactForm.reset({ contactName: this.originalContactName, emailId: this.originalEmail });
        this.phones = (contact.contactPhones || []).map(phone => ({ ...phone, originalPhoneNumber: phone.phoneNumber }));
        this.cdr.detectChanges();
      },
      error: err => {
        this.dialogError = err.error?.error || 'Unable to load contact details.';
      }
    });
  }

  updateContact(): void {
    if (this.contactForm.invalid) return;
    this.contactBusy = true;
    this.dialogError = '';
    const value = this.contactForm.getRawValue();
    this.api.updateContact(this.data.contactId, value.contactName, value.emailId).subscribe({
      next: () => {
        this.contactBusy = false;
        this.snackBar.open('Contact updated successfully', 'Close', { duration: 3000 });
        this.data.refreshGrid?.();
        this.reload();
      },
      error: err => {
        this.contactBusy = false;
        this.dialogError = err.error?.error || 'Unable to update the contact.';
      }
    });
  }

  addPhone(): void {
    this.phones.push({
      contactPhoneId: 0,
      phoneNumber: '',
      countryCode: '91',
      originalPhoneNumber: '',
      temporary: true
    });
  }

  createPhone(phone: PhoneRow): void {
    phone.busy = true;
    this.dialogError = '';
    this.api.createPhone(this.data.contactId, phone.phoneNumber, '91').subscribe({
      next: () => {
        phone.busy = false;
        this.snackBar.open('Phone number created successfully', 'Close', { duration: 3000 });
        this.data.refreshGrid?.();
        this.reload();
      },
      error: err => {
        phone.busy = false;
        this.dialogError = err.error?.error || 'Unable to create the phone number.';
      }
    });
  }

  updatePhone(phone: PhoneRow): void {
    phone.busy = true;
    this.dialogError = '';
    this.api.updatePhone(this.data.contactId, phone.contactPhoneId, phone.phoneNumber, phone.countryCode).subscribe({
      next: () => {
        phone.busy = false;
        this.snackBar.open('Phone number updated successfully', 'Close', { duration: 3000 });
        this.data.refreshGrid?.();
        this.reload();
      },
      error: err => {
        phone.busy = false;
        this.dialogError = err.error?.error || 'Unable to update the phone number.';
      }
    });
  }

  deletePhone(phone: PhoneRow): void {
    if (this.phones.length <= 1) return;
    if (!window.confirm('Delete this phone number?')) return;
    phone.busy = true;
    this.dialogError = '';
    this.api.deletePhone(this.data.contactId, phone.contactPhoneId).subscribe({
      next: () => {
        this.snackBar.open('Phone number deleted successfully', 'Close', { duration: 3000 });
        this.data.refreshGrid?.();
        this.reload();
      },
      error: err => {
        phone.busy = false;
        this.dialogError = err.status === 400
          ? 'A contact must keep at least one phone number'
          : err.error?.error || 'Unable to delete the phone number.';
      }
    });
  }
}
