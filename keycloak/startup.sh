#!/usr/bin/env bash
set -Eeuo pipefail

# Require bootstrap admin credentials because this script provisions the realm
# through Keycloak's Admin API after the server starts.
if [[ -z "${KC_BOOTSTRAP_ADMIN_USERNAME:-}" || -z "${KC_BOOTSTRAP_ADMIN_PASSWORD:-}" ]]; then
  echo "KC_BOOTSTRAP_ADMIN_USERNAME and KC_BOOTSTRAP_ADMIN_PASSWORD must be set." >&2
  exit 1
fi

keycloak_pid=''
# Keep the Admin CLI token/config in a temporary file and remove it on exit.
kcadm_config="$(mktemp)"

# Stop the child Keycloak process cleanly when Docker stops this container.
stop_keycloak() {
  if [[ -n "$keycloak_pid" ]] && kill -0 "$keycloak_pid" 2>/dev/null; then
    kill -TERM "$keycloak_pid" 2>/dev/null || true
    wait "$keycloak_pid" || true
  fi
  rm -f "$kcadm_config"
}

trap stop_keycloak TERM INT

# Start Keycloak with the Dockerfile-provided arguments. --import-realm imports
# the realm JSON on an empty database before this process becomes ready.
/opt/keycloak/bin/kc.sh "$@" &
keycloak_pid=$!

# Poll the Admin API for at most 60 x 2 seconds. Successful authentication also
# confirms the temporary bootstrap administrator is available.
ready=false
for ((attempt = 1; attempt <= 60; attempt++)); do
  if ! kill -0 "$keycloak_pid" 2>/dev/null; then
    wait "$keycloak_pid"
    exit 1
  fi

  if /opt/keycloak/bin/kcadm.sh config credentials \
    --server http://127.0.0.1:8080 \
    --realm master \
    --user "$KC_BOOTSTRAP_ADMIN_USERNAME" \
    --password "$KC_BOOTSTRAP_ADMIN_PASSWORD" \
    --config "$kcadm_config" >/dev/null 2>&1; then
    ready=true
    break
  fi

  sleep 2
done

if [[ "$ready" != true ]]; then
  echo "Keycloak Admin API did not become available within 120 seconds." >&2
  exit 1
fi

# Ensure the standard profile and email scopes exist and are assigned to the
# Angular client. This runs on every startup, including with an existing volume.
if ! /opt/keycloak/bin/kcadm.sh get client-scopes -r contact-app \
  --config "$kcadm_config" | grep -q '"name"[^:]*:[[:space:]]*"profile"'; then
  /opt/keycloak/bin/kcadm.sh create client-scopes -r contact-app \
    --config "$kcadm_config" \
    -s name=profile \
    -s protocol=openid-connect \
    -s 'attributes."include.in.token.scope"="true"' \
    -s 'attributes."display.on.consent.screen"="true"' \
    -s 'attributes."consent.screen.text"="${profileScopeConsentText}"'
fi

if ! /opt/keycloak/bin/kcadm.sh get client-scopes -r contact-app \
  --config "$kcadm_config" | grep -q '"name"[^:]*:[[:space:]]*"email"'; then
  /opt/keycloak/bin/kcadm.sh create client-scopes -r contact-app \
    --config "$kcadm_config" \
    -s name=email \
    -s protocol=openid-connect \
    -s 'attributes."include.in.token.scope"="true"' \
    -s 'attributes."display.on.consent.screen"="true"' \
    -s 'attributes."consent.screen.text"="${emailScopeConsentText}"'
fi

contact_client_id="$(
  /opt/keycloak/bin/kcadm.sh get clients -r contact-app \
    --config "$kcadm_config" -q clientId=contact-app \
    --fields id 2>/dev/null | sed -n 's/.*"id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p'
)"

if [[ -n "$contact_client_id" ]]; then
  profile_scope_id="$(
    /opt/keycloak/bin/kcadm.sh get client-scopes -r contact-app \
      --config "$kcadm_config" -q name=profile --fields id |
      sed -n 's/.*"id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p'
  )"
  email_scope_id="$(
    /opt/keycloak/bin/kcadm.sh get client-scopes -r contact-app \
      --config "$kcadm_config" -q name=email --fields id |
      sed -n 's/.*"id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p'
  )"
  # Attach the standard scopes explicitly when running with an existing volume.
  if [[ -n "$profile_scope_id" ]]; then
    /opt/keycloak/bin/kcadm.sh update "clients/$contact_client_id/default-client-scopes/$profile_scope_id" \
      -r contact-app --config "$kcadm_config" >/dev/null 2>&1 || true
  fi
  if [[ -n "$email_scope_id" ]]; then
    /opt/keycloak/bin/kcadm.sh update "clients/$contact_client_id/default-client-scopes/$email_scope_id" \
      -r contact-app --config "$kcadm_config" >/dev/null 2>&1 || true
  fi
fi

# Register the custom user-profile attribute. Keycloak 26's realm import did
# not retain this custom attribute for us, so it must be applied through kcadm.
/opt/keycloak/bin/kcadm.sh update realms/contact-app/users/profile \
  --config "$kcadm_config" \
  -f /opt/keycloak/conf/contact-app-user-profile.json

# Store phoneNumber on each imported seed account. Fixed user IDs in the realm
# import make these updates deterministic and safe to repeat on container start.
/opt/keycloak/bin/kcadm.sh update users/11111111-1111-4111-8111-111111111111 \
  -r contact-app --config "$kcadm_config" -s 'attributes.phoneNumber=["9911223344"]'
/opt/keycloak/bin/kcadm.sh update users/22222222-2222-4222-8222-222222222222 \
  -r contact-app --config "$kcadm_config" -s 'attributes.phoneNumber=["2345678901"]'
/opt/keycloak/bin/kcadm.sh update users/33333333-3333-4333-8333-333333333333 \
  -r contact-app --config "$kcadm_config" -s 'attributes.phoneNumber=["6677889911"]'

# Remove the Admin CLI credentials file, then keep the container attached to
# Keycloak so Docker receives its exit status and can forward shutdown signals.
rm -f "$kcadm_config"
wait "$keycloak_pid"