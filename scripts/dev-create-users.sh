#!/usr/bin/env bash
set -euo pipefail

export PATH=/home/cpm/.nvm/versions/node/v26.13.0/bin:/usr/local/bin:/usr/bin:/bin

API="${SUPABASE_API_URL:-http://127.0.0.1:55321}"
SECRET="$(npx --yes supabase@latest status -o env 2>/dev/null | awk -F= '/^SECRET_KEY=/{gsub(/"/, "", $2); print $2}')"

if [ -z "${SECRET}" ]; then
  echo "Could not read the local Supabase secret key." >&2
  exit 1
fi

for row in "ada@bayadpo.test|Ada" "ben@bayadpo.test|Ben" "cy@bayadpo.test|Cy" "dee@bayadpo.test|Dee"; do
  email="${row%%|*}"
  name="${row##*|}"
  payload="$(printf '{"email":"%s","password":"BayadPo123!","email_confirm":true,"user_metadata":{"display_name":"%s"}}' "$email" "$name")"

  echo "Creating ${email}"
  curl -sS -X POST "${API}/auth/v1/admin/users" \
    -H "apikey: ${SECRET}" \
    -H "Authorization: Bearer ${SECRET}" \
    -H "Content-Type: application/json" \
    --data "${payload}"
  echo
done
