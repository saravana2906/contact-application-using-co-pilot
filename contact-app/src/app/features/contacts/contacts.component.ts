import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AgGridAngular } from 'ag-grid-angular';
import { AllCommunityModule, ColDef, ModuleRegistry, RowSelectionOptions, themeQuartz } from 'ag-grid-community';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { finalize } from 'rxjs';
import { ContactsApiService } from '../../core/services/contacts-api.service';
import { Contact } from '../../core/models/contact.model';
import { ContactDialogComponent } from './contact-dialog.component';
import { AddContactDialogComponent } from './add-contact-dialog.component';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  standalone: true,
  imports: [CommonModule, AgGridAngular, MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule],
  template: `
    <section class="page">
      <div class="contacts-header">
        <h1>Contacts</h1>
        <div class="header-actions">
          <button type="button" class="primary" (click)="openAdd()">Add Contact</button>
          <button type="button" [disabled]="selected.length !== 1 || loading" (click)="openUpdate()">Update</button>
          <button type="button" class="danger" [disabled]="selected.length !== 1 || loading" (click)="openDelete()">Delete</button>
        </div>
      </div>

      @if (loading) {
        <div class="loading" aria-live="polite"><mat-spinner diameter="36"></mat-spinner><span>Loading contacts...</span></div>
      }
      @if (error) {
        <div class="error" role="alert">{{ error }}</div>
        @if (showRetry) { <button type="button" class="secondary" (click)="load()">Retry</button> }
      }
      @if (!error) {
        <div class="grid-wrap">
          <ag-grid-angular
            style="display: block; width: 100%; height: 100%;"
            [rowData]="contacts"
            [columnDefs]="columnDefs"
            [theme]="theme"
            [defaultColDef]="defaultColDef"
            [overlayNoRowsTemplate]="overlayNoRowsTemplate"
            [pagination]="true"
            [paginationPageSize]="10"
            [paginationPageSizeSelector]="[10, 20, 50, 100]"
            [getRowId]="getRowId"
            [rowSelection]="rowSelection"
            (selectionChanged)="onSelectionChanged($event)"
          />
        </div>
      }
    </section>
  `,
  styles: [`
    .contacts-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px}.header-actions{display:flex;gap:10px}.loading{min-height:280px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}.grid-wrap{width:100%;height:520px}.empty{padding:48px;text-align:center;border:1px dashed #cbd5e1;border-radius:12px;color:#667085}
    @media(max-width:767px){.contacts-header{align-items:flex-start}.header-actions{margin-top:4px}.grid-wrap{width:calc(100vw - 32px);height:460px}}
  `]
})
export class ContactsComponent implements OnInit {
  private readonly api = inject(ContactsApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);

  loading = true;
  error = '';
  showRetry = false;
  contacts: Contact[] = [];
  selected: Contact[] = [];

  readonly columnDefs: ColDef[] = [
    { field: 'contactName', headerName: 'Contact Name', flex: 1, minWidth: 160, sortable: true, filter: true },
    { field: 'emailId', headerName: 'Email', flex: 1, minWidth: 180, sortable: true, filter: true },
    { field: 'phoneNumbers', headerName: 'Phone Numbers', flex: 1, minWidth: 180, sortable: false, filter: false }
  ];
  readonly defaultColDef: ColDef = { resizable: true };
  readonly theme = themeQuartz;
  readonly rowSelection: RowSelectionOptions = {
    mode: 'singleRow',
    checkboxes: true,
    checkboxLocation: 'selectionColumn',
    enableClickSelection: true
  };
  readonly overlayNoRowsTemplate = '<span class="ag-overlay-no-rows-center">No contacts found</span>';
  readonly getRowId = (params: { data: Contact }) => String(params.data.contactId);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.showRetry = false;
    this.selected = [];
    this.api.getContacts().pipe(
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: response => {
        this.contacts = (response.contacts || []).map(contact => {
          const data = contact as typeof contact & { contactName?: string };
          return {
            contactId: data.contactId,
            contactName: data.contactname || data.contactName || '',
            emailId: data.emailId,
            contactPhones: data.contactPhones || [],
            phoneNumbers: (data.contactPhones || []).map(phone => `${phone.countryCode}-${phone.phoneNumber}`).join(', ')
          };
        });
        this.cdr.detectChanges();
      },
      error: err => {
        if (err.status === 404) this.error = 'Unable to find the signed-in user';
        else this.error = 'Unable to load contacts. Try again.';
        this.showRetry = err.status !== 404;
      }
    });
  }

  onSelectionChanged(event: { api: { getSelectedRows(): Contact[] } }): void {
    this.selected = event.api.getSelectedRows();
  }

  openAdd(): void {
    this.dialog.open(AddContactDialogComponent, {
      width: '520px',
      maxWidth: '96vw',
      autoFocus: true,
      restoreFocus: true
    }).afterClosed().subscribe(created => {
      if (created) this.load();
    });
  }

  openUpdate(): void {
    if (this.selected.length !== 1) return;
    this.dialog.open(ContactDialogComponent, {
      data: {
        contactId: this.selected[0].contactId,
        refreshGrid: () => this.load()
      },
      width: '780px',
      maxWidth: '96vw',
      autoFocus: true,
      restoreFocus: true
    }).afterClosed().subscribe(() => this.load());
  }

  openDelete(): void {
    if (this.selected.length !== 1) return;
    const contact = this.selected[0];
    const confirmed = window.confirm(`Delete contact\nDelete ${contact.contactName}? This will also delete all phone numbers for this contact.`);
    if (!confirmed) return;
    this.api.deleteContact(contact.contactId).subscribe({
      next: () => {
        this.snackBar.open('Contact deleted successfully', 'Close', { duration: 3000 });
        this.load();
      },
      error: err => {
        if (err.status === 404) this.error = 'Contact not found';
        else this.error = 'Unable to delete the contact. Try again.';
      }
    });
  }
}
