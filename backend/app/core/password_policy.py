"""Password strength for new passwords (#62).

No network call (Pwned Passwords would add an outside dependency to signup): a short list of the
most common passwords and the patterns behind them, checked after undoing simple substitutions
(p@ssw0rd) and trailing digits/symbols (password123!). Long passphrases always pass these rules.

Mirrored in frontend/src/components/auth/validation.ts: keep the two lists in step.
"""

import re

MIN_PASSWORD_LENGTH = 8

COMMON_PASSWORDS = frozenset({
    "password", "passwort", "motdepasse", "contrasena", "contraseña", "parol", "haslo", "qwerty",
    "qwertyui", "qwertyuiop", "azerty", "azertyuiop", "asdfgh", "asdfghjk", "asdfghjkl", "zxcvbn",
    "zxcvbnm", "qazwsx", "qazwsxedc", "zaqwsx", "zaqxsw", "abc", "abcd", "abcdef", "abcdefg",
    "abcdefgh", "iloveyou", "welcome", "letmein", "monkey", "dragon", "football", "baseball",
    "soccer", "hockey", "basketball", "sunshine", "princess", "admin", "administrator", "root",
    "user", "login", "master", "shadow", "superman", "batman", "trustno", "secret", "hello",
    "freedom", "whatever", "starwars", "computer", "internet", "samsung", "google", "iphone",
    "charlie", "michael", "jennifer", "jessica", "ashley", "daniel", "thomas", "jordan", "hunter",
    "ranger", "buster", "summer", "winter", "spring", "autumn", "love", "lovely", "family",
    "money", "default", "changeme", "test", "tester", "guest", "student", "students", "school",
    "college", "university", "canada", "toronto", "ontario", "maple", "landed", "newcomer",
    "bonjour", "soleil", "chocolat", "loulou", "doudou", "amour", "hola", "amor", "teamo",
    "tequiero", "pakistan", "india", "iran", "china", "mexico", "nigeria", "brazil", "pokemon",
    "naruto", "minecraft", "fortnite", "killer", "access", "flower", "cookie", "cheese", "banana",
    "orange", "purple", "silver", "golden", "diamond", "angel", "baby", "mustang", "ferrari",
    "corvette", "matrix", "ninja", "qwer", "asdf", "zxcv", "aaaa",
})

_LEET = str.maketrans({"@": "a", "4": "a", "0": "o", "1": "i", "!": "i", "3": "e", "$": "s",
                       "5": "s", "7": "t", "+": "t"})
_KEYBOARD_ROWS = ("qwertyuiop", "asdfghjkl", "zxcvbnm", "azertyuiop", "qsdfghjklm",
                  "1234567890", "0987654321")
_ALPHABET = "abcdefghijklmnopqrstuvwxyz"
_DIGITS = "01234567890"


def _is_run(value: str) -> bool:
    """True for 12345678, 87654321, abcdefgh, qwertyui, ... (any run along one sequence)."""
    if len(value) < 4:
        return False
    for seq in (_ALPHABET, _DIGITS, *_KEYBOARD_ROWS):
        for s in (seq, seq[::-1]):
            # Sequences may wrap (…7890123…) so search in the doubled string.
            if value in s + s:
                return True
    return False


def _core(value: str) -> str:
    """Drop leading/trailing digits and symbols: "Password123!" -> "password"."""
    return re.sub(r"^[\W\d_]+|[\W\d_]+$", "", value)


def is_weak_password(password: str, *, email: str = "", name: str = "") -> bool:
    folded = password.casefold().strip()
    if len(set(folded)) <= 2:  # aaaaaaaa, abababab, 11112222
        return True
    compact = re.sub(r"[\s\-_.]", "", folded)
    if _is_run(compact):
        return True
    personal = {email.casefold().split("@")[0], *name.casefold().split(), "landed"}
    personal = {re.sub(r"[\W\d_]", "", p) for p in personal}
    for candidate in {compact, compact.translate(_LEET)}:
        for value in (candidate, _core(candidate), _core(compact).translate(_LEET)):
            if value in COMMON_PASSWORDS or _is_run(value):
                return True
            if len(value) >= 3 and value in personal:
                return True
    return False
