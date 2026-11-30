#!/usr/bin/env python3
"""Local BayadPo API smoke test. Creates disposable data in the local Supabase stack."""

from __future__ import annotations

import json
import subprocess
import sys
import uuid
from urllib.error import HTTPError
from urllib.request import Request, urlopen

API = "http://127.0.0.1:55321"


def status_env() -> dict[str, str]:
    output = subprocess.check_output(
        [
            "npx",
            "--yes",
            "supabase@latest",
            "status",
            "-o",
            "env",
        ],
        text=True,
        env={"PATH": "/home/cpm/.nvm/versions/node/v26.13.0/bin:/usr/local/bin:/usr/bin:/bin"},
    )
    values: dict[str, str] = {}
    for line in output.splitlines():
        if "=" not in line:
            continue
        key, value = line.split("=", 1)
        if key in {"ANON_KEY", "SECRET_KEY", "SERVICE_ROLE_KEY", "API_URL"}:
            values[key] = value.strip().strip('"')
    return values


ENV = status_env()
ANON = ENV["ANON_KEY"]
SECRET = ENV["SECRET_KEY"]


def request(
    method: str,
    path: str,
    payload: dict | None = None,
    *,
    token: str | None = None,
    key: str | None = None,
) -> tuple[int, dict | list | str]:
    body = None
    headers = {"apikey": key or ANON}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if payload is not None:
        body = json.dumps(payload).encode()
        headers["Content-Type"] = "application/json"
    req = Request(API + path, data=body, headers=headers, method=method)
    try:
        with urlopen(req, timeout=20) as response:
            raw = response.read().decode()
            return response.status, json.loads(raw) if raw else {}
    except HTTPError as error:
        raw = error.read().decode()
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            parsed = raw
        return error.code, parsed


def signin(email: str) -> str:
    status, data = request(
        "POST",
        "/auth/v1/token?grant_type=password",
        {"email": email, "password": "BayadPo123!"},
    )
    assert status == 200, f"signin {email} failed: {status} {data}"
    return data["access_token"]


def rpc(name: str, payload: dict, token: str) -> tuple[int, dict | list | str]:
    return request("POST", f"/rest/v1/rpc/{name}", payload, token=token)


def profiles() -> dict[str, str]:
    status, data = request(
        "GET",
        "/rest/v1/profiles?select=id,display_name",
        key=SECRET,
    )
    assert status == 200, f"profiles failed: {status} {data}"
    return {row["display_name"]: row["id"] for row in data}


