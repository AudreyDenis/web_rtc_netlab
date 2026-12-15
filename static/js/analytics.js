window.NetLabAnalytics = (() => {
    let statsInterval = null;
    let lastBytesReceived = 0;
    let lastTimestamp = 0;

    const sessionReport = {
        roomId: window.NETLAB_CONFIG.roomId,
        operator: window.NETLAB_CONFIG.userEmail,
        startedAt: new Date().toISOString(),
        selectedPolicy: 'all',
        discoveredCandidates: { local: [], remote: [] },
        counts: { host: 0, srflx: 0, relay: 0, prflx: 0 },
        activePairHistory: [],
        timelineLogs: []
    };

    function logEvent(tag, message, cssClass = '') {
        const now = new Date().toLocaleTimeString('fr-FR', { hour12: false });
        sessionReport.timelineLogs.push({ time: now, tag, message });

        const terminal = document.getElementById('ice-log-terminal');
        if (!terminal) return;

        const div = document.createElement('div');
        div.className = `log-entry ${cssClass}`;
        div.innerHTML = `<span class="log-time">[${now}]</span><strong>[${tag}]</strong> ${message}`;
        terminal.prepend(div);
    }

    function recordCandidate(origin, candidateStr) {
        if (!candidateStr) return;
        const typeMatch = candidateStr.match(/typ\s+([a-z]+)/i);
        const protoMatch = candidateStr.match(/candidate:\S+\s+\d+\s+(udp|tcp)/i);
        const candType = typeMatch ? typeMatch[1].toLowerCase() : 'unknown';
        const proto = protoMatch ? protoMatch[1].toUpperCase() : 'UDP';

        if (origin === 'LOCAL' && sessionReport.counts[candType] !== undefined) {
            sessionReport.counts[candType]++;
            const el = document.getElementById(`count-${candType}`);
            if (el) el.textContent = sessionReport.counts[candType];
        }

        sessionReport.discoveredCandidates[origin === 'LOCAL' ? 'local' : 'remote'].push({
            type: candType,
            protocol: proto,
            raw: candidateStr
        });

        const css = candType === 'host' ? 'ice-host' : (candType === 'srflx' ? 'ice-srflx' : (candType === 'relay' ? 'ice-relay' : ''));
        logEvent(`ICE-${origin}`, `Candidat <strong>${candType.toUpperCase()}</strong> (${proto}) découvert`, css);
    }

    function resetCounters(policy) {
        sessionReport.selectedPolicy = policy;
        sessionReport.counts = { host: 0, srflx: 0, relay: 0, prflx: 0 };
        ['host', 'srflx', 'relay'].forEach(t => {
            const el = document.getElementById(`count-${t}`);
            if (el) el.textContent = '0';
        });
    }

    function updateRouteBadge(localType, remoteType) {
        const badge = document.getElementById('active-route-badge');
        if (!badge) return;
        badge.className = 'badge-route';

        if (localType === 'relay' || remoteType === 'relay') {
            badge.textContent = 'RELAIS TURN (TRAVERSÉE PARE-FEU STRICT)';
            badge.classList.add('route-relay');
        } else if (localType === 'srflx' || remoteType === 'srflx' || localType === 'prflx') {
            badge.textContent = 'P2P DIRECT VIA STUN (NAT TRAVERSÉ)';
            badge.classList.add('route-srflx');
        } else if (localType === 'host' && remoteType === 'host') {
            badge.textContent = 'P2P LOCAL DIRECT (LAN / HOST)';
            badge.classList.add('route-host');
        } else {
            badge.textContent = `${localType} <-> ${remoteType}`;
        }
    }

    function startPolling(pc) {
        stopPolling();
        lastBytesReceived = 0;
        lastTimestamp = 0;

        statsInterval = setInterval(async () => {
            if (!pc) return;
            const stats = await pc.getStats();
            let selectedPair = null;
            const candidatesMap = {};

            stats.forEach(report => {
                if (report.type === 'local-candidate' || report.type === 'remote-candidate') {
                    candidatesMap[report.id] = report;
                }
                if (report.type === 'transport' && report.selectedCandidatePairId) {
                    selectedPair = stats.get(report.selectedCandidatePairId);
                }
                if (report.type === 'candidate-pair' && report.state === 'succeeded' && report.nominated && !selectedPair) {
                    selectedPair = report;
                }
                if (report.type === 'inbound-rtp' && report.kind === 'video') {
                    if (lastTimestamp > 0 && report.timestamp > lastTimestamp) {
                        const bytesDiff = report.bytesReceived - lastBytesReceived;
                        const timeDiffSec = (report.timestamp - lastTimestamp) / 1000;
                        const kbps = Math.round((bytesDiff * 8) / 1000 / timeDiffSec);
                        document.getElementById('stat-bitrate').textContent = `${Math.max(0, kbps)} kbps`;
                    }
                    lastBytesReceived = report.bytesReceived;
                    lastTimestamp = report.timestamp;
                }
            });

            if (selectedPair) {
                const localCand = candidatesMap[selectedPair.localCandidateId];
                const remoteCand = candidatesMap[selectedPair.remoteCandidateId];
                const rttMs = selectedPair.currentRoundTripTime !== undefined
                    ? Math.round(selectedPair.currentRoundTripTime * 1000)
                    : '--';

                document.getElementById('stat-rtt').textContent = `${rttMs} ms`;

                if (localCand && remoteCand) {
                    const lType = localCand.candidateType;
                    const rType = remoteCand.candidateType;
                    const proto = (localCand.protocol || 'udp').toUpperCase();

                    document.getElementById('stat-local-type').textContent = `${lType.toUpperCase()} (${proto})`;
                    document.getElementById('stat-remote-type').textContent = `${rType.toUpperCase()}`;
                    document.getElementById('stat-protocol').textContent = localCand.relayProtocol
                        ? `TURN/${localCand.relayProtocol.toUpperCase()}`
                        : proto;

                    updateRouteBadge(lType, rType);

                    sessionReport.lastSucceededRoute = {
                        policy: sessionReport.selectedPolicy,
                        localCandidateType: lType,
                        remoteCandidateType: rType,
                        protocol: proto,
                        rttMs: rttMs,
                        timestamp: new Date().toISOString()
                    };
                }
            }
        }, 1000);
    }

    function stopPolling() {
        if (statsInterval) clearInterval(statsInterval);
        statsInterval = null;
    }

    function exportJsonReport() {
        const blob = new Blob([JSON.stringify(sessionReport, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `netlab-report-${sessionReport.roomId}-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    return { logEvent, recordCandidate, resetCounters, startPolling, stopPolling, exportJsonReport };
})();