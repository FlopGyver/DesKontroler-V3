# DesKontroler — Guide de déploiement

Dashboard home-automation Vue 3 + Express déployé sur Raspberry Pi / serveur Linux via Docker.

---

## Architecture de déploiement

```
[PC Windows]                     [Serveur Linux / RPi]
 Python bridge ──MQTT──►  Broker MQTT  ◄──── IoT devices
      │                            │
      └──HTTP POST /api/system/push─┤
                                   │
 Chrome extension ──HTTP──►   Express :8080 (Docker)
                                   │
 Navigateur (LAN) ──HTTP──►   Vue SPA + API
                                   │
                             HA WebSocket / Moonraker / Proxmox
```

**Ports réseau :**
| Service         | Port | Notes |
|----------------|------|-------|
| App (Docker)   | 8080 | Mappé depuis :3001 interne |
| MQTT broker    | 1883 | TCP direct (bridge Python) |
| MQTT WebSocket | 9001 | Pour le frontend Vue |

---

## Prérequis

- Docker + Docker Compose sur le serveur
- Python 3.10+ sur le PC Windows (pour le bridge)
- Node.js 22+ si dev local
- Broker MQTT (Mosquitto, EMQX…) sur le réseau LAN
- Home Assistant (optionnel) accessible sur le LAN

---

## 1. Configuration initiale

### 1.1 Fichier de configuration serveur

```bash
cd /opt/deskontroler/deskontroler_app
cp config/config.example.json config/config.json
nano config/config.json   # ou vim, etc.
```

Renseigner au minimum :
- `mqtt_host` / `mqtt_port` / `mqtt_username` / `mqtt_password`
- `ha_url` / `ha_token` (token longue durée HA → Profil → Sécurité)
- `weather_api_key` (openweathermap.org — gratuit)

Tous les autres champs peuvent être configurés depuis l'UI `/settings` après le premier démarrage.

### 1.2 Bridge Python (PC Windows)

```bash
cd deskontroler_app/Python
copy config.example.ini config.ini
notepad config.ini
```

Renseigner :
- `[mqtt] host` / `user` / `password`
- `[backend] url` = `http://192.168.x.x:8080`

---

## 2. Déploiement Docker

### 2.1 Premier déploiement

```bash
# Sur le serveur
cd /opt/deskontroler/deskontroler_app/docker
docker compose up --build -d
docker logs -f deskontroler   # Vérifier le démarrage
```

L'app est accessible sur `http://<IP_SERVEUR>:8080`.

### 2.2 Mise à jour (SCP + rebuild)

Copier les fichiers modifiés depuis le PC de dev :

```powershell
# PowerShell — adapter l'IP et les chemins
$SERVER = "flop@192.168.1.44"
$REMOTE = "/opt/deskontroler/deskontroler_app"
$LOCAL  = "E:\Personnal PROJECTS\DesKontroler V3\Code\deskontroler_app"

# Fichiers frontend
scp "$LOCAL\src\components\widgets\*.vue" "${SERVER}:${REMOTE}/src/components/widgets/"
scp "$LOCAL\src\views\*.vue"              "${SERVER}:${REMOTE}/src/views/"
scp "$LOCAL\src\stores\*.ts"              "${SERVER}:${REMOTE}/src/stores/"
scp "$LOCAL\src\assets\main.css"          "${SERVER}:${REMOTE}/src/assets/"
scp "$LOCAL\src\types\index.ts"           "${SERVER}:${REMOTE}/src/types/"

# Backend
scp "$LOCAL\server\index.ts"                "${SERVER}:${REMOTE}/server/"
scp "$LOCAL\server\routes\*.ts"             "${SERVER}:${REMOTE}/server/routes/"

# Rebuild Docker
ssh $SERVER "cd /opt/deskontroler/deskontroler_app/docker && docker compose up --build -d"
```

### 2.3 Rebuild seul (sans copie)

```bash
cd /opt/deskontroler/deskontroler_app/docker
docker compose up --build -d
```

### 2.4 Arrêt / redémarrage

```bash
docker compose stop
docker compose start
docker compose restart deskontroler
```

---

## 3. Bridge Windows (PC)

Le bridge est un exécutable Python compilé qui :
- Lit les stats système (CPU, RAM, GPU, disques, réseau) et les pousse au backend
- Relaie les données de batterie Bluetooth (casque, souris) via MQTT
- Interagit avec les applications média locales (YTM) via MQTT

