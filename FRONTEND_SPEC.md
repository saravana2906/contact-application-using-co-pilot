# Contact Application - Angular Frontend Specification

## 1. Purpose

This document specifies the Angular frontend for the Contact Application. The frontend must use the existing Keycloak realm and Spring Boot contacts API.

In scope:

- Sign-in and first-login sign-up flow
- Sign-up success confirmation
- Home page using ID-token claims
- Contacts AG Grid
- Contact creation dialog
- Contact update dialog
- Contact and contact-phone deletion
- Contact-phone creation and update

## 2. Technology

- Angular
- `angular-oauth2-oidc`
- AG Grid Community (`ag-grid-angular`)
- Angular Reactive Forms
- Angular Router
- An accessible component library for dialogs, notifications, menus, inputs, and buttons

Recommended structure:

```text
src/
  app/
    core/
      auth/
      guards/
      interceptors/
      models/
      services/
    features/
      auth/
      home/
      contacts/
    shared/
      components/
      validators/
```

## 3. Local Configuration

| Setting | Local value |
| --- | --- |
| Angular URL | `http://localhost:4200` |
| API URL | `http://localhost:8081` |
| Keycloak issuer | `http://localhost:8080/realms/contact-app` |
| Discovery URL | `http://localhost:8080/realms/contact-app/.well-known/openid-configuration` |
| OIDC client ID | `contact-app` |
| PKCE challenge | `S256` |
| OIDC response type | `code` |
| Scope | `openid profile email` |

Use Angular environment configuration instead of hardcoded URLs. The public client must not contain a client secret.

The API must allow CORS origin `http://localhost:4200`.

## 4. Authentication

### 4.1 OIDC Flow

Use the Authorization Code flow with PKCE.

Configure `OAuthService` with:

- `clientId: contact-app`
- Discovery URL from the local Keycloak realm
- `redirectUri: http://localhost:4200/`
- `responseType: code`
- `scope: openid profile email`
- `usePkce: true`
- `clearHashAfterLogin: true`

Do not use implicit flow or password grant.

Login flow:

1. Navigate to Keycloak through `OAuthService`
2. Authenticate
3. Exchange the authorization code
4. Store access and ID tokens through the library
5. Complete callback handling
6. Run the signup check and route to the appropriate page

### 4.2 Required Token Claims

The ID token provides home-page claims:

| Claim | Usage |
| --- | --- |
| `given_name` | First name |
| `family_name` | Last name |
| `email` | Email address |
| `phone_number` | Phone number |

The access token provides roles at:

```text
resource_access["contact-app"].roles
```

Accepted role values are `ADMIN` and `USER`.

### 4.3 Auth Guard

Protect `/signup-success`, `/home`, and `/contacts`.

If no valid access token exists:

- Start login, or
- Redirect to `/auth`

Do not call protected APIs until token initialization and role validation complete.

### 4.4 Access Token Interceptor

Send this header on every API request:

```http
Authorization: Bearer <access-token>
```

On `401`:

- Clear local authentication state
- Redirect to `/auth`
- Show: `Your session is no longer valid. Please sign in again.`

On `403`, show: `You do not have permission to perform this action.`

## 5. Routes

| Route | Component | Auth required | Purpose |
| --- | --- | --- | --- |
| `/auth` | `AuthPageComponent` | No | Sign-in entry |
| `/signup-success` | `SignupSuccessComponent` | Yes | First-signup confirmation |
| `/home` | `HomeComponent` | Yes | ID-token details |
| `/contacts` | `ContactsComponent` | Yes | Contact list and actions |
| `/**` | - | - | Redirect to `/auth` or `/home` |

The OIDC callback may use `/`.

## 6. Sign-Up and Sign-In Page

`/auth` must contain:

- Application name
- `Securely manage your personal contacts`
- `Sign In` button
- `Sign Up` button

Keycloak registration is disabled in the supplied realm, so both buttons start the same Authorization Code login. Do not display a separate registration form or perform password authentication from Angular.

After login:

1. Read the access token and roles.
2. Call `POST /signup`.
3. Handle responses:
   - `201`: route to `/signup-success`
   - `409`: route to `/home`
   - `401`: clear authentication and route to `/auth`
   - Other error: show a retryable error

Prevent duplicate signup calls caused by route reinitialization or refresh.

## 7. Sign-Up Success Page

After `201`:

- Display `Your account has been created successfully`
- Provide `Continue to Home`
- Route to `/home`
- Do not call `/signup` again

