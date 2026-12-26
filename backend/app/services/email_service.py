"""Outgoing email behind one function, so the provider is a config choice (EMAIL_BACKEND)."""

import asyncio
import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import get_settings

log = logging.getLogger(__name__)

# subject, intro, expiry note, ignore note. {minutes} fills the expiry.
_RESET: dict[str, tuple[str, str, str, str]] = {
    "en": (
        "Reset your Landed password",
        "We got a request to reset your password. Open this link to choose a new one:",
        "The link works once and expires in {minutes} minutes.",
        "If you didn't ask for this, ignore this email. Your password stays the same.",
    ),
    "fr": (
        "Réinitialisez votre mot de passe Landed",
        "Nous avons reçu une demande de réinitialisation de votre mot de passe. "
        "Ouvrez ce lien pour en choisir un nouveau :",
        "Le lien ne fonctionne qu'une fois et expire dans {minutes} minutes.",
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message. "
        "Votre mot de passe ne change pas.",
    ),
    "es": (
        "Restablece tu contraseña de Landed",
        "Recibimos una solicitud para restablecer tu contraseña. "
        "Abre este enlace para elegir una nueva:",
        "El enlace funciona una sola vez y caduca en {minutes} minutos.",
        "Si no lo pediste, ignora este correo. Tu contraseña no cambia.",
    ),
    "zh": (
        "重置你的 Landed 密码",
        "我们收到了重置你密码的请求。请打开此链接设置新密码：",
        "该链接只能使用一次，{minutes} 分钟后失效。",
        "如果这不是你本人的操作，请忽略此邮件，你的密码不会改变。",
    ),
    "hi": (
        "अपना Landed पासवर्ड रीसेट करें",
        "हमें आपका पासवर्ड रीसेट करने का अनुरोध मिला है। नया पासवर्ड चुनने के लिए यह लिंक खोलें:",
        "यह लिंक केवल एक बार काम करता है और {minutes} मिनट में समाप्त हो जाता है।",
        "अगर यह अनुरोध आपने नहीं किया, तो इस ईमेल को अनदेखा करें। आपका पासवर्ड नहीं बदलेगा।",
    ),
    "fa": (
        "بازنشانی گذرواژه Landed",
        "درخواستی برای بازنشانی گذرواژه شما دریافت کردیم. "
        "برای انتخاب گذرواژه جدید این پیوند را باز کنید:",
        "این پیوند فقط یک بار کار می‌کند و پس از {minutes} دقیقه منقضی می‌شود.",
        "اگر این درخواست از طرف شما نبوده، این ایمیل را نادیده بگیرید. "
        "گذرواژه شما تغییری نمی‌کند.",
    ),
}


_EMAIL_CHANGE: dict[str, tuple[str, str, str, str]] = {
    "en": (
        "Confirm your new Landed email",
        "Open this link to use this address for your Landed account:",
        "The link works once and expires in {minutes} minutes.",
        "If you didn't ask for this, ignore this email. Nothing will change.",
    ),
    "fr": (
        "Confirmez votre nouveau courriel Landed",
        "Ouvrez ce lien pour utiliser cette adresse avec votre compte Landed :",
        "Le lien ne fonctionne qu'une fois et expire dans {minutes} minutes.",
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message. Rien ne changera.",
    ),
    "es": (
        "Confirma tu nuevo correo de Landed",
        "Abre este enlace para usar esta dirección en tu cuenta de Landed:",
        "El enlace funciona una sola vez y caduca en {minutes} minutos.",
        "Si no lo pediste, ignora este correo. No cambiará nada.",
    ),
    "zh": (
        "确认你的 Landed 新邮箱",
        "请打开此链接，将此邮箱用于你的 Landed 账户：",
        "该链接只能使用一次，{minutes} 分钟后失效。",
        "如果这不是你本人的操作，请忽略此邮件，不会有任何更改。",
    ),
    "hi": (
        "अपने नए Landed ईमेल की पुष्टि करें",
        "अपने Landed खाते के लिए इस पते का उपयोग करने के लिए यह लिंक खोलें:",
        "यह लिंक केवल एक बार काम करता है और {minutes} मिनट में समाप्त हो जाता है।",
        "अगर यह अनुरोध आपने नहीं किया, तो इस ईमेल को अनदेखा करें। कुछ नहीं बदलेगा।",
    ),
    "fa": (
        "ایمیل جدید Landed خود را تأیید کنید",
        "برای استفاده از این نشانی در حساب Landed خود، این پیوند را باز کنید:",
        "این پیوند فقط یک بار کار می‌کند و پس از {minutes} دقیقه منقضی می‌شود.",
        "اگر این درخواست از طرف شما نبوده، این ایمیل را نادیده بگیرید. چیزی تغییر نمی‌کند.",
    ),
}


def render_password_reset(locale: str, link: str) -> tuple[str, str]:
    return _render(_RESET, locale, link)


def render_email_change(locale: str, link: str) -> tuple[str, str]:
    return _render(_EMAIL_CHANGE, locale, link)


def _render(
    texts: dict[str, tuple[str, str, str, str]], locale: str, link: str,
) -> tuple[str, str]:
    subject, intro, expiry, ignore = texts.get(locale, texts["en"])
    minutes = get_settings().password_reset_ttl_minutes
    return subject, f"{intro}\n\n{link}\n\n{expiry.format(minutes=minutes)}\n{ignore}\n"


def _send_smtp(to: str, subject: str, body: str) -> None:
    s = get_settings()
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = s.email_from, to, subject
    msg.set_content(body)
    with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=10) as smtp:
        # Without a context smtplib skips certificate checks.
        smtp.starttls(context=ssl.create_default_context())
        if s.smtp_user:
            smtp.login(s.smtp_user, s.smtp_password)
        smtp.send_message(msg)


async def send_email(to: str, subject: str, body: str) -> None:
    """Never raises: it runs after the response, and a mail outage must not change what the
    caller (forgot-password) tells the visitor, or reveal which addresses have accounts."""
    s = get_settings()
    try:
        if s.email_backend == "smtp":
            await asyncio.to_thread(_send_smtp, to, subject, body)
        elif s.is_production:
            log.warning("EMAIL_BACKEND=log in production: email not sent")
        else:
            log.info("email to=%s subject=%s\n%s", to, subject, body)
    except Exception:
        log.exception("email send failed")
