window.NetLabUI = (() => {
    function bindControls({ getLocalStream, onPolicyTest }) {
        const micBtn = document.getElementById('btn-toggle-mic');
        const camBtn = document.getElementById('btn-toggle-cam');
        const copyBtn = document.getElementById('btn-copy-invite');
        const exportBtn = document.getElementById('btn-export-json');
        const renegBtn = document.getElementById('btn-renegotiate');

        micBtn.addEventListener('click', () => {
            const stream = getLocalStream();
            if (!stream) return;
            const track = stream.getAudioTracks()[0];
            if (!track) return;
            track.enabled = !track.enabled;
            micBtn.textContent = track.enabled ? 'MICRO : ON' : 'MICRO : COUPÉ';
            micBtn.classList.toggle('btn-muted-active', !track.enabled);
        });

        camBtn.addEventListener('click', () => {
            const stream = getLocalStream();
            if (!stream) return;
            const track = stream.getVideoTracks()[0];
            if (!track) return;
            track.enabled = !track.enabled;
            camBtn.textContent = track.enabled ? 'CAMÉRA : ON' : 'CAMÉRA : COUPÉE';
            camBtn.classList.toggle('btn-muted-active', !track.enabled);
        });

        copyBtn.addEventListener('click', () => {
            navigator.clipboard.writeText(copyBtn.dataset.url);
            const prev = copyBtn.textContent;
            copyBtn.textContent = 'LIEN COPIÉ !';
            setTimeout(() => { copyBtn.textContent = prev; }, 2000);
        });

        exportBtn.addEventListener('click', () => {
            window.NetLabAnalytics.exportJsonReport();
        });

        renegBtn.addEventListener('click', () => {
            const policy = document.getElementById('ice-policy-select').value;
            onPolicyTest(policy);
        });
    }

    return { bindControls };
})();