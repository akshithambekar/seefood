"""
Local encrypted card vault.

Card numbers and CVVs are encrypted with Fernet symmetric encryption before
being written to disk. The encryption key is derived from VAULT_PASSPHRASE
in your .env file — without it the vault cannot be read.

Vault file: agents/auth/card_vault.json  (gitignored)
"""

import json
import os
import base64
from pathlib import Path
from typing import Optional
from pydantic import BaseModel
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

VAULT_PATH = Path(__file__).parent / "card_vault.json"
SALT = b"seefood_vault_v1"   # fixed salt — key security comes from passphrase strength


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

class VaultCard(BaseModel):
    """A single stored card. Sensitive fields are Fernet-encrypted strings."""
    label: str                          # friendly name, e.g. "Visa 4242"
    card_number_enc: str                # encrypted
    cvv_enc: str                        # encrypted
    exp_month: int
    exp_year: int
    cardholder_name: str
    billing_zip: str
    last4: str                          # plaintext — used to match against Stripe


class CardVaultData(BaseModel):
    cards: list[VaultCard] = []


class PlaintextCard(BaseModel):
    """Decrypted card — only lives in memory, never written to disk."""
    label: str
    card_number: str
    cvv: str
    exp_month: int
    exp_year: int
    cardholder_name: str
    billing_zip: str
    last4: str


# ---------------------------------------------------------------------------
# Key derivation
# ---------------------------------------------------------------------------

def _derive_key(passphrase: str) -> bytes:
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=SALT,
        iterations=480_000,
    )
    return base64.urlsafe_b64encode(kdf.derive(passphrase.encode()))


def _get_fernet() -> Fernet:
    passphrase = os.environ.get("VAULT_PASSPHRASE")
    if not passphrase:
        raise RuntimeError(
            "VAULT_PASSPHRASE is not set in your .env file. "
            "Add a strong passphrase to encrypt/decrypt stored cards."
        )
    return Fernet(_derive_key(passphrase))


# ---------------------------------------------------------------------------
# Vault read / write
# ---------------------------------------------------------------------------

def _load_vault() -> CardVaultData:
    if not VAULT_PATH.exists():
        return CardVaultData()
    with open(VAULT_PATH, encoding="utf-8") as f:
        return CardVaultData.model_validate_json(f.read())


def _save_vault(vault: CardVaultData) -> None:
    VAULT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(VAULT_PATH, "w", encoding="utf-8") as f:
        f.write(vault.model_dump_json(indent=2))


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def save_card(
    label: str,
    card_number: str,
    cvv: str,
    exp_month: int,
    exp_year: int,
    cardholder_name: str,
    billing_zip: str,
) -> str:
    """
    Encrypt and store a card in the local vault.
    Returns the last4 digits of the card.
    """
    fernet = _get_fernet()
    last4 = card_number.replace(" ", "")[-4:]

    vault = _load_vault()

    # replace existing card with same last4 if present
    vault.cards = [c for c in vault.cards if c.last4 != last4]

    vault.cards.append(VaultCard(
        label=label,
        card_number_enc=fernet.encrypt(card_number.encode()).decode(),
        cvv_enc=fernet.encrypt(cvv.encode()).decode(),
        exp_month=exp_month,
        exp_year=exp_year,
        cardholder_name=cardholder_name,
        billing_zip=billing_zip,
        last4=last4,
    ))

    _save_vault(vault)
    return last4


def get_card_by_last4(last4: str) -> Optional[PlaintextCard]:
    """
    Retrieve and decrypt a card by its last 4 digits.
    Returns None if not found.
    """
    vault = _load_vault()
    match = next((c for c in vault.cards if c.last4 == last4), None)
    if not match:
        return None

    fernet = _get_fernet()
    return PlaintextCard(
        label=match.label,
        card_number=fernet.decrypt(match.card_number_enc.encode()).decode(),
        cvv=fernet.decrypt(match.cvv_enc.encode()).decode(),
        exp_month=match.exp_month,
        exp_year=match.exp_year,
        cardholder_name=match.cardholder_name,
        billing_zip=match.billing_zip,
        last4=match.last4,
    )


def get_default_card() -> Optional[PlaintextCard]:
    """Return the first stored card, or None if vault is empty."""
    vault = _load_vault()
    if not vault.cards:
        return None
    return get_card_by_last4(vault.cards[0].last4)


def list_cards() -> list[dict]:
    """List stored cards (label + last4 only — no sensitive data)."""
    vault = _load_vault()
    return [
        {
            "label": c.label,
            "last4": c.last4,
            "exp": f"{c.exp_month:02d}/{c.exp_year}",
            "cardholder": c.cardholder_name,
        }
        for c in vault.cards
    ]


def delete_card(last4: str) -> bool:
    """Remove a card from the vault. Returns True if it was found and deleted."""
    vault = _load_vault()
    before = len(vault.cards)
    vault.cards = [c for c in vault.cards if c.last4 != last4]
    if len(vault.cards) < before:
        _save_vault(vault)
        return True
    return False
