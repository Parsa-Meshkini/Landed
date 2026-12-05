"""Random human-friendly codes (referral codes, verification ids)."""

import secrets

# No 0/O/1/I/L to avoid confusion when codes are read aloud or typed from a phone.
_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


def random_code(length: int = 8) -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(length))
