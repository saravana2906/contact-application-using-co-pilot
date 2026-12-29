export interface ContactPhone {
  contactPhoneId: number;
  phoneNumber: string;
  countryCode: string;
}

export interface Contact {
  contactId: number;
  contactName: string;
  emailId: string;
  contactPhones: ContactPhone[];
  phoneNumbers?: string;
  selected?: boolean;
}

export interface AllContactsResponse {
  userId: number;
  emailId: string;
  contacts: Array<{
    contactname: string;
    contactId: number;
    emailId: string;
    contactPhones: ContactPhone[];
  }>;
}

export interface MeResponse {
  userId: number;
  firstName: string;
  lastName: string;
  roles: string[];
  emailId: string;
  phoneNumber: string;
}
