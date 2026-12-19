# WebRTC NetLab

WebRTC NetLab est une application web conçue pour expérimenter et analyser les communications pair-à-pair (P2P) avec WebRTC.

Elle permet de créer des salles de communication, d'inviter un participant et d'observer les mécanismes de connexion réseau utilisés par WebRTC, notamment STUN, TURN et ICE.

## Fonctionnalités

- Création de salles de communication.
- Invitation des participants par lien magique envoyé par e-mail.
- Authentification des accès avec des jetons JWT.
- Signalisation en temps réel avec WebSocket.
- Établissement de connexions audio et vidéo avec WebRTC.
- Analyse des candidats ICE et des connexions réseau.
- Comparaison de différentes politiques ICE :
  - `all` : utilisation des serveurs ICE configurés ;
  - `stun_only` : utilisation des serveurs STUN uniquement ;
  - `relay` : utilisation obligatoire d'un relais TURN.
- Suivi de métriques réseau : RTT, débit vidéo et état de connexion.
- Export des rapports d'analyse au format JSON.
- Déploiement avec Docker.

## Technologies utilisées

| Technologie | Utilisation |
|---|---|
| Python 3.11 | Langage du backend |
| FastAPI | Framework API |
| Uvicorn | Serveur ASGI |
| WebRTC | Communication audio et vidéo P2P |
| WebSocket | Signalisation entre participants |
| JavaScript | Logique côté navigateur |
| HTML / CSS | Interface utilisateur |
| Jinja2 | Rendu des pages HTML |
| JWT | Authentification |
| STUN / TURN | Traversée des réseaux et relais média |
| Docker | Conteneurisation |

## Architecture du projet

```text
web_rtc_netlab/
│
├── app/
│   ├── main.py
│   ├── auth_service.py
│   ├── config.py
│   ├── mail_service.py
│   ├── signaling_manager.py
│   └── __init__.py
│
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       ├── analytics.js
│       ├── ui.js
│       └── webrtc.js
│
├── templates/
│   ├── home.html
│   ├── invite.html
│   └── room.html
│
├── .env.example
├── .gitignore
├── Dockerfile
├── requirements.txt
└── README.md
```

### Rôle des principaux fichiers

**Backend (`app/`)**
- `main.py` : définit les routes HTTP et WebSocket.
- `auth_service.py` : crée et vérifie les jetons JWT.
- `config.py` : centralise les paramètres de configuration.
- `mail_service.py` : gère l'envoi des liens d'invitation.
- `signaling_manager.py` : gère les participants et les échanges de signalisation.

**Frontend (`static/` et `templates/`)**
- `webrtc.js` : gère les connexions WebRTC et les échanges SDP/ICE.
- `analytics.js` : collecte les informations et métriques réseau.
- `ui.js` : gère les interactions de l'interface.
- `style.css` : définit les styles de l'application.
- Les fichiers HTML définissent les différentes pages de l'application.

## Prérequis

Pour exécuter le projet localement, il faut disposer de :

- Python 3.11 ou supérieur compatible.
- pip.
- Git.
- Un navigateur compatible avec WebRTC.

Docker est nécessaire pour utiliser le déploiement conteneurisé.

## Installation locale

### 1. Cloner le dépôt

```bash
git clone https://github.com/AudreyDenis/web_rtc_netlab.git
cd web_rtc_netlab
```

### 2. Créer un environnement virtuel

Sous Windows :

```powershell
python -m venv venv
venv\Scripts\activate
```

Sous Linux :

```bash
python3 -m venv venv
source venv/bin/activate
```

### 3. Installer les dépendances

```bash
pip install -r requirements.txt
```

### 4. Configurer les variables d'environnement

Créer un fichier `.env` à partir de `.env.example`, puis renseigner les paramètres nécessaires.

Les paramètres lus par la configuration actuelle comprennent :

```env
APP_BASE_URL=http://localhost:8000
JWT_SECRET_KEY=remplacer_par_une_cle_secrete_forte
TURN_URL=
TURN_USERNAME=
TURN_CREDENTIAL=
BREVO_API_KEY=
MAIL_FROM=
```

Les identifiants et clés réels ne doivent jamais être publiés sur GitHub.

**Remarque :** le fichier `.env.example` fourni dans le dépôt mentionne `RESEND_API_KEY`, alors que le code actuel de `config.py` utilise `BREVO_API_KEY` et `MAIL_FROM`. Cette configuration doit être harmonisée avec le service de messagerie effectivement retenu.

### 5. Démarrer l'application

```bash
uvicorn app.main:app --reload
```

L'application sera accessible à l'adresse :

http://localhost:8000

Le point de contrôle de santé est accessible à :

http://localhost:8000/health

## Exécution avec Docker

### 1. Construire l'image

```bash
docker build -t web-rtc-netlab .
```

### 2. Lancer le conteneur

```bash
docker run --env-file .env -p 8000:8000 web-rtc-netlab
```

L'application sera accessible à l'adresse :

http://localhost:8000

## Fonctionnement général

1. L'utilisateur crée une salle de communication.
2. Un lien d'invitation est généré pour le second participant.
3. Le participant accède à la salle avec son lien sécurisé.
4. Le serveur FastAPI utilise WebSocket pour assurer la signalisation.
5. Les navigateurs échangent les informations SDP et les candidats ICE.
6. WebRTC établit la connexion audio/vidéo entre les participants.
7. Les métriques réseau peuvent être consultées et exportées au format JSON.

**Important :** WebSocket assure la signalisation, tandis que WebRTC prend en charge le transport des flux audio et vidéo.

## Sécurité

- Utiliser une clé JWT forte et privée.
- Ne pas exposer les secrets dans le dépôt Git.
- Utiliser HTTPS en environnement de production.
- Configurer correctement les serveurs STUN et TURN.
- Protéger les données sensibles contenues dans les rapports d'analyse.

## Licence

La licence du projet reste à préciser par le propriétaire du dépôt.