from datetime import datetime, timedelta, timezone
import jwt
from fastapi import HTTPException
from app.config import settings

def create_room_token(email: str, room_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": email.strip().lower(),
        "room_id": room_id,
        "exp": expire,
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)

def verify_room_token(token: str, expected_room_id: str) -> str:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        room_id = payload.get("room_id")
        email = payload.get("sub")
        if room_id != expected_room_id or not email:
            raise HTTPException(status_code=403, detail="Jeton invalide pour ce salon.")
        return email
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=403, detail="Ce lien d'accès a expiré (validité : 30 min).")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=403, detail="Lien d'accès invalide ou corrompu.")