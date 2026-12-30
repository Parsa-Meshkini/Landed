"""Auth (K-1.1): register, login, refresh, logout, me, change-password."""

import hashlib
import json

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response, status

from app.api.campus_limits import (
    campus_pass_ip_limit_if_code,
    campus_pass_user_limit_if_code,
    user_or_ip_key,
)
from app.api.deps import DB, CurrentUser
from app.api.responses import AUTHED, ERR
from app.core.config import get_settings
from app.core.rate_limit import client_ip, rate_limit
from app.core.store import get_store
from app.schemas.auth import (
    ChangeEmailRequest,
    ChangePasswordRequest,
    ConfirmEmailRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    User,
)
from app.services import auth_service, email_service, plans

router = APIRouter(prefix="/auth", tags=["auth"])


def _digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()[:32]


async def _login_account_key(request: Request) -> str:
    """One bucket per email on this network. The address is hashed so Redis never stores it."""
    try:
        payload = await request.json()
    except (UnicodeDecodeError, json.JSONDecodeError):
        payload = None
    email = ""
    if isinstance(payload, dict):
        raw = payload.get("email")
        if isinstance(raw, str):
            email = raw.strip().lower()
    host = client_ip(request)
    if not email:
        return f"ip:{host}"
    return f"ip:{host}:{_digest(email)}"


def _refresh_session_key(request: Request) -> str | None:
    """One bucket per browser. No cookie: nothing to protect here; the IP cap still applies."""
    raw = request.cookies.get(get_settings().refresh_cookie_name, "")
    if not raw:
        return None
    return _digest(raw)


# Account bucket first. FastAPI stops when a dependency raises, so guesses past one
# account's own cap do not also spend the room's IP ceiling. Guesses under that cap do,
# which is what stops one address from trying every account.
_login_account_limit = rate_limit(
    "login-account", lambda: get_settings().rate_limit_auth_per_minute, 60,
    identity=_login_account_key,
)
_login_ip_limit = rate_limit("login-ip", lambda: get_settings().rate_limit_auth_ip_per_minute, 60)
_register_limit = rate_limit(
    "register", lambda: get_settings().rate_limit_register_per_minute, 60
)
_refresh_session_limit = rate_limit(
    "refresh-session", lambda: get_settings().rate_limit_refresh_per_minute, 60,
    identity=_refresh_session_key,
)
_refresh_ip_limit = rate_limit(
    "refresh-ip", lambda: get_settings().rate_limit_refresh_ip_per_minute, 60
)
# Same auth budget as login: guessing the current password must not be free.
_change_password_limit = rate_limit(
    "change-password",
    lambda: get_settings().rate_limit_auth_per_minute,
    60,
    identity=user_or_ip_key,
)
# Per-IP first (like login), then per IP+email. Reset guesses only face the IP ceiling: tokens
# are 256-bit random.
_password_reset_limit = rate_limit(
    "password-reset-ip", lambda: get_settings().rate_limit_password_reset_ip_per_hour, 3600
)
_password_reset_account_limit = rate_limit(
    "password-reset-account", lambda: get_settings().rate_limit_password_reset_account_per_hour,
    3600, identity=_login_account_key,
)


async def _may_mail(kind: str, address: str) -> bool:
    """Silent per-address cap: over it the answer stays the same but nothing is sent."""
    s = get_settings()
    sent, _ = await get_store().incr_window(
        f"mail:{kind}:{_digest(address)}", s.password_reset_ttl_minutes * 60)
    return sent <= s.password_reset_mails_per_address


def _cookie(request: Request) -> str | None:
    return request.cookies.get(get_settings().refresh_cookie_name)


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED,
             dependencies=[
                 Depends(campus_pass_ip_limit_if_code),
                 Depends(campus_pass_user_limit_if_code),
                 Depends(_register_limit),
             ],
             responses={400: ERR, 404: ERR, 409: ERR, 429: ERR})
async def register(body: RegisterRequest, response: Response, db: DB) -> TokenResponse:
    """Create an account. Errors: `WEAK_PASSWORD` (422: common or easy to guess),
    `EMAIL_TAKEN` (409), `REFERRAL_CODE_INVALID` /
    `CAMPUS_CODE_INVALID` (404), `CAMPUS_CODE_UNAVAILABLE` (409). Sets the refresh cookie."""
    user = await auth_service.register(db, body)
    return await auth_service.issue_session(db, user, response)


@router.post("/login", response_model=TokenResponse,
             dependencies=[Depends(_login_account_limit), Depends(_login_ip_limit)],
             responses={401: ERR, 429: ERR})
