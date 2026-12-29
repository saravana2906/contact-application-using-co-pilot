# Local Development Setup

This guide explains how to run the Contact Application frontend, backend, PostgreSQL, and Keycloak on a local Windows, macOS, or Linux machine.

## Architecture

| Component | Local URL | Purpose |
| --- | --- | --- |
| Angular frontend | http://localhost:4200 | Public web application |
| Spring Boot contacts API | http://localhost:8081 | Contacts and signup REST API |
| Keycloak | http://localhost:8080 | OIDC authentication and seed users |
| PostgreSQL | localhost:5432 | Application and Keycloak database |

The frontend uses Authorization Code flow with PKCE. It does not use a client secret.

## Prerequisites

### Required

- Git
- Docker Desktop or Rancher Desktop with Docker-compatible CLI support
- Docker Compose v2
- Node.js 24
- NVM or another Node.js version manager
- npm 11 or newer

The repository includes [`.nvmrc`](/s:/AI-SDLC/contact-application/contact-app/.nvmrc), which selects Node.js 24.

### Backend build requirements

- Java 25 is required by the Gradle Java toolchain configuration
- The included Gradle Wrapper can run the backend

The Docker Compose API image uses Java 25 and contains a previously built JAR. When backend source is changed, rebuild the JAR before rebuilding the API container.

## Repository layout

```text
contact-application/
  contact-app/       Angular frontend
  contacts/          Spring Boot backend
  keycloak/          Realm import and startup provisioning
  docker-compose.yaml
  FRONTEND_SPEC.md
  LOCAL_DEVELOPMENT.md
```

## 1. Start PostgreSQL and Keycloak

Run these commands from the repository root.

PowerShell:

```powershell
$env:KC_BOOTSTRAP_ADMIN_USERNAME = "admin"
$env:KC_BOOTSTRAP_ADMIN_PASSWORD = "Choose-A-Local-Admin-Password!"

docker compose up --build -d postgres keycloak
```

Bash:

```bash
export KC_BOOTSTRAP_ADMIN_USERNAME="admin"
export KC_BOOTSTRAP_ADMIN_PASSWORD="Choose-A-Local-Admin-Password!"

docker compose up --build -d postgres keycloak
```

The Keycloak container imports the realm from `keycloak/realm/contact-app-realm.json` and runs `keycloak/startup.sh` to reapply:

- The `profile` and `email` client scopes
- The `contact-app` client scope assignments
- The custom `phoneNumber` user profile
- Seed-user phone numbers

Wait until the services are healthy:

```powershell
docker compose ps
curl.exe http://localhost:8080/realms/contact-app/.well-known/openid-configuration
```

### PostgreSQL local values

| Setting | Value |
| --- | --- |
| Host | `localhost` |
| Port | `5432` |
| Database | `contact_app` |
| Username | `contact_app` |
| Password | `contact_app` |

### Keycloak bootstrap administrator

The bootstrap environment variables control the temporary Keycloak administrator used by the startup script.

| Setting | Recommended local value |
| --- | --- |
| Username | `admin` |
| Password | `Choose-A-Local-Admin-Password!` |

The password is supplied through the shell environment. Do not commit it to the repository.

## 2. Start the contacts API

### Option A: Docker Compose

Build the Spring Boot JAR first, especially after source changes:

Windows:

```powershell
Set-Location contacts
.\gradlew.bat bootJar
Set-Location ..

$env:KC_BOOTSTRAP_ADMIN_USERNAME = "admin"
$env:KC_BOOTSTRAP_ADMIN_PASSWORD = "Choose-A-Local-Admin-Password!"

docker compose up --build -d postgres keycloak contacts-api
```

macOS/Linux:

```bash
cd contacts
./gradlew bootJar
cd ..

export KC_BOOTSTRAP_ADMIN_USERNAME="admin"
export KC_BOOTSTRAP_ADMIN_PASSWORD="Choose-A-Local-Admin-Password!"

docker compose up --build -d postgres keycloak contacts-api
```

The API will be available at http://localhost:8081.

Verify it:

```text
http://localhost:8081/actuator/health
```

An unauthenticated request to `/contacts` should return `401`, which confirms security is active.

### Option B: Run the backend directly

PostgreSQL and Keycloak must already be running.

Windows:

```powershell
Set-Location contacts
.\gradlew.bat bootRun
```

macOS/Linux:

```bash
cd contacts
./gradlew bootRun
```

The direct backend uses `contacts/src/main/resources/application.yaml` defaults:

- JDBC URL: `jdbc:postgresql://localhost:5432/contact_app`
- Username: `contact_app`
- Password: `contact_app`
- API port: `8081`
- Issuer: `http://localhost:8080/realms/contact-app`

The backend CORS origin is `http://localhost:4200`.

## 3. Start the Angular frontend

From the repository root:

```powershell
Set-Location contact-app

nvm install 24
nvm use 24
cd ..
```

The frontend NVM setup is Node 24. The Angular CLI/SDK is separate and is installed through npm:

```text
Node.js: 24
Angular: 22
Angular CLI: 22.3
AG Grid: Community 37
angular-oauth2-oidc: 22
```

Install dependencies and start the server:

```powershell
Set-Location contact-app
npm install
npm start
```