def main() -> int:
    ids = profiles()
    ada, ben, cy, dee = (ids[name] for name in ("Ada", "Ben", "Cy", "Dee"))
    ada_token = signin("ada@bayadpo.test")
    ben_token = signin("ben@bayadpo.test")
    dee_token = signin("dee@bayadpo.test")

    def create_group(name: str = "Splits Test") -> dict:
        status, data = rpc(
            "create_group",
            {
                "p_name": name,
                "p_group_type": "trip",
                "p_simplify": True,
                "p_member_emails": ["ben@bayadpo.test", "cy@bayadpo.test"],
            },
            ada_token,
        )
        assert status == 200, f"create_group failed: {status} {data}"
        return data

    group = create_group()
    group_id = group["group"]["id"]

    def create_expense(
        *,
        method: str,
        cost: int,
        participants: list[dict],
        description: str,
        client_id: str | None = None,
        group_id_: str | None = group_id,
    ) -> tuple[int, dict | list | str]:
        return rpc(
            "create_expense",
            {
                "p_expense": {
                    "group_id": group_id_,
                    "description": description,
                    "expense_date": "2026-11-30",
                    "cost_minor": cost,
                    "currency_code": "PHP",
                    "split_method": method,
                    "client_request_id": client_id or str(uuid.uuid4()),
                    "participants": participants,
                }
            },
            ada_token,
        )

    # Exact split
    exact_id = str(uuid.uuid4())
    status, exact = create_expense(
        method="exact",
        cost=10000,
        description="Exact split",
        client_id=exact_id,
        participants=[
            {"user_id": ada, "paid_share_minor": 10000, "owed_share_minor": 5000},
            {"user_id": ben, "paid_share_minor": 0, "owed_share_minor": 3000},
            {"user_id": cy, "paid_share_minor": 0, "owed_share_minor": 2000},
        ],
    )
    assert status == 200, f"exact split failed: {status} {exact}"
    exact_owed = {p["user_id"]: p["owed_share_minor"] for p in exact["participants"]}
    assert exact_owed == {ada: 5000, ben: 3000, cy: 2000}, exact_owed

    # Percent split
    status, percent = create_expense(
        method="percent",
        cost=10000,
        description="Percent split",
        participants=[
            {"user_id": ada, "paid_share_minor": 10000, "split_value": 5000},
            {"user_id": ben, "paid_share_minor": 0, "split_value": 3000},
            {"user_id": cy, "paid_share_minor": 0, "split_value": 2000},
        ],
    )
    assert status == 200, f"percent split failed: {status} {percent}"
    percent_owed = {p["user_id"]: p["owed_share_minor"] for p in percent["participants"]}
    assert percent_owed == {ada: 5000, ben: 3000, cy: 2000}, percent_owed

    # Share split
    status, shares = create_expense(
        method="shares",
        cost=10000,
        description="Shares split",
        participants=[
            {"user_id": ada, "paid_share_minor": 10000, "split_value": 1},
            {"user_id": ben, "paid_share_minor": 0, "split_value": 2},
            {"user_id": cy, "paid_share_minor": 0, "split_value": 3},
        ],
    )
    assert status == 200, f"shares split failed: {status} {shares}"
    shares_owed = {p["user_id"]: p["owed_share_minor"] for p in shares["participants"]}
    assert shares_owed == {ada: 1667, ben: 3333, cy: 5000}, shares_owed

    # Invalid exact split must fail
    status, invalid = create_expense(
        method="exact",
        cost=10000,
        description="Bad exact split",
        participants=[
            {"user_id": ada, "paid_share_minor": 10000, "owed_share_minor": 4000},
            {"user_id": ben, "paid_share_minor": 0, "owed_share_minor": 3000},
            {"user_id": cy, "paid_share_minor": 0, "owed_share_minor": 2000},
        ],
    )
    assert status >= 400, f"invalid exact split unexpectedly succeeded: {status} {invalid}"

    # Duplicate client id returns the first expense
    status, duplicate = create_expense(
        method="exact",
        cost=10000,
        description="Exact split",
        client_id=exact_id,
        participants=[
            {"user_id": ada, "paid_share_minor": 10000, "owed_share_minor": 5000},
            {"user_id": ben, "paid_share_minor": 0, "owed_share_minor": 3000},
            {"user_id": cy, "paid_share_minor": 0, "owed_share_minor": 2000},
        ],
    )
    assert status == 200 and duplicate["expense"]["id"] == exact["expense"]["id"], duplicate

    # Update and delete with version checks
    status, updated = rpc(
        "update_expense",
        {
            "p_expense_id": exact["expense"]["id"],
            "p_version": 1,
            "p_expense": {
                "group_id": group_id,
                "description": "Exact split updated",
                "expense_date": "2026-11-30",
                "cost_minor": 12000,
                "currency_code": "PHP",
                "split_method": "exact",
                "participants": [
                    {"user_id": ada, "paid_share_minor": 12000, "owed_share_minor": 6000},
                    {"user_id": ben, "paid_share_minor": 0, "owed_share_minor": 3600},
                    {"user_id": cy, "paid_share_minor": 0, "owed_share_minor": 2400},
                ],
            },
        },
        ada_token,
    )
    assert status == 200 and updated["expense"]["version"] == 2, (status, updated)

    status, deleted = rpc(
        "delete_expense",
        {"p_expense_id": exact["expense"]["id"], "p_version": 2},
        ada_token,
    )
    assert status == 200 and deleted["success"] is True, (status, deleted)

    # Friends and direct expense
    status, friend = rpc("add_friend", {"p_email": "ben@bayadpo.test"}, ada_token)
    assert status == 200, f"add_friend failed: {status} {friend}"
    status, duplicate_friend = rpc("add_friend", {"p_email": "ben@bayadpo.test"}, ada_token)
    assert status >= 400, f"duplicate friend unexpectedly succeeded: {status} {duplicate_friend}"

    status, direct = create_expense(
        method="equal",
        cost=2000,
        description="Direct coffee",
        group_id_=None,
        participants=[
            {"user_id": ada, "paid_share_minor": 2000},
            {"user_id": ben, "paid_share_minor": 0},
        ],
    )
    assert status == 200, f"direct expense failed: {status} {direct}"
    status, friend_view = rpc("get_friend", {"p_user_id": ben}, ada_token)
    assert status == 200 and friend_view["direct_net_minor"] == 1000, (status, friend_view)

    # Invite Dee, join, read the group, then remove
    status, invite = rpc("create_group_invite", {"p_group_id": group_id}, ada_token)
    assert status == 200, f"invite failed: {status} {invite}"

    # Anonymous preview is allowed; other anonymous RPCs and direct invite reads are not.
    status, preview = request(
        "POST",
        "/rest/v1/rpc/get_join_preview",
        {"p_token": invite["token"]},
    )
    assert status == 200 and preview["group"]["id"] == group_id, (status, preview)

    status, anon_dashboard = request("POST", "/rest/v1/rpc/get_dashboard", {})
    assert status >= 400, f"anonymous get_dashboard unexpectedly succeeded: {status} {anon_dashboard}"

    status, invite_table = request(
        "GET",
        "/rest/v1/group_invites?select=token_hash,email",
        token=ada_token,
    )
    assert status >= 400, f"direct group_invites read unexpectedly succeeded: {status} {invite_table}"

    status, joined = rpc("accept_group_invite", {"p_token": invite["token"]}, dee_token)
    assert status == 200 and joined["group"]["id"] == group_id, (status, joined)
    status, dee_group = rpc("get_group", {"p_group_id": group_id}, dee_token)
    assert status == 200, f"Dee could not read joined group: {status} {dee_group}"

    status, removed = rpc(
        "remove_group_member",
        {"p_group_id": group_id, "p_user_id": dee},
        ada_token,
    )
    assert status == 200 and removed["success"] is True, (status, removed)
    status, _ = rpc("get_group", {"p_group_id": group_id}, dee_token)
    assert status >= 400, "Dee still reads the group after removal"

    print("OK: exact, percent, shares, invalid split, idempotency, update, delete, friend, direct, invite, remove")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except AssertionError as error:
        print(f"FAIL: {error}", file=sys.stderr)
        raise SystemExit(1)
