#!/usr/bin/env bash
set -euo pipefail

export PATH=/home/cpm/.nvm/versions/node/v26.13.0/bin:/usr/local/bin:/usr/bin:/bin

API="${SUPABASE_API_URL:-http://127.0.0.1:55321}"
DB_CONTAINER="${SUPABASE_DB_CONTAINER:-supabase_db_bayadpo}"

STATUS="$(npx --yes supabase@latest status -o env 2>/dev/null)"
ANON="$(printf '%s\n' "$STATUS" | awk -F= '/^ANON_KEY=/{gsub(/"/, "", $2); print $2}')"

if [ -z "$ANON" ]; then
  echo "Could not read the local anon key." >&2
  exit 1
fi

psql_value() {
  docker exec "$DB_CONTAINER" psql -U postgres -d postgres -tA -c "$1"
}

signin() {
  curl -sS -X POST "${API}/auth/v1/token?grant_type=password" \
    -H "apikey: ${ANON}" \
    -H "Content-Type: application/json" \
    --data "{\"email\":\"$1\",\"password\":\"BayadPo123!\"}" |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])'
}

rpc() {
  local token="$1"
  local name="$2"
  local body="$3"
  curl -sS -X POST "${API}/rest/v1/rpc/${name}" \
    -H "apikey: ${ANON}" \
    -H "Authorization: Bearer ${token}" \
    -H "Content-Type: application/json" \
    --data "${body}"
}

ADA_ID="$(psql_value "select id from public.profiles where display_name = 'Ada'")"
BEN_ID="$(psql_value "select id from public.profiles where display_name = 'Ben'")"
CY_ID="$(psql_value "select id from public.profiles where display_name = 'Cy'")"
DEE_EMAIL="dee@bayadpo.test"

ADA_TOKEN="$(signin ada@bayadpo.test)"
BEN_TOKEN="$(signin ben@bayadpo.test)"
DEE_TOKEN="$(signin "$DEE_EMAIL")"

echo "== create_group =="
GROUP_JSON="$(rpc "$ADA_TOKEN" create_group "{\"p_name\":\"Baguio Trip\",\"p_group_type\":\"trip\",\"p_simplify\":true,\"p_member_emails\":[\"ben@bayadpo.test\",\"cy@bayadpo.test\"]}")"
printf '%s\n' "$GROUP_JSON"
GROUP_ID="$(printf '%s' "$GROUP_JSON" | python3 -c 'import json,sys; print(json.load(sys.stdin)["group"]["id"])')"

CLIENT_ID="$(cat /proc/sys/kernel/random/uuid)"
echo "== create_expense =="
EXPENSE_BODY="$(python3 -c 'import json,sys; print(json.dumps({"p_expense":{"group_id":sys.argv[1],"description":"Dinner","expense_date":"2026-11-30","cost_minor":10000,"currency_code":"PHP","split_method":"equal","client_request_id":sys.argv[2],"participants":[{"user_id":sys.argv[3],"paid_share_minor":10000},{"user_id":sys.argv[4],"paid_share_minor":0},{"user_id":sys.argv[5],"paid_share_minor":0}]}}))' "$GROUP_ID" "$CLIENT_ID" "$ADA_ID" "$BEN_ID" "$CY_ID")"
EXPENSE_JSON="$(rpc "$ADA_TOKEN" create_expense "$EXPENSE_BODY")"
printf '%s\n' "$EXPENSE_JSON"
EXPENSE_ID="$(printf '%s' "$EXPENSE_JSON" | python3 -c 'import json,sys; print(json.load(sys.stdin)["expense"]["id"])')"

echo "== get_group =="
rpc "$ADA_TOKEN" get_group "{\"p_group_id\":\"${GROUP_ID}\"}"
echo
echo "== get_dashboard (Ada) =="
rpc "$ADA_TOKEN" get_dashboard "{}"
echo
echo "== list_expenses (Ben) =="
rpc "$BEN_TOKEN" list_expenses "{\"p_group_id\":\"${GROUP_ID}\"}"
echo
echo "== Dee must not read the group =="
rpc "$DEE_TOKEN" get_group "{\"p_group_id\":\"${GROUP_ID}\"}"
echo
echo "== get_expense =="
rpc "$BEN_TOKEN" get_expense "{\"p_expense_id\":\"${EXPENSE_ID}\"}"
echo