Open:

```text
http://localhost:4200
```

The development server is configured for port `4200`.

Frontend settings are in `contact-app/src/environments/environment.ts`:

| Setting | Value |
| --- | --- |
| API URL | `http://localhost:8081` |
| Issuer | `http://localhost:8080/realms/contact-app` |
| Discovery document | `http://localhost:8080/realms/contact-app/.well-known/openid-configuration` |
| OIDC client ID | `contact-app` |
| Redirect URI | `http://localhost:4200/` |
| Response type | `code` |
| Scope | `openid profile email` |
| PKCE challenge | `S256` |

## Keycloak OIDC client

| Setting | Value |
| --- | --- |
| Realm | `contact-app` |
| Client ID | `contact-app` |
| Client type | Public SPA client |
| Client secret | None |
| Grant | Authorization Code |
| PKCE | S256 |
| Redirect URI | `http://localhost:4200/*` |
| Web origin | `http://localhost:4200` |
| Roles | `ADMIN`, `USER` |

Do not enable a password grant or implicit flow. The Angular application starts login from Keycloak and exchanges the authorization code using PKCE.

## Seed users

All seed users use the same password.

| Login/username | Name | Phone | Role |
| --- | --- | --- | --- |
| `sara@gmail.com` | Saravana Perumal | `9911223344` | `ADMIN` |
| `john@gmail.com` | John Carter | `2345678901` | `USER` |
| `joan@gmail.com` | Sarah Joan | `6677889911` | `USER` |

Password for all seed users:

```text
ContactDemo2026!
```

These accounts are local-development credentials only. Do not reuse them in a shared or production environment.

## Normal startup sequence

For a complete local setup:

1. Start Docker or Rancher Desktop.
2. Set the Keycloak bootstrap environment variables.
3. Build the backend JAR if backend source changed.
4. Start PostgreSQL, Keycloak, and the contacts API.
5. Activate Node 24 and start Angular.
6. Open http://localhost:4200.
7. Select Sign In or Sign Up and authenticate with a seed user.

PowerShell complete sequence:

```powershell
Set-Location <repository-root>

$env:KC_BOOTSTRAP_ADMIN_USERNAME = "admin"
$env:KC_BOOTSTRAP_ADMIN_PASSWORD = "Choose-A-Local-Admin-Password!"

Set-Location contacts
.\gradlew.bat bootJar
Set-Location ..

docker compose up --build -d postgres keycloak contacts-api

Set-Location contact-app
nvm use 24
npm install
npm start
```

## Useful commands

### Docker Compose

Start all services:

```powershell
docker compose up --build -d
```

View service status:

```powershell
docker compose ps
```

View logs:

```powershell
docker compose logs -f
```

View one service log:

```powershell
docker compose logs -f keycloak
docker compose logs -f contacts-api
docker compose logs -f postgres
```

Stop containers without deleting data:

```powershell
docker compose down
```

Reset PostgreSQL and Keycloak local data:

```powershell
docker compose down -v
docker compose up --build -d
```

Resetting volumes deletes all local application contacts and Keycloak realm changes. Use it only for a clean local recreation.

### Frontend

Build:

```powershell
npm run build
```

Run tests:

```powershell
npm test -- --watch=false
```

Start development server:

```powershell
npm start
```

### Backend

Run tests:

Windows:

```powershell
Set-Location contacts
.\gradlew.bat test
Set-Location ..
```

Build JAR:

```powershell
Set-Location contacts
.\gradlew.bat bootJar
Set-Location ..
```

Run directly:

```powershell
Set-Location contacts
.\gradlew.bat bootRun
Set-Location ..
```

## Troubleshooting

### Invalid scopes in Keycloak

Confirm the `profile` and `email` client scopes are assigned to the `contact-app` client. The realm import and startup script apply these settings automatically.

The discovery document is:

```text
http://localhost:8080/realms/contact-app/.well-known/openid-configuration
```

### CORS errors

The Angular origin must be `http://localhost:4200`. The Spring security configuration allows:

- `GET`
- `POST`
- `PUT`
- `DELETE`
- `OPTIONS`

Preflight requests must include `Authorization` and `Content-Type` headers.

### `401` after login

Common causes:

- Access token expired
- Keycloak was recreated and browser tokens are stale
- API issuer/JWK configuration differs from the browser issuer
- Wrong Keycloak client or realm

Sign out, clear stale browser session data, and sign in again.

### Keycloak container exits

Check logs:

```powershell
docker compose logs keycloak
```

Confirm both Keycloak bootstrap environment variables are set before starting Compose.

### API container is missing source changes

The Docker API container copies `contacts/build/libs/*.jar`. Rebuild the JAR before rebuilding or recreating the container:

```powershell
Set-Location contacts
.\gradlew.bat bootJar
Set-Location ..
docker compose up --build -d contacts-api
```

### Node or Angular version mismatch

Activate Node 24:

```powershell
nvm install 24
nvm use 24
node --version
npm --version
```

## First-login behavior

After a successful OIDC login:

1. Angular reads the access token and roles.
2. Angular calls `POST /signup`.
3. A `201` response routes to the signup-success page.
4. A `409` response means the application user already exists and routes to Home.
5. A `401` response clears authentication and routes to `/auth`.
