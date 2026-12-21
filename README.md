EXAMEN de WEBRTC 
Master CFI-CIRAS 


Ce projet a pour but d'étudier les mode de communication LOCAL, STUn, TURN avec la technologie WebRTC

L'idée générale du projet

Dans le web classique, tout passe par un serveur central en TCP : fiable, mais pas ouf pour du temps réel. Ici, on fait au plus malin :
Dans le web classique, on utilise l'architecture client-server avec TCP, au niveau architectural on centralise les traitements lourds et on accentue le controle sur certaines ressources critiques, avec TCP pour le transport on a l'avantage de la fiabilité(Accusé de reception) et de la retransmission pour les paquets perdus ou abimés. Mais ces avantages ont un coût, le temps... La latence plus precisement, faire le transite via un serveur rajoute du temps dans le trajet, et les traitements réalisés par le serveur rajoute du temps de latence. 

Or pour de la communication en temps réel, la latence doit etre quasi inexistante donc pour gagner du temps, plus de transite de données via le serveur, les clients vont se parler directement(P2P), et on remplace TCP par UDP, plus rapide parceque dépouillés de tous les fonctionnalités de controle et gestion de flux, les données vont directement d'un pair a un autre pair. Mais on a tout de même toujours besoin d'un serveur, il faut un entremetteur, c-a-d quelqu'un qui pourra présenter les deux l'un a l'autre pendant le debut de la communication, c'est la phase de signalisation, et c'est la qu'intervient : 

- Python / FastAPI + WebSockets qui fait uniquement office d'entremetteur au démarrage (création du salon, jetons JWT valables 30 min, envoi du lien par mail via l'API Brevo, échange SDP/ICE). Il ne touche jamais à la vidéo.

- Le navigateur (JS) gère la vraie connexion en UDP / P2P avec RTCPeerConnection.

- Le panneau de télémétrie pioche dans getStats() toutes les secondes pour afficher la route gagnante (HOST, SRFLX, RELAY), la latence (RTT), le débit et exporter un .json pour nos tableaux de rapport.

Le projet est découpé de cette façon : 

webrtc-netlab/
    - app/                  # Backend FastAPI (config, JWT, Brevo, WebSockets)
    - static/               # CSS dash anguleux + JS (webrtc, analytics, ui)
    - templates/            # Pages home, invite et room
    - Dockerfile            # Pour balancer ça en ligne sur Render
    - requirements.txt      # Les dépendances Python


Pour utiliser le lab en local 

Cloner et activer un venv :

git clone https://github.com/AudreyDenis/web_rtc_netlab.git
cd web_rtc_netlab
python -m venv .venv
# Windows : .venv\Scripts\Activate.ps1
# Mac/Linux : source .venv/bin/activate
pip install -r requirements.txt

Créer un fichier .env à partir de .env.example (au minimum JWT_SECRET_KEY ; optionnellement BREVO_API_KEY, MAIL_FROM et les infos TURN_* de Metered, vous pouvez adapter en focntoon des parametres de votre serveur de messagerie).

Démarrer le serveur :

uvicorn app.main:app --reload

Ouvrir http://localhost:8000.

Comment s'en servir (et tester)

Sur l'accueil, tu mets ton mail d'hôte et tu crées un canal.

Tu balances le lien d'invitation à ton pote (ou tu ouvres une fenêtre privée pour simuler).

L'invité rentre son mail : si Brevo est bien branché, il reçoit le lien ; sinon le mode secours s'active pour un acces direct.

Une fois dans la salle, vous pouvez :

- tester AUTO, STUN seul ou TURN forcé avec le sélecteur ;
- comparer un même Wi-Fi (host), un passage box -> 4G (srflx ou relay) et un réseau bridé ;
- cliquer sur Exporter rapport expérimental (.JSON) pour récupérer vos chiffres et faire des comparaison ou des traitements. 

Aide et apporte souhaiter : 
Integrer un module qui peut automatiser le reporting et la comparaison des rapports entre Local, TURN et STUN. 

