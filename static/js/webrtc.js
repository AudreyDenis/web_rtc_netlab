(async () => {
    const cfg = window.NETLAB_CONFIG;
    const Analytics = window.NetLabAnalytics;

    let localStream = null;
    let pc = null;
    let ws = null;
    let currentPolicy = 'all';
    let pendingCandidates = [];

    const localVideo = document.getElementById('local-video');
    const remoteVideo = document.getElementById('remote-video');
    const wsStatusEl = document.getElementById('ws-status');
    const iceStateEl = document.getElementById('stat-ice-state');
    const remoteLabelEl = document.getElementById('remote-label');

    // 1. Acquisition caméra + micro (avec repli gracieux si pas de webcam disponible)
    async function initLocalMedia() {
        try {
            localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            localVideo.srcObject = localStream;
            Analytics.logEvent('MEDIA', 'Caméra et microphone acquis avec succès.');
        } catch (err) {
            Analytics.logEvent('MEDIA-WARN', `Accès caméra/micro refusé ou occupé (${err.name}). Passage en mode réception/test réseau seul.`);
            localStream = new MediaStream();
        }
    }

    // 2. Filtrage dynamique des serveurs ICE selon le mode expérimental choisi
    function buildRtcConfig(policy) {
        let servers = cfg.iceServers || [];
        let transportPolicy = 'all';

        if (policy === 'stun_only') {
            servers = servers.filter(s => {
                const u = Array.isArray(s.urls) ? s.urls.join(',') : s.urls;
                return u.startsWith('stun:');
            });
            transportPolicy = 'all';
        } else if (policy === 'relay') {
            transportPolicy = 'relay'; // Oblige WebRTC à passer exclusivement par TURN
        }

        return {
            iceServers: servers,
            iceTransportPolicy: transportPolicy
        };
    }

    // 3. Création de l'objet RTCPeerConnection et écouteurs de télémétrie
    function createPeerConnection(policy = currentPolicy) {
        if (pc) {
            Analytics.stopPolling();
            pc.close();
        }

        pendingCandidates = [];
        Analytics.resetCounters(policy);
        const rtcConfig = buildRtcConfig(policy);
        Analytics.logEvent('CONFIG', `Initialisation RTCPeerConnection [mode=${policy.toUpperCase()}]`);

        pc = new RTCPeerConnection(rtcConfig);

        if (localStream) {
            localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
        }

        // Si aucune caméra locale n'est branchée, on ouvre quand même les transceivers pour négocier ICE
        if (!localStream || localStream.getTracks().length === 0) {
            pc.addTransceiver('video', { direction: 'recvonly' });
            pc.addTransceiver('audio', { direction: 'recvonly' });
        }

        pc.ontrack = (event) => {
            if (remoteVideo.srcObject !== event.streams[0]) {
                remoteVideo.srcObject = event.streams[0];
                Analytics.logEvent('STREAM', 'Flux média distant reçu et décodé.');
            }
        };

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                Analytics.recordCandidate('LOCAL', event.candidate.candidate);
                sendSignal({ type: 'ice_candidate', candidate: event.candidate });
            } else {
                Analytics.logEvent('ICE', 'Collecte locale des candidats ICE terminée.');
            }
        };

        pc.oniceconnectionstatechange = () => {
            const state = pc.iceConnectionState;
            iceStateEl.textContent = state;
            Analytics.logEvent('ICE-STATE', `Transition d'état ICE -> <strong>${state.toUpperCase()}</strong>`);

            if (state === 'connected' || state === 'completed') {
                iceStateEl.style.color = 'var(--accent-green)';
                Analytics.startPolling(pc);
            } else if (state === 'failed' || state === 'disconnected') {
                iceStateEl.style.color = 'var(--accent-red)';
            }
        };

        return pc;
    }

    async function flushPendingCandidates() {
        while (pendingCandidates.length > 0) {
            const cand = pendingCandidates.shift();
            try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch (e) {
                Analytics.logEvent('ICE-ERR', e.message);
            }
        }
    }

    async function initiateOffer(policy = currentPolicy) {
        currentPolicy = policy;
        createPeerConnection(policy);
        const offer = await pc.createOffer({ iceRestart: true });
        await pc.setLocalDescription(offer);
        Analytics.logEvent('SDP', 'Offre SDP générée et envoyée via WebSocket.');
        sendSignal({ type: 'sdp_offer', sdp: pc.localDescription, policy });
    }

    function sendSignal(payload) {
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(payload));
        }
    }

    // 4. Connexion WebSocket au serveur Python FastAPI
    function connectSignaling() {
        const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${wsProto}//${window.location.host}/ws/${cfg.roomId}?token=${encodeURIComponent(cfg.token)}`;
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
            wsStatusEl.textContent = 'CONNECTÉ';
            wsStatusEl.style.color = 'var(--accent-green)';
            Analytics.logEvent('WS', 'Canal de signalisation WebSocket ouvert.');
        };

        ws.onmessage = async (event) => {
            const msg = JSON.parse(event.data);

            if (msg.type === 'waiting') {
                Analytics.logEvent('SALON', msg.message);
            }
            else if (msg.type === 'peer_ready') {
                remoteLabelEl.textContent = `FLUX DISTANT // ${msg.peer_email}`;
                Analytics.logEvent('PAIR', `Pair connecté (${msg.peer_email}). Négociation WebRTC...`);
                if (msg.should_create_offer) {
                    await initiateOffer(currentPolicy);
                }
            }
            else if (msg.type === 'sdp_offer') {
                if (msg.policy) {
                    currentPolicy = msg.policy;
                    document.getElementById('ice-policy-select').value = msg.policy;
                }
                if (msg.sender) {
                    remoteLabelEl.textContent = `FLUX DISTANT // ${msg.sender}`;
                }
                Analytics.logEvent('SDP', `Offre SDP reçue [mode=${currentPolicy.toUpperCase()}].`);
                createPeerConnection(currentPolicy);
                await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
                await flushPendingCandidates();

                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                sendSignal({ type: 'sdp_answer', sdp: pc.localDescription });
                Analytics.logEvent('SDP', 'Réponse SDP envoyée au pair.');
            }
            else if (msg.type === 'sdp_answer') {
                Analytics.logEvent('SDP', 'Réponse SDP reçue. Vérification de connectivité ICE...');
                await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
                await flushPendingCandidates();
            }
            else if (msg.type === 'ice_candidate' && msg.candidate) {
                Analytics.recordCandidate('DISTANT', msg.candidate.candidate);
                if (pc && pc.remoteDescription && pc.remoteDescription.type) {
                    await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
                } else {
                    pendingCandidates.push(msg.candidate);
                }
            }
            else if (msg.type === 'peer_left') {
                Analytics.logEvent('PAIR', `${msg.peer_email} a quitté le canal.`);
                remoteLabelEl.textContent = 'FLUX DISTANT // PAIR DÉCONNECTÉ';
                remoteVideo.srcObject = null;
                Analytics.stopPolling();
            }
            else if (msg.type === 'room_full') {
                alert(msg.message);
            }
        };

        ws.onclose = () => {
            wsStatusEl.textContent = 'FERMÉ';
            wsStatusEl.style.color = 'var(--accent-red)';
        };
    }

    // Démarrage complet
    await initLocalMedia();
    window.NetLabUI.bindControls({
        getLocalStream: () => localStream,
        onPolicyTest: async (newPolicy) => {
            Analytics.logEvent('TEST-NAT', `Relance forcée avec la politique : <strong>${newPolicy.toUpperCase()}</strong>`);
            await initiateOffer(newPolicy);
        }
    });
    connectSignaling();
})();