"""
CLI to manage cards in the local encrypted vault.

USAGE
-----
    # Add / update a card (prompts securely for card number and CVV)
    python agents/auth/save_card.py add

    # List stored cards (no sensitive data shown)
    python agents/auth/save_card.py list

    # Delete a card by last 4 digits
    python agents/auth/save_card.py delete --last4 4242

Requires VAULT_PASSPHRASE in your .env file.
"""

import getpass
import sys
from pathlib import Path
from dotenv import load_dotenv

# allow running from repo root or from agents/
sys.path.insert(0, str(Path(__file__).parents[1]))

load_dotenv(Path(__file__).parents[2] / "agents" / ".env")

from auth.card_vault import save_card, list_cards, delete_card


def cmd_add():
    print("\n=== Add Card to Local Vault ===\n")
    print("Card number and CVV are entered securely (hidden input).")
    print("They will be encrypted before being saved to disk.\n")

    label = input("Label (e.g. 'Visa personal', 'Amex work'): ").strip()
    card_number = getpass.getpass("Card number (no spaces): ").strip()
    cvv = getpass.getpass("CVV: ").strip()

    exp_raw = input("Expiry (MM/YY or MM/YYYY): ").strip()
    parts = exp_raw.replace("-", "/").split("/")
    exp_month = int(parts[0])
    exp_year = int(parts[1]) if len(parts[1]) == 4 else 2000 + int(parts[1])

    cardholder_name = input("Cardholder name (as on card): ").strip()
    billing_zip = input("Billing ZIP / postcode: ").strip()

    last4 = save_card(
        label=label,
        card_number=card_number,
        cvv=cvv,
        exp_month=exp_month,
        exp_year=exp_year,
        cardholder_name=cardholder_name,
        billing_zip=billing_zip,
    )
    print(f"\nCard ending in {last4} saved and encrypted successfully.")


def cmd_list():
    cards = list_cards()
    if not cards:
        print("No cards stored in vault.")
        return
    print(f"\n{'Label':<25} {'Last4':<6} {'Expiry':<8} Cardholder")
    print("-" * 60)
    for c in cards:
        print(f"{c['label']:<25} {c['last4']:<6} {c['exp']:<8} {c['cardholder']}")


def cmd_delete(last4: str):
    if delete_card(last4):
        print(f"Card ending in {last4} removed from vault.")
    else:
        print(f"No card ending in {last4} found in vault.")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Manage local encrypted card vault")
    sub = parser.add_subparsers(dest="command")

    sub.add_parser("add", help="Add or update a card")
    sub.add_parser("list", help="List stored cards")

    del_parser = sub.add_parser("delete", help="Delete a card")
    del_parser.add_argument("--last4", required=True, help="Last 4 digits of card to delete")

    args = parser.parse_args()

    if args.command == "add":
        cmd_add()
    elif args.command == "list":
        cmd_list()
    elif args.command == "delete":
        cmd_delete(args.last4)
    else:
        parser.print_help()
