import secrets
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect, Form, Query
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from app.config import settings
from app.auth_service import create_room_token, verify_room_token
from app.mail_service import send_magic_link_email
from app.signaling_manager import signaling_manager

app = FastAPI(title="WebRTC NetLab - Master Project")

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")


@app.get("/health")
async def health_check():
    return {"status": "ok"}


@app.get("/", response_class=HTMLResponse)
async def home_page(request: Request):
    return templates.TemplateResponse(request, "home.html", {})


@app.post("/api/rooms")
async def create_room(request: Request, host_email: str = Form(...)):
    room_id = f"lab-{secrets.token_hex(3)}"
    base_url = str(request.base_url).rstrip("/")
    # En production derrière un proxy HTTPS (Render), forcer https si nécessaire
    if settings.APP_BASE_URL and "localhost" not in settings.APP_BASE_URL:
        base_url = settings.APP_BASE_URL

    host_token = create_room_token(host_email, room_id)
    return {
        "room_id": room_id,
        "invite_url": f"{base_url}/invite/{room_id}",
        "host_room_url": f"{base_url}/room/{room_id}?token={host_token}",
    }


@app.get("/invite/{room_id}", response_class=HTMLResponse)
async def invite_page(request: Request, room_id: str):
    return templates.TemplateResponse(request, "invite.html", {"room_id": room_id})


@app.post("/api/invite/{room_id}")
async def send_invite_link(request: Request, room_id: str, email: str = Form(...)):
    base_url = str(request.base_url).rstrip("/")
    if settings.APP_BASE_URL and "localhost" not in settings.APP_BASE_URL:
        base_url = settings.APP_BASE_URL

    token = create_room_token(email, room_id)
    magic_link = f"{base_url}/room/{room_id}?token={token}"
    result = await send_magic_link_email(email, room_id, magic_link)
    return JSONResponse(result)


@app.get("/room/{room_id}", response_class=HTMLResponse)
async def room_page(request: Request, room_id: str, token: str = Query(...)):
    user_email = verify_room_token(token, room_id)
    base_url = str(request.base_url).rstrip("/")
    if settings.APP_BASE_URL and "localhost" not in settings.APP_BASE_URL:
        base_url = settings.APP_BASE_URL

    return templates.TemplateResponse(
        request,
        "room.html",
        {
            "room_id": room_id,
            "user_email": user_email,
            "token": token,
            "invite_url": f"{base_url}/invite/{room_id}",
            "ice_servers": settings.get_ice_servers(),
        },
    )


@app.websocket("/ws/{room_id}")
async def websocket_signaling(websocket: WebSocket, room_id: str, token: str = Query(...)):
    try:
        user_email = verify_room_token(token, room_id)
    except Exception:
        await websocket.close(code=1008)
        return

    connected = await signaling_manager.connect(room_id, websocket, user_email)
    if not connected:
        return

    try:
        while True:
            data = await websocket.receive_json()
            data["sender"] = user_email
            await signaling_manager.relay(room_id, websocket, data)
    except WebSocketDisconnect:
        await signaling_manager.disconnect(room_id, websocket)