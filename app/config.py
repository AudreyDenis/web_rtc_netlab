import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    APP_BASE_URL: str = os.getenv("APP_BASE_URL", "http://localhost:8000").rstrip("/")
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "dev_secret_key_master_webrtc")
    JWT_ALGORITHM: str = "HS256"
    TOKEN_EXPIRE_MINUTES: int = 30

    # Service d'envoi d'e-mails 
    RESEND_API_KEY: str = os.getenv("RESEND_API_KEY", "")
    MAIL_FROM: str = os.getenv("MAIL_FROM", "audrey-webrtc-lab@resend.cfi.ciras")

    # Serveur TURN
    TURN_URL: str = os.getenv("TURN_URL", "")
    TURN_USERNAME: str = os.getenv("TURN_USERNAME", "")
    TURN_CREDENTIAL: str = os.getenv("TURN_CREDENTIAL", "")

    def get_ice_servers(self) -> list:
        servers = [
            {"urls": "stun:stun.l.google.com:19302"},
            {"urls": "stun:stun1.l.google.com:19302"},
        ]
        if self.TURN_URL and self.TURN_USERNAME and self.TURN_CREDENTIAL:
            # Supporte une ou plusieurs URLs TURN séparées par des virgules
            urls = [u.strip() for u in self.TURN_URL.split(",") if u.strip()]
            servers.append({
                "urls": urls if len(urls) > 1 else urls[0],
                "username": self.TURN_USERNAME,
                "credential": self.TURN_CREDENTIAL,
            })
        return servers

settings = Settings()