async def login(body: LoginRequest, response: Response, db: DB) -> TokenResponse:
    """Errors: `INVALID_CREDENTIALS` (401). Sets the refresh cookie."""
    user = await auth_service.authenticate(db, body.email, body.password)
    return await auth_service.issue_session(db, user, response)


@router.post("/refresh", response_model=TokenResponse,
             dependencies=[Depends(_refresh_session_limit), Depends(_refresh_ip_limit)],
             responses={401: ERR, 429: ERR})
async def refresh(request: Request, response: Response, db: DB) -> TokenResponse:
    """Uses the HttpOnly refresh cookie (no body) and rotates it.
    Errors: `INVALID_REFRESH_TOKEN` (401)."""
    grant = await auth_service.rotate_refresh(db, _cookie(request))
    result = await auth_service.issue_session(db, grant.user, response, rotated_from=grant.rotated)
    await db.commit()
    return result


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request) -> Response:
    """Revokes the refresh token and clears the cookie. Works with or without a session."""
    await auth_service.logout(_cookie(request))
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    auth_service.clear_refresh_cookie(response)
    return response


@router.get("/me", response_model=User, responses=AUTHED)
async def me(user: CurrentUser, db: DB) -> User:
    return await plans.user_out(db, user)


@router.post(
    "/change-password",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(_change_password_limit)],
    responses={401: ERR, 422: ERR, 429: ERR},
)
async def change_password(
    body: ChangePasswordRequest, user: CurrentUser, db: DB,
) -> Response:
    """Update the signed-in user's password and sign out every other session. This browser gets
    a new refresh cookie; its old access token stops working, so refresh to continue.
    Errors: `INVALID_CREDENTIALS` (401), `WEAK_PASSWORD` (422)."""
    await auth_service.change_password(
        db, user, body.current_password, body.new_password,
    )
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    await auth_service.issue_session(db, user, response)
    return response


@router.post(
    "/change-email",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(_change_password_limit)],
    responses={401: ERR, 429: ERR},
)
async def change_email(
    body: ChangeEmailRequest, background: BackgroundTasks, user: CurrentUser, db: DB,
) -> dict[str, bool]:
    """Email a confirmation link to the new address; the email changes only once it is opened.
    202 even when the address is taken, so this can't be used to find accounts.
    Errors: `INVALID_CREDENTIALS` (401)."""
    new_email = body.new_email.lower()
    token = await auth_service.start_email_change(db, user, body.current_password, new_email)
    # Capped per sender too, so one account can't mail many strangers.
    if (
        token is not None
        and await _may_mail("change-email-from", str(user.id))
        and await _may_mail("change-email", new_email)
    ):
        link = f"{get_settings().frontend_url.rstrip('/')}/confirm-email?token={token}"
        subject, text = email_service.render_email_change(user.locale.value, link)
        background.add_task(email_service.send_email, new_email, subject, text)
    return {"accepted": True}


@router.post(
    "/email/confirm",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(_password_reset_limit)],
    responses={400: ERR, 429: ERR},
)
async def confirm_email(
    body: ConfirmEmailRequest, background: BackgroundTasks, db: DB,
) -> Response:
    """Apply an email change with the emailed token. No session needed: the link may be opened
    on another device. The previous address gets a notice.
    Errors: `INVALID_EMAIL_TOKEN` (400: unknown, used or expired)."""
    old_email, locale = await auth_service.confirm_email_change(db, body.token)
    subject, text = email_service.render_email_changed(locale)
    background.add_task(email_service.send_email, old_email, subject, text)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/password/forgot",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(_password_reset_limit), Depends(_password_reset_account_limit)],
    responses={429: ERR},
)
async def forgot_password(
    body: ForgotPasswordRequest, background: BackgroundTasks, db: DB,
) -> dict[str, bool]:
    """Always 202, whether or not the email has an account, so this can't be used to find
    accounts. If it does, a single-use link is emailed in the background."""
    started = await auth_service.start_password_reset(db, body.email)
    if started is not None:
        user, token = started
        if not await _may_mail("password-reset", user.email):
            return {"accepted": True}
        link = f"{get_settings().frontend_url.rstrip('/')}/reset-password?token={token}"
        subject, text = email_service.render_password_reset(user.locale.value, link)
        background.add_task(email_service.send_email, user.email, subject, text)
    return {"accepted": True}


@router.post(
    "/password/reset",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(_password_reset_limit)],
    responses={400: ERR, 422: ERR, 429: ERR},
)
async def reset_password(body: ResetPasswordRequest, db: DB) -> Response:
    """Set a new password with the emailed token and sign the account out everywhere.
    Errors: `INVALID_RESET_TOKEN` (400: unknown, used or expired), `WEAK_PASSWORD` (422)."""
    await auth_service.reset_password(db, body.token, body.new_password)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
