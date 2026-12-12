import pytest

from app.core.password_policy import is_weak_password

WHO = {"email": "aisha.rahimi@yorku.ca", "name": "Aisha Rahimi"}


@pytest.mark.parametrize("password", [
    "12345678", "87654321", "90123456", "abcdefgh", "hgfedcba", "qwertyui", "asdfghjkl", "azertyui",
    "aaaaaaaa", "abababab", "11112222", "password", "PASSWORD", "Password123!", "p@ssw0rd",
    "P4ssw0rd!", "motdepasse", "contraseña", "iloveyou", "Summer2024!", "letmein!!", "landed2026",
    "aisha2024", "Rahimi!!1", "aisharahimi", "abc12345",
])
def test_weak(password: str) -> None:
    assert is_weak_password(password, **WHO)


@pytest.mark.parametrize("password", [
    "correct-horse", "correct-horse-1", "s3cure-pass!", "admin-demo-password", "Tr0ub4dor&3x",
    "maple syrup on toast", "blue-kettle-42", "ma belle étoile", "رمز عبور قوی من",
    "我的密码很长很安全",
])
def test_strong(password: str) -> None:
    assert not is_weak_password(password, **WHO)
