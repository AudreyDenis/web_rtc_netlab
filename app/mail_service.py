import httpx
from app.config import settings

async def send_magic_link_email(to_email: str, room_id: str, magic_link: str) -> dict:
    # Toujours afficher dans les logs serveur (idéal pour tester en local ou en démo de secours)
    print("\n" + "=" * 65)
    print(f"[MAGIC LINK GÉNÉRÉ] Salon : {room_id} | Destinataire : {to_email}")
    print(f"Lien direct : {magic_link}")
    print("=" * 65 + "\n")

    # Si aucune clé API réelle n'est configurée, on passe en mode simulation propre
    if not settings.RESEND_API_KEY or settings.RESEND_API_KEY.startswith("re_xxx"):
        return {
            "sent": False,
            "dev_mode": True,
            "message": "Mode développement actif (clé RESEND_API_KEY non configurée). Le lien a été affiché dans le terminal.",
            "preview_link": magic_link,
        }

    html_content = f"""
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="color: #111827; margin-top: 0;">Rejoindre la session WebRTC NetLab</h2>
        <p style="color: #4b5563;">Votre lien d'accès sécurisé pour le salon <strong>{room_id}</strong> est prêt (valable 30 minutes) :</p>
        <p style="margin: 28px 0;">
            <a href="{magic_link}" style="background-color: #2563eb; color: #ffffff; padding: 12px 22px; text-decoration: none; border-radius: 8px; font-weight: bold;">
                Entrer dans l'appel vidéo
            </a>
        </p>
        <p style="font-size: 12px; color: #6b7280; word-break: break-all;">Ou copiez ce lien : {magic_link}</p>
    </div>
    """

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "from": settings.MAIL_FROM,
                "to": [to_email],
                "subject": f"Accès appel vidéo - Salon {room_id}",
                "html": html_content,
            },
        )

    if response.status_code >= 400:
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