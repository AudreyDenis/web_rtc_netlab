import httpx
from app.config import settings

async def send_magic_link_email(to_email: str, room_id: str, magic_link: str) -> dict:
    print("\n" + "=" * 65)
    print(f"[MAGIC LINK GÉNÉRÉ] Salon : {room_id} | Destinataire : {to_email}")
    print(f"Lien direct : {magic_link}")
    print("=" * 65 + "\n")

    if not settings.BREVO_API_KEY or not settings.MAIL_FROM:
        return {
            "sent": False,
            "dev_mode": True,
            "message": "Clé BREVO_API_KEY ou MAIL_FROM manquante. Utilisez le lien de secours.",
            "preview_link": magic_link,
        }

    html_content = f"""
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; border: 2px solid #111210;">
        <h2 style="color: #111210; margin-top: 0;">Accès session WebRTC NetLab</h2>
        <p style="color: #374151;">Votre lien d'accès sécurisé pour le salon <strong>{room_id}</strong> est prêt (valable 30 minutes) :</p>
        <p style="margin: 28px 0;">
            <a href="{magic_link}" style="background-color: #ff9f1c; color: #111210; padding: 12px 22px; text-decoration: none; font-weight: bold; border: 2px solid #111210;">
                Entrer dans l'appel vidéo
            </a>
        </p>
        <p style="font-size: 12px; color: #6b7280; word-break: break-all;">Ou copiez ce lien : {magic_link}</p>
    </div>
    """

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={
                "api-key": settings.BREVO_API_KEY,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            json={
                "sender": {
                    "name": "WebRTC NetLab",
                    "email": settings.MAIL_FROM,
                },
                "to": [{"email": to_email}],
                "subject": f"Accès appel vidéo - Salon {room_id}",
                "htmlContent": html_content,
            },
        )

    if response.status_code >= 400:
        print(f"[ERREUR BREVO {response.status_code}] {response.text}")
        return {
            "sent": False,
            "dev_mode": False,
            "message": f"Erreur API Mail ({response.status_code}). Utilisez le lien de secours.",
            "preview_link": magic_link,
        }

    return {
        "sent": True,
        "dev_mode": False,
        "message": f"Lien envoyé par e-mail à {to_email}.",
    }