## 8. Home Page

Display ID-token claims:

- First name
- Last name
- Email
- Phone number
- Assigned roles

Recommended layout:

```text
Welcome, {given_name} {family_name}

First name
Last name
Email
Phone number
Roles

[Go to Contacts]
```

Use `/me` only for confirmation or application-user fields. Response shape:

```json
{
  "userId": 123,
  "firstName": "Saravana",
  "lastName": "Perumal",
  "roles": ["ADMIN"],
  "emailId": "sara@gmail.com",
  "phoneNumber": "9911223344"
}
```

The menu bar must contain Home, Contacts, and Sign Out.

Sign out must clear tokens, invoke Keycloak logout, and redirect to `/auth`.

## 9. Contacts Page

### 9.1 Loading

Call `GET /contacts` on route initialization.

Response shape:

```json
{
  "userId": 123,
  "emailId": "sara@gmail.com",
  "contacts": [
    {
      "contactname": "",
      "contactId": 45,
      "emailId": "",
      "contactPhones": [
        {
          "contactPhoneId": 10,
          "phoneNumber": "9911223344",
          "countryCode": "91"
        }
      ]
    }
  ]
}
```

Map `contactname` to a `contactName` frontend model field.

While loading:

- Show a loading state
- Keep `Add Contact` enabled
- Disable Update and Delete

On an empty result:

- Keep the AG Grid visible with its configured headers and no data rows
- Do not render contacts, placeholder data, or hidden sample IDs
- Optionally use AG Grid's built-in empty overlay
- Keep `Add Contact` enabled
- Keep Update and Delete disabled

On failure:

- `404`: `Unable to find the signed-in user`
- `401`: global auth handling
- Other: `Unable to load contacts. Try again.` with Retry

### 9.2 Page Header

Display:

- Page title: `Contacts`
- `Add Contact` button
- `Update` button
- `Delete` button

The `Add Contact` button opens the contact creation dialog.
Update and Delete remain disabled until exactly one row is selected.

### 9.3 AG Grid Configuration

Visible columns:

| Header | Field | Behavior |
| --- | --- | --- |
| Checkbox | `selected` | Row selection |
| Contact Name | `contactName` | Sortable, filterable |
| Email | `emailId` | Sortable, filterable |
| Phone Numbers | `phoneNumbers` | Read-only list |

Requirements:

- One row per contact
- Display phone numbers comma-separated or as pills
- Single-row checkbox selection
- `rowSelection: 'single'`
- No header checkbox or bulk action
- Pagination for larger datasets
- Stable row IDs from `contactId`
- No direct grid editing
- Reload data after every mutation

Never render these columns:

- `contactId`
- `contactPhoneId`
- `userId`

IDs may remain hidden in row data.

## 10. Add Contact Dialog

### 10.1 Opening

The `Add Contact` button in the page header opens a modal dialog.

The dialog must contain:

- Contact Name text input
- Contact Email ID text input
- Contact Phone text input

The dialog must provide `Cancel` and `Save` actions.

### 10.2 Validation

Reactive-form validation:

| Field | Validation |
| --- | --- |
| Contact name | Required |
| Contact email ID | Required and valid email |
| Contact phone | Digits only and exactly 10 characters |

The `Save` button is enabled only when all fields are valid and no create request is in progress.

Country code is not editable. New contacts use country code `91` in the API payload.

### 10.3 Create Contact

Call:

```http
POST /contacts
```

with:

```json
{
  "contactName": "New Contact",
  "emailId": "new.contact@example.com",
  "contactPhoneList": [
    {
      "phoneNumber": "9911223344",
      "countryCode": "91"
    }
  ]
}
```

On success:

- Show `Contact created successfully`
- Close the add-contact dialog
- Reload `GET /contacts`
- Refresh the contacts grid

On failure:

- Render the backend `error` message when available
- Otherwise show `Unable to create the contact. Try again.`
- Preserve all unsaved form values
- Keep the dialog open
- Re-enable `Save` after the request finishes

The dialog must trap focus and restore focus to `Add Contact` after close.

## 11. Contact Update Dialog

### 11.1 Opening

When exactly one row is selected and Update is clicked:

1. Open a modal dialog
2. Fetch `GET /contacts/{contactId}`
3. Populate contact and phone fields
4. Show an inline dialog error if retrieval fails

Do not rely solely on stale grid data.

