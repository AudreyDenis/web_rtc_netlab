from typing import Dict, List, Tuple
from fastapi import WebSocket

class SignalingManager:
    def __init__(self):
        # room_id -> liste de tuples (websocket, email)
        self.rooms: Dict[str, List[Tuple[WebSocket, str]]] = {}

    async def connect(self, room_id: str, websocket: WebSocket, email: str) -> bool:
        await websocket.accept()
        room = self.rooms.setdefault(room_id, [])

        if len(room) >= 2:
            await websocket.send_json({
                "type": "room_full",
                "message": "Ce salon est limité à 2 participants pour l'analyse P2P."
            })
            await websocket.close(code=1008)
            return False

        room.append((websocket, email))

        # Si les 2 pairs sont présents, on lance la négociation WebRTC
        if len(room) == 2:
            caller_ws, caller_email = room[0]
            callee_ws, callee_email = room[1]

            await caller_ws.send_json({
                "type": "peer_ready",
                "peer_email": callee_email,
                "should_create_offer": True,
            })
            await callee_ws.send_json({
                "type": "peer_ready",
                "peer_email": caller_email,
                "should_create_offer": False,
            })
        else:
            await websocket.send_json({
                "type": "waiting",
                "message": "En attente du second participant..."
            })
        return True

    async def relay(self, room_id: str, sender: WebSocket, payload: dict):
        for ws, _ in self.rooms.get(room_id, []):
            if ws != sender:
                await ws.send_json(payload)

    async def disconnect(self, room_id: str, websocket: WebSocket):
        room = self.rooms.get(room_id, [])
        disconnected_email = None

        for item in list(room):
            if item[0] == websocket:
                disconnected_email = item[1]
                room.remove(item)
                break

        if not room:
            self.rooms.pop(room_id, None)
        else:
            for ws, _ in room:
                await ws.send_json({
                    "type": "peer_left",
                    "peer_email": disconnected_email or "Participant",
                })

signaling_manager = SignalingManager()