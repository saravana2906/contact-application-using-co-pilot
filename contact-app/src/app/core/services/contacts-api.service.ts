import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AllContactsResponse, Contact, ContactPhone, MeResponse } from '../models/contact.model';

@Injectable({ providedIn: 'root' })
export class ContactsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  signup(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/signup`, {});
  }

  me(): Observable<MeResponse> {
    return this.http.get<MeResponse>(`${this.baseUrl}/me`);
  }

  getContacts(): Observable<AllContactsResponse> {
    return this.http.get<AllContactsResponse>(`${this.baseUrl}/contacts`);
  }

  getContact(contactId: number): Observable<Contact & { contactPhones: ContactPhone[] }> {
    return this.http.get<Contact & { contactPhones: ContactPhone[] }>(`${this.baseUrl}/contacts/${contactId}`);
  }

  createContact(contactName: string, emailId: string, phoneNumber: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/contacts`, {
      contactName,
      emailId,
      contactPhoneList: [
        {
          phoneNumber,
          countryCode: '91'
        }
      ]
    });
  }

  updateContact(contactId: number, contactName: string, emailId: string): Observable<unknown> {
    return this.http.put(`${this.baseUrl}/contacts/${contactId}`, { contactName, emailId });
  }

  createPhone(contactId: number, phoneNumber: string, countryCode = '91'): Observable<ContactPhone> {
    return this.http.post<ContactPhone>(`${this.baseUrl}/contacts/${contactId}/contactphones`, { phoneNumber, countryCode });
  }

  updatePhone(contactId: number, contactPhoneId: number, phoneNumber: string, countryCode: string): Observable<ContactPhone> {
    return this.http.put<ContactPhone>(`${this.baseUrl}/contacts/${contactId}/contactphones`, { contactPhoneId, phoneNumber, countryCode });
  }

  deletePhone(contactId: number, contactPhoneId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/contacts/${contactId}/contact-phones/${contactPhoneId}`);
  }

  deleteContact(contactId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/contacts/${contactId}`);
  }
}