### 3.1 Compilation

```batch
cd deskontroler_app\Python
build.bat
```

Produit `dist\deskontroler_bridge.exe`.

### 3.2 Installation au démarrage Windows

```powershell
# En tant qu'administrateur
.\install_startup.ps1
```

Ou manuellement : créer un raccourci de `deskontroler_bridge.exe` dans `shell:startup`.

### 3.3 Configuration

Copier et éditer `config.ini` à côté de l'exe :

```ini
[mqtt]
host = 192.168.x.x
port = 1883
user = username
password = motdepasse

[backend]
url = http://192.168.x.x:8080
stats_interval = 1.5
```

---

## 4. Chrome Extension

L'extension relaie l'état des onglets YouTube Music, YouTube et Twitch vers le dashboard.

### 4.1 Installation

1. Ouvrir `chrome://extensions/`
2. Activer "Mode développeur"
3. "Charger l'extension non empaquetée" → sélectionner `deskontroler_app/chrome-extension/`

### 4.2 Configuration

L'URL du backend est configurée dans `chrome-extension/content-dashboard.js` :

```js
const SERVER = 'http://192.168.x.x:8080'
```

Modifier cette ligne avec l'IP réelle du serveur, puis recharger l'extension.

---

## 5. Home Assistant — Configuration MQTT

Ajouter dans `configuration.yaml` HA pour que les boutons du dashboard puissent contrôler des entités via MQTT :

```yaml
mqtt:
  switch:
    - name: "Workshop"
      command_topic: "homeassistant/deskontroler/control/workshop"
      state_topic:   "homeassistant/deskontroler/state/workshop"
      payload_on:  "on"
      payload_off: "off"
```

---

## 6. Développement local

### 6.1 Démarrer les deux processus

```bash
# Terminal 1 — Backend Express
cd deskontroler_app
npm run dev:server

# Terminal 2 — Frontend Vite
npm run dev
```

Frontend : `http://localhost:5173` (proxie `/api` → `:3001`)
Backend : `http://localhost:3001`

### 6.2 Build de vérification

```bash
npm run build   # Type-check + build → dist/
```

---

## 7. Structure des fichiers de config

```
deskontroler_app/
├── config/
│   ├── config.json         ← IGNORÉ PAR GIT (credentials réels)
│   ├── config.example.json ← Template à copier
│   └── spools.json         ← IGNORÉ PAR GIT (données filaments)
└── Python/
    ├── config.ini          ← IGNORÉ PAR GIT (credentials MQTT)
    └── config.example.ini  ← Template à copier
```

**Règle absolue** : ne jamais commiter `config.json`, `config.ini` ou `spools.json`.

---

## 8. Intégrations configurables

| Intégration      | Configuration                | Optionnel |
|-----------------|------------------------------|-----------|
| MQTT            | host, port, user, password   | Non       |
| Home Assistant  | URL, token longue durée      | Oui       |
| OpenWeatherMap  | Clé API (gratuit)            | Oui       |
| Moonraker (3D)  | URL Moonraker                | Oui       |
| Proxmox         | URL, token API, WoL MAC      | Oui       |
| Docker Remote   | URL API (port 2375)          | Oui       |
| OneProvider     | API key + client key         | Oui       |
| Trakt.tv        | Client ID + secret (OAuth)   | Oui       |
| TMDB            | Clé API (posters Trakt)      | Oui       |

---

## 9. Sécurité

- **CORS** : restreint aux adresses RFC-1918 (192.168.x.x, 10.x.x.x, 172.16-31.x.x) et localhost
- **Credentials** : stockés uniquement dans `config.json` (monté en volume Docker, hors image)
- **Réseau** : l'app est conçue pour un réseau local privé, ne pas exposer sur internet sans reverse-proxy + auth
- **Proxmox HTTPS** : utilise `rejectUnauthorized: false` car certificat auto-signé — acceptable sur LAN privé

---

## 10. Logs et debug

```bash
# Logs Docker temps réel
docker logs -f deskontroler

# Stats system push (depuis le bridge Windows)
curl http://192.168.x.x:8080/api/system/stats

# État MQTT (via mosquitto_sub si installé)
mosquitto_sub -h 192.168.x.x -u user -P pass -t '#' -v
```