### 11.2 Contact Fields

Display Contact Name and Email ID.

Reactive-form validation:

| Field | Validation |
| --- | --- |
| Contact name | Required |
| Email | Required and valid email |

### 11.3 Update Contact

Call:

```http
PUT /contacts/{contactId}
```

with:

```json
{
  "contactName": "Updated Name",
  "emailId": "updated@example.com"
}
```

Enable Update only when the form is valid and a value changed.

On success:

- Show `Contact updated successfully`
- Reload the dialog contact
- Reload the grid
- Keep the dialog open

On failure:

- Render the backend `error` message when available
- Preserve unsaved form values
- Keep the dialog open

### 11.4 Phone Number Table

Display:

- Editable phone-number input
- Update action
- Delete action
- Hidden `contactPhoneId`

Validation:

- Digits only
- Exactly 10 characters

The delete button is disabled and greyed out when the contact has only one phone number.

The table must provide `Add phone number` to append a temporary row.

Country code is not editable in the dialog. Preserve existing `countryCode` values and default new numbers to `91`.

### 11.5 Add Phone Number

Add a row containing:

- Empty phone-number input
- `Create` button

Enable Create only for exactly 10 digits.

Call:

```http
POST /contacts/{contactId}/contactphones
```

with:

```json
{
  "phoneNumber": "9911223344",
  "countryCode": "91"
}
```

On success:

- Show `Phone number created successfully`
- Reload `GET /contacts/{contactId}`
- Reload the grid

### 11.6 Update Phone Number

Enable Update only for exactly 10 digits and a changed value.

Call:

```http
PUT /contacts/{contactId}/contactphones
```

with:

```json
{
  "contactPhoneId": 10,
  "phoneNumber": "9876543210",
  "countryCode": "91"
}
```

On success:

- Show `Phone number updated successfully`
- Reload the dialog
- Reload the grid

### 11.7 Delete Phone Number

Call:

```http
DELETE /contacts/{contactId}/contact-phones/{contactPhoneId}
```

Behavior:

- One-phone contact: delete disabled, no request
- Two or more phones: allow deletion
- Ask for confirmation
- `204`: reload dialog and grid
- `400`: show `A contact must keep at least one phone number`
- `401`: use global unauthorized handling

## 12. Delete Contact

After exactly one row is selected and Delete is clicked:

1. Show confirmation:
   - Title: `Delete contact`
   - Message: `Delete {contactName}? This will also delete all phone numbers for this contact.`
   - Actions: `Cancel` and `Delete`
2. Call `DELETE /contacts/{contactId}`
3. On `204`, close confirmation and show `Contact deleted successfully`
4. Reload `GET /contacts`
5. Clear selection

On failure:

- `404`: `Contact not found`
- `401`: global auth handling
- Other: `Unable to delete the contact. Try again.`

