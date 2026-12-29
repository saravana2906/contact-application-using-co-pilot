# Contact Application Keycloak

For complete local setup instructions, including PostgreSQL, Keycloak, the Spring Boot API, the Angular frontend, seed accounts, and Docker/Rancher Desktop commands, see [Local Development Setup](LOCAL_DEVELOPMENT.md).

## Local Docker stack

The repository includes a Docker Compose stack for PostgreSQL, Keycloak, and the contacts API:

```powershell
$env:KC_BOOTSTRAP_ADMIN_USERNAME = "admin"
$env:KC_BOOTSTRAP_ADMIN_PASSWORD = "Choose-A-Local-Admin-Password!"
docker compose up --build
```

Services:

- Contacts API: `http://localhost:8081`
- Keycloak: `http://localhost:8080`
- PostgreSQL: `localhost:5432`

To stop and remove containers while preserving local volumes:

```powershell
docker compose down
```

This folder contains a local-development Keycloak image and its realm bootstrap configuration. On first startup, Keycloak imports the `contact-app` realm, client, roles, users, and role assignments. The container startup script then registers the custom `phoneNumber` profile attribute and applies the configured phone values to the three sample users.

## Requirements

- Docker Desktop running
- PowerShell

## Build the image

Run from the repository root, where `Dockerfile.keycloak` is located:

```powershell
docker build -f Dockerfile.keycloak -t contact-keycloak:local .
```

## Start Keycloak

Provide bootstrap administrator credentials as environment variables at runtime. Do not put these credentials in the Dockerfile or commit them to source control.

```powershell
$env:KC_BOOTSTRAP_ADMIN_USERNAME = "admin"
$env:KC_BOOTSTRAP_ADMIN_PASSWORD = "Choose-A-Local-Admin-Password!"

docker run -d `
  --name contact-keycloak `
  -p 8080:8080 `
  -e KC_BOOTSTRAP_ADMIN_USERNAME `
  -e KC_BOOTSTRAP_ADMIN_PASSWORD `
  contact-keycloak:local
```

Keycloak listens at <http://localhost:8080>. The startup script waits for Keycloak's Admin API, then applies the custom profile and sample phone attributes. If initialization fails, the container exits; review its logs before retrying.

## Verify startup

Follow the logs until Keycloak reports that it started and the startup process completes:

```powershell
docker logs -f contact-keycloak
```

Open <http://localhost:8080/admin>, sign in with the bootstrap administrator credentials, and select the `contact-app` realm. Check **Clients** for `contact-app`, **Realm roles / Client roles** for `ADMIN` and `USER`, and **Users** for the three seeded accounts.

The realm's OIDC discovery document is available at:

<http://localhost:8080/realms/contact-app/.well-known/openid-configuration>

The Angular client is a public client using Authorization Code flow with PKCE (`S256`); it intentionally has no client secret. Configure the eventual Angular app's redirect URI and web origin in `keycloak/realm/contact-app-realm.json` if they differ from `http://localhost:4200`.

## Seed users

All three sample users use the same local-demo password: `ContactDemo2026!`. The imported credentials are not marked temporary, so Keycloak does not require a password change at first login.

| Username | Name | Phone | Client role |
| --- | --- | --- | --- |
| `sara@gmail.com` | Saravana Perumal | `9911223344` | `ADMIN` |
| `john@gmail.com` | John Carter | `2345678901` | `USER` |
| `joan@gmail.com` | Sarah Joan | `6677889911` | `USER` |

These credentials and the `start-dev` server mode are for local development only. Do not use the sample passwords or this development configuration in a shared or production environment.

## Stop, restart, and reset

Stop and restart the same container without deleting its data:

```powershell
docker stop contact-keycloak
docker start contact-keycloak
```

The realm import does not recreate an existing realm or duplicate its users and roles on restart. The startup script does run each time and reapplies the configured `phoneNumber` profile and sample phone values, so manual edits to those phone numbers will be overwritten. Passwords and roles are not reset by the startup script.

To remove the container and its local database, run:

```powershell
docker rm -f contact-keycloak
```

A newly created container without a persistent Keycloak database starts with a fresh database and imports the realm again. The current image uses Keycloak's development-mode embedded database; removing the container loses its state. A persistent database and production configuration are not included in this prerequisite setup.

## Configuration files

- `Dockerfile.keycloak` builds the image and packages the startup configuration.
- `keycloak/realm/contact-app-realm.json` defines the realm, public OIDC client, client roles, sample users, and token mappers.
- `keycloak/profile/contact-app-user-profile.json` defines the custom user-profile attribute used for phone numbers.
- `keycloak/startup.sh` waits for Keycloak and applies that custom profile and the seeded phone values through the bundled Admin CLI.

## Understanding the realm import

The realm file must remain valid JSON. JSON does not support `//` or `/* ... */` comments, and adding explanatory pseudo-fields may be rejected by Keycloak's importer. The sections below explain the fields that commonly need changing.

| JSON section / field | What it controls | Why it matters |
| --- | --- | --- |
| `realm`, `enabled` | The realm name and whether it is active | Realm names appear in OIDC URLs and are referenced by APIs. This setup uses `contact-app`. |
| `sslRequired`, `registrationAllowed`, `loginWithEmailAllowed`, `bruteForceProtected`, `failureFactor` | Basic login and account-security behavior | Registration is disabled because users are provisioned from the import. Brute-force protection limits repeated login attempts. `sslRequired: none` is only suitable for local HTTP development. |
| `roles.client.contact-app` | Client roles available to this application | `ADMIN` and `USER` are application permissions. They are client roles, not realm-wide roles. |
| `clients[].clientId` | OIDC identifier used by the Angular application | The frontend uses this ID when starting login. This is a public SPA client, so it has no client secret. |
| `standardFlowEnabled`, `implicitFlowEnabled`, `directAccessGrantsEnabled` | Which OIDC grant flows the client accepts | Authorization Code is enabled; implicit flow and password/direct grant are disabled. |
| `redirectUris`, `webOrigins` | Browser callback URLs and allowed origins | Update these for the frontend's actual host/port. Keep entries as narrow as practical outside local development. |
| `attributes.pkce.code.challenge.method` | Required PKCE challenge method | `S256` requires the stronger SHA-256 PKCE method for the authorization-code flow. |
| `protocolMappers` | Copies Keycloak user or role data into issued tokens | The `given_name`, `family_name`, `email`, and `phone_number` mappers target the ID token. The client-role mapper targets only the access token at `resource_access.contact-app.roles`. The `id.token.claim` and `access.token.claim` flags determine token placement. |
| `users[]` | Seed account definitions imported on first startup | Each entry provides the account ID, login name, profile fields, password credential, and client role assignment. The stable IDs are also used by the startup script when setting phone values. |
| `credentials[].temporary` | Whether Keycloak forces a password update at first login | These seed accounts set it to `false`, so no forced password-change step occurs. |
| `clientRoles` | Roles assigned to each seeded account | The imported `sara@gmail.com` user gets `ADMIN`; `john@gmail.com` and `joan@gmail.com` get `USER`. |

The custom `phoneNumber` field is registered separately in `keycloak/profile/contact-app-user-profile.json`. In the earlier Keycloak 26.3.3 import test, user `attributes` from the realm JSON were not retained because this custom field was absent from the realm's user-profile schema. The startup script registers the field first, then sets the phone values through Keycloak's Admin CLI.

Changes in the realm import JSON are automatically applied only when importing into a new, empty Keycloak database. On an existing realm, edit it through the Admin Console/API or create a fresh local database to test a changed import.
