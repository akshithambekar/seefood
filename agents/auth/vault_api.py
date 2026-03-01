"""
Vault API — thin stdin/stdout JSON CLI wrapper around card_vault.py.
Called by Next.js API routes via execFile("python3", ["agents/auth/vault_api.py", ...]).

Commands
--------
  vault_api.py list
      → { "cards": [{ "label", "last4", "exp", "cardholder" }] }

  vault_api.py save            (reads JSON from stdin)
      stdin: { "card_number", "cvv", "exp_month", "exp_year",
               "cardholder_name", "billing_zip" }
      → { "last4": "4242" }

  vault_api.py get-default
      → { "card_number", "cvv", "exp_month", "exp_year",
           "cardholder_name", "billing_zip", "last4", "label" }

  vault_api.py get-by-last4 --last4 4242
      → same as get-default

  vault_api.py delete --last4 4242
      → { "deleted": true }
"""

import argparse
import json
import sys
from pathlib import Path

# allow running from any cwd
sys.path.insert(0, str(Path(__file__).parent.parent))

from dotenv import load_dotenv
load_dotenv(Path(__file__).parent.parent / ".env")

from auth.card_vault import (
    save_card,
    get_default_card,
    get_card_by_last4,
    list_cards,
    delete_card,
)


def _out(data: dict) -> None:
    print(json.dumps(data))


def cmd_list(_args) -> None:
    _out({"cards": list_cards()})


def cmd_save(_args) -> None:
    raw = sys.stdin.read()
    try:
        body = json.loads(raw)
    except json.JSONDecodeError as exc:
        _out({"error": f"Invalid JSON on stdin: {exc}"})
        sys.exit(1)

    required = ["card_number", "cvv", "exp_month", "exp_year", "cardholder_name", "billing_zip"]
    missing = [k for k in required if k not in body]
    if missing:
        _out({"error": f"Missing fields: {missing}"})
        sys.exit(1)

    # Build a friendly label like "Visa 4242"
    number = str(body["card_number"]).replace(" ", "")
    last4 = number[-4:]
    label = body.get("label") or f"Card {last4}"

    saved_last4 = save_card(
        label=label,
        card_number=number,
        cvv=str(body["cvv"]),
        exp_month=int(body["exp_month"]),
        exp_year=int(body["exp_year"]),
        cardholder_name=str(body["cardholder_name"]),
        billing_zip=str(body["billing_zip"]),
    )
    _out({"last4": saved_last4})


def cmd_get_default(_args) -> None:
    card = get_default_card()
    if not card:
        _out({"error": "No card in vault"})
        sys.exit(1)
    _out(card.model_dump())


def cmd_get_by_last4(args) -> None:
    card = get_card_by_last4(args.last4)
    if not card:
        _out({"error": f"No card with last4={args.last4}"})
        sys.exit(1)
    _out(card.model_dump())


def cmd_delete(args) -> None:
    deleted = delete_card(args.last4)
    _out({"deleted": deleted})


def main():
    parser = argparse.ArgumentParser(description="Vault API CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("list")
    sub.add_parser("save")
    sub.add_parser("get-default")

    p_get = sub.add_parser("get-by-last4")
    p_get.add_argument("--last4", required=True)

    p_del = sub.add_parser("delete")
    p_del.add_argument("--last4", required=True)

    args = parser.parse_args()

    dispatch = {
        "list": cmd_list,
        "save": cmd_save,
        "get-default": cmd_get_default,
        "get-by-last4": cmd_get_by_last4,
        "delete": cmd_delete,
    }

    try:
        dispatch[args.command](args)
    except Exception as exc:
        _out({"error": str(exc)})
        sys.exit(1)


if __name__ == "__main__":
    main()