## 13. API Contract Summary

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/signup` | Register application user |
| `GET` | `/me` | Get application user and role details |
| `GET` | `/contacts` | Get all user contacts |
| `GET` | `/contacts/{contactId}` | Get one contact |
| `POST` | `/contacts` | Create a contact |
| `PUT` | `/contacts/{contactId}` | Update contact name and email |
| `POST` | `/contacts/{contactId}/contactphones` | Add a phone |
| `PUT` | `/contacts/{contactId}/contactphones` | Update a phone |
| `DELETE` | `/contacts/{contactId}` | Delete a contact |
| `DELETE` | `/contacts/{contactId}/contact-phones/{contactPhoneId}` | Delete a phone |

The backend also accepts `/contact/...` aliases for phone operations. The frontend must consistently use `/contacts/...`.

## 14. State Management

No state-management library is required.

Use:

- Angular authentication service
- Contacts API service
- Route guards
- RxJS observables or Angular signals

Reload the grid after successful contact, phone, or contact creation mutations. Reload the dialog after successful contact, phone, or delete mutations.

## 15. Error and Notification Requirements

Use:

- Green snackbar/toast for success
- Red snackbar or inline alert for errors
- Inline messages for form validation
- Button busy state and spinner during requests

Disable action buttons while their requests are in progress.

Backend errors use:

```json
{
  "error": "Error message"
}
```

Render `error` when available. Otherwise use a safe fallback.

Never log access tokens or ID tokens.

## 16. Responsive Layout

Support:

- Desktop: 1280 px and above
- Tablet: 768 px to 1279 px
- Mobile: 320 px to 767 px

On mobile:

- Collapse or compact the menu
- Allow horizontal grid scrolling or responsive column sizing
- Use nearly full viewport width for dialogs
- Stack phone fields and actions
- Preserve required actions

## 17. Accessibility

- Associate labels with inputs
- Use native buttons and checkboxes
- Name icon-only buttons accessibly
- Use `aria-live` for notifications
- Trap dialog focus
- Restore focus after dialog close
- Keep visible keyboard focus
- Expose grid selection state
- Make the one-phone delete restriction understandable
- Complete every interaction by keyboard

## 18. Security Requirements

- Authorization Code with PKCE
- No client secret
- Attach access tokens only through the HTTP interceptor
- Never place tokens in URLs
- Clear auth state on `401`
- UI role checks improve UX but are not security controls
- Backend remains authoritative for ownership and role checks
- Do not expose IDs in routes or links

## 19. Seed Accounts for Local Testing

| Login | Password | Role |
| --- | --- | --- |
| `sara@gmail.com` | `ContactDemo2026!` | `ADMIN` |
| `john@gmail.com` | `ContactDemo2026!` | `USER` |
| `joan@gmail.com` | `ContactDemo2026!` | `USER` |

These credentials are local-development only.

## 20. Acceptance Criteria

### Authentication

- [ ] Login uses Authorization Code with PKCE
- [ ] Access and ID tokens are received
- [ ] Protected routes cannot be opened anonymously
- [ ] API calls include the bearer access token
- [ ] `401` clears the session and redirects to sign-in
- [ ] ADMIN and USER roles are recognized

### Signup

- [ ] First signup `201` routes to sign-up success
- [ ] Existing signup `409` routes to home
- [ ] Signup is not duplicated

### Home

- [ ] Given name and family name come from the ID token
- [ ] Email and phone number are shown
- [ ] Contacts navigation works
- [ ] Logout returns to `/auth`

### Contacts Grid

- [ ] Grid loads `GET /contacts`
- [ ] Contact ID and phone ID are hidden
- [ ] Grid shows name, email, and phone numbers
- [ ] Empty backend results render an empty grid with headers
- [ ] `Add Contact` is available when the result is empty
- [ ] `Add Contact` opens a create dialog
- [ ] Exactly one selection enables Update and Delete
- [ ] Grid refreshes after mutations

### Contact Creation

- [ ] Contact name is required
- [ ] Contact email is required and valid
- [ ] Contact phone accepts exactly 10 digits
- [ ] New phone uses country code `91`
- [ ] Save calls `POST /contacts`
- [ ] Success closes the dialog and shows `Contact created successfully`
- [ ] Grid refreshes after successful creation
- [ ] Failure preserves form values and keeps the dialog open

### Contact Update

- [ ] Latest contact is fetched on dialog open
- [ ] Name and email validation works
- [ ] Update calls `PUT /contacts/{contactId}`
- [ ] Dialog and grid refresh after success

### Phone Management

- [ ] New phone row starts empty
- [ ] Create is enabled only for exactly 10 digits
- [ ] Create calls the phone endpoint
- [ ] Existing phone update calls the phone endpoint
- [ ] Delete is disabled for a one-phone contact
- [ ] Delete is available with at least two phones
- [ ] Dialog and grid refresh after phone mutations

### Delete Contact

- [ ] Delete requires exactly one row
- [ ] Delete shows confirmation
- [ ] Confirm calls `DELETE /contacts/{contactId}`
- [ ] Grid refreshes after `204`

## 21. Recommended Test Coverage

Minimum automated tests:

- OIDC callback and token initialization
- Auth guard behavior
- Signup `201`, `409`, `401`, and generic errors
- Access-token HTTP interceptor
- Grid row mapping
- Empty-grid rendering
- Add-contact form validation
- Create-contact payload and success refresh
- Create-contact backend error preservation
- Exactly-one-row selection
- Contact form validation
- Phone validation
- One-phone delete restriction
- Delete confirmation
- Grid refresh after mutations
- `400` and `401` error states

End-to-end smoke test:

1. Start PostgreSQL, Keycloak, API, and Angular
2. Sign in with `sara@gmail.com`
3. Complete signup or route as existing user
4. Verify home ID-token details
5. Open contacts
6. Add a contact
7. Verify the new contact appears in the grid
8. Update a contact
9. Add a phone
10. Update and delete the added phone
11. Delete a contact
12. Sign out
