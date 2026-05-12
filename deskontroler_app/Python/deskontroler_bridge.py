"""
DesKontroler Bridge v4
Service PC — contrôle volume Windows + publication batteries via MQTT.

Responsabilités :
  • Recevoir les commandes volume du dashboard (MQTT) → appliquer via pycaw
  • Publier l'état courant des volumes sur /state (sync du mixer)
  • Publier périodiquement les niveaux de batterie (casque + souris Corsair)

Ce script NE gère PAS :
  • La connexion Moonraker/Klipper (gérée par le proxy Node.js)
  • Le bridge YouTube Music (géré par l'extension Chrome + Node.js)
"""

import os, threading, subprocess, re, sys, time, configparser, json, urllib.request
from pathlib import Path
from ctypes import cast, POINTER

# ── PyInstaller frozen environment ─────────────────────────────────────────
if getattr(sys, 'frozen', False):
    # Running as compiled .exe — exe sits next to config.ini and bridge.log
    SCRIPT_DIR = Path(sys.executable).parent
    # Bundled data (get_bt_battery.ps1) is unpacked to _MEIPASS at runtime
    _DATA_DIR  = Path(sys._MEIPASS)          # type: ignore[attr-defined]
    # Redirect stdout/stderr to a log file (no console window with --noconsole)
    _log = open(SCRIPT_DIR / 'bridge.log', 'a', encoding='utf-8', buffering=1)
    sys.stdout = sys.stderr = _log
else:
    SCRIPT_DIR = Path(__file__).parent
    _DATA_DIR  = SCRIPT_DIR

from paho.mqtt.client import Client, CallbackAPIVersion  # type: ignore
from pycaw.pycaw import AudioUtilities, ISimpleAudioVolume, IAudioEndpointVolume  # type: ignore
from comtypes import CLSCTX_ALL  # type: ignore

# ── psutil (optionnel — monitoring PC) ────────────────────────────────────
try:
    import psutil
    _PSUTIL_AVAILABLE = True
except ImportError:
    psutil = None  # type: ignore
    _PSUTIL_AVAILABLE = False
    print('[STATS] psutil non trouvé — monitoring PC désactivé')

# ── Corsair SDK (optionnel — nécessite iCUE installé et en cours) ──────────
try:
    from cuesdk import (  # type: ignore
        CueSdk, CorsairDeviceFilter, CorsairDeviceType,
        CorsairError, CorsairSessionState,
        CorsairDevicePropertyId, CorsairDataType,
    )
    _CORSAIR_AVAILABLE = True
except ImportError:
    _CORSAIR_AVAILABLE = False
    print('[CORSAIR] SDK non trouvé — batterie souris désactivée')


# ═══════════════════════════════════════════════════════════════════════════
#  CONFIG  (config.ini à côté du .exe / du script)
# ═══════════════════════════════════════════════════════════════════════════

CONFIG_FILE = SCRIPT_DIR / 'config.ini'

_cfg = configparser.ConfigParser()
_cfg.read(CONFIG_FILE, encoding='utf-8')

def _g(section: str, key: str, fallback: str = '') -> str:
    return _cfg.get(section, key, fallback=fallback)

MQTT_BROKER     = _g('mqtt', 'host',             '192.168.1.44')
MQTT_PORT       = int(_g('mqtt', 'port',         '1883'))
MQTT_USER       = _g('mqtt', 'user',             '')
MQTT_PASS       = _g('mqtt', 'password',         '')
BATT_INTERVAL   = int(_g('battery', 'interval',  '60'))   # secondes
DK_BACKEND      = _g('backend',  'url',          'http://192.168.1.44:8080').rstrip('/')
STATS_INTERVAL  = float(_g('backend', 'stats_interval', '1.5'))

# PowerShell script is bundled data → lives in _DATA_DIR when frozen
PS_SCRIPT = _DATA_DIR / 'get_bt_battery.ps1'


# ═══════════════════════════════════════════════════════════════════════════
#  MAPPING TOPICS → ACTIONS VOLUME
# ═══════════════════════════════════════════════════════════════════════════
#
#  Format : topic → (type, [noms_de_processus])
#    'master'  → volume principal Windows
#    'app'     → volume des processus listés (pycaw par session)
#    'others'  → tout sauf les processus listés
#
#  Personnaliser les noms de processus selon vos applications installées.

VOLUME_MAP: dict[str, tuple[str, list[str]]] = {
    'homeassistant/deskontroler/volume/master':  ('master',  []),
    'homeassistant/deskontroler/volume/discord': ('app',     ['discord']),
    'homeassistant/deskontroler/volume/browser': ('app',     ['chrome', 'msedge', 'firefox']),
    'homeassistant/deskontroler/volume/music':   ('app',     ['spotify', 'chrome', 'msedge']),
    'homeassistant/deskontroler/volume/system':  ('others',  ['discord', 'chrome', 'msedge', 'firefox', 'spotify']),
}

TOPIC_BATT_HEADSET = 'homeassistant/deskontroler/pc/battery/headset'
TOPIC_BATT_MOUSE   = 'homeassistant/deskontroler/pc/battery/corsair_mouse'
TOPIC_SYNC_REQUEST = 'homeassistant/deskontroler/volume/sync_request'


# ═══════════════════════════════════════════════════════════════════════════
#  VOLUME — helpers pycaw
# ═══════════════════════════════════════════════════════════════════════════

def _master_iface() -> 'POINTER[IAudioEndpointVolume]':
    dev   = AudioUtilities.GetSpeakers()
    iface = dev.Activate(IAudioEndpointVolume._iid_, CLSCTX_ALL, None)
    return cast(iface, POINTER(IAudioEndpointVolume))


def get_master_volume() -> int:
    try:
        return round(_master_iface().GetMasterVolumeLevelScalar() * 100)
    except Exception as e:
        print(f'[VOL] lecture master: {e}')
        return -1


def set_master_volume(pct: int) -> None:
    try:
        _master_iface().SetMasterVolumeLevelScalar(pct / 100.0, None)
        print(f'[VOL] master → {pct}%')
    except Exception as e:
        print(f'[VOL] set master: {e}')


def get_app_volume(names: list[str]) -> int:
    """Retourne le volume de la première session trouvée parmi les apps."""
    try:
        for s in AudioUtilities.GetAllSessions():
            if s.Process:
                pname = s.Process.name().lower()
                if any(n in pname for n in names):
                    v = s._ctl.QueryInterface(ISimpleAudioVolume)
                    return round(v.GetMasterVolume() * 100)
    except Exception as e:
        print(f'[VOL] lecture app {names}: {e}')
    return -1


def set_app_volume(names: list[str], pct: int) -> None:
    """Applique le volume à toutes les sessions des processus listés."""
    count = 0
    try:
        for s in AudioUtilities.GetAllSessions():
            if s.Process:
                pname = s.Process.name().lower()
                if any(n in pname for n in names):
                    try:
                        v = s._ctl.QueryInterface(ISimpleAudioVolume)
                        v.SetMasterVolume(pct / 100.0, None)
                        count += 1
                    except Exception:
                        pass
    except Exception as e:
        print(f'[VOL] set app {names}: {e}')
    print(f'[VOL] {names} → {pct}%  ({count} session{"s" if count != 1 else ""})')


def set_others_volume(excluded: list[str], pct: int) -> None:
    """Applique le volume à toutes les sessions SAUF les processus exclus."""
    count = 0
    try:
        for s in AudioUtilities.GetAllSessions():
            if s.Process:
                pname = s.Process.name().lower()
                if not any(ex in pname for ex in excluded):
                    try:
                        v = s._ctl.QueryInterface(ISimpleAudioVolume)
                        v.SetMasterVolume(pct / 100.0, None)
                        count += 1
                    except Exception:
                        pass
    except Exception as e:
        print(f'[VOL] set others: {e}')
    print(f'[VOL] autres → {pct}%  ({count} session{"s" if count != 1 else ""})')


def apply_volume(topic: str, pct: int) -> None:
    kind, names = VOLUME_MAP.get(topic, (None, []))
    if kind == 'master':
        set_master_volume(pct)
    elif kind == 'app':
        set_app_volume(names, pct)
    elif kind == 'others':
        set_others_volume(names, pct)


def read_volume(topic: str) -> int:
    """Lit le volume courant pour un topic (master et app seulement)."""
    kind, names = VOLUME_MAP.get(topic, (None, []))
    if kind == 'master':
        return get_master_volume()
    if kind == 'app':
        return get_app_volume(names)
    return -1


# ═══════════════════════════════════════════════════════════════════════════
#  BATTERIES — casque
# ═══════════════════════════════════════════════════════════════════════════

def read_headset_battery() -> int:
    """Lit la batterie du casque via le script PowerShell local."""
    if not PS_SCRIPT.exists():
        print(f'[BATT] Script PowerShell introuvable: {PS_SCRIPT}')
        return -1
    try:
        kw: dict = dict(capture_output=True, text=True, timeout=8)
        if sys.platform == 'win32':
            si = subprocess.STARTUPINFO()
            si.dwFlags  |= subprocess.STARTF_USESHOWWINDOW
            si.wShowWindow = 0
            kw['startupinfo']  = si
            kw['creationflags'] = getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000)

        r = subprocess.run(
            ['powershell.exe', '-NoProfile', '-NonInteractive',
             '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden',
             '-File', str(PS_SCRIPT)],
            **kw,
        )
        out = (r.stdout or '').strip()
        m = re.search(r'(\d+)\s*$', out)
        if not m:
            print(f'[BATT] sortie inattendue: {out!r}')
            return -1
        val = int(m.group(1))
        return -1 if val < 0 else max(0, min(val, 100))
    except Exception as e:
        print(f'[BATT] casque: {e}')
        return -1


# ═══════════════════════════════════════════════════════════════════════════
#  BATTERIES — souris Corsair
# ═══════════════════════════════════════════════════════════════════════════

_corsair_sdk:   'CueSdk | None'  = None
_corsair_ready: bool             = False
_corsair_mouse: 'str | None'     = None


def _init_corsair() -> None:
    global _corsair_sdk, _corsair_ready, _corsair_mouse
    if not _CORSAIR_AVAILABLE:
        return

    try:
        sdk = CueSdk()
    except SystemExit:
        # load_library() appelle sys.exit() si le DLL est introuvable
        print('[CORSAIR] DLL iCUESDK introuvable — rebuild l\'EXE avec --collect-all cuesdk')
        return

    def _on_state(evt) -> None:
        global _corsair_ready, _corsair_mouse
        if evt.state == CorsairSessionState.CSS_Connected:
            _corsair_ready = True
            devs, err = sdk.get_devices(
                CorsairDeviceFilter(device_type_mask=CorsairDeviceType.CDT_Mouse))
            if err == CorsairError.CE_Success and devs:
                _corsair_mouse = devs[0].device_id
                info, _ = sdk.get_device_info(_corsair_mouse)
                print(f'[CORSAIR] Souris détectée: {info.model if info else _corsair_mouse}')
            else:
                print('[CORSAIR] Aucune souris Corsair trouvée')
        else:
            _corsair_ready = False
            _corsair_mouse = None
            print(f'[CORSAIR] État: {evt.state}')

    err = sdk.connect(_on_state)
    if err == CorsairError.CE_Success:
        _corsair_sdk = sdk
        print('[CORSAIR] Connexion à iCUE en cours…')
    else:
        print(f'[CORSAIR] Impossible de se connecter à iCUE: {err}')


def read_corsair_battery() -> int:
    if not (_corsair_sdk and _corsair_ready and _corsair_mouse):
        return -1
    try:
        prop, err = _corsair_sdk.read_device_property(
            _corsair_mouse, CorsairDevicePropertyId.CDPI_BatteryLevel)
        if err == CorsairError.CE_Success and prop is not None:
            # Use int() comparison to avoid enum identity issues in frozen env
            # CT_Int32=1, CT_Float64=2 — both are valid numeric battery types
            dt = int(prop.type)
            if dt in (1, 2):  # CT_Int32 or CT_Float64
                return max(0, min(int(prop.value), 100))
            print(f'[CORSAIR] type de propriété inattendu: {prop.type} (int={dt}), valeur: {prop.value}')
    except Exception as e:
        print(f'[CORSAIR] lecture batterie: {e}')
    return -1


# ═══════════════════════════════════════════════════════════════════════════
#  MONITORING PC — stats système (format identique au serveur Node.js)
# ═══════════════════════════════════════════════════════════════════════════

_net_prev: dict  = {}   # name → (bytes_recv, bytes_sent)
_net_prev_ts: float = 0.0

def _collect_pc_stats() -> dict:
    """Collecte les stats dans le format attendu par MonitoringView."""
    global _net_prev, _net_prev_ts
    import platform as _pl, socket as _sk

    stats: dict = {'source': 'windows-agent'}
    if not _PSUTIL_AVAILABLE:
        return stats

    # CPU — fraction 0-1 comme cpuPercent() Node
    try:
        stats['cpu']      = psutil.cpu_percent(interval=None) / 100.0
        stats['cpuCount'] = psutil.cpu_count(logical=True) or 0
        freq = psutil.cpu_freq()
        stats['cpuFreq']  = int(freq.current) if freq else 0
        stats['cpuTemp']  = None
        stats['cpuModel'] = _pl.processor()
    except Exception:
        pass

    # Système
    try:
        stats['hostname'] = _sk.gethostname()
        stats['platform'] = _pl.system().lower()
        stats['uptime']   = int(time.time() - psutil.boot_time())
    except Exception:
        pass

    # RAM → mem : { used, total }
    try:
        m = psutil.virtual_memory()
        stats['mem'] = {'used': m.used, 'total': m.total}
    except Exception:
        pass

    # Disques → { drive, name, total, used, free }
    try:
        disks = []
        for p in psutil.disk_partitions(all=False):
            try:
                u = psutil.disk_usage(p.mountpoint)
                disks.append({
                    'drive': p.mountpoint.rstrip('/\\'),
                    'name':  p.device,
                    'total': u.total,
                    'used':  u.used,
                    'free':  u.free,
                })
            except Exception:
                pass
        stats['disks'] = disks
    except Exception:
        pass

    # Réseau → nets : [{ name, receivedBps, sentBps }]  (débits en octets/s)
    try:
        now  = time.time()
        snap = psutil.net_io_counters(pernic=True)
        dt   = now - _net_prev_ts if _net_prev_ts else 0
        nets = []
        for name, c in snap.items():
            prev = _net_prev.get(name)
            if prev and dt > 0:
                nets.append({
                    'name':        name,
                    'receivedBps': max(0.0, (c.bytes_recv - prev[0]) / dt),
                    'sentBps':     max(0.0, (c.bytes_sent - prev[1]) / dt),
                })
            _net_prev[name] = (c.bytes_recv, c.bytes_sent)
        _net_prev_ts  = now
        stats['nets'] = nets
    except Exception:
        pass

    # GPU → gpus : [{ name, vram, vramUsed, utilization, temperature }]
    try:
        r = subprocess.run(
            ['nvidia-smi',
             '--query-gpu=name,memory.total,memory.used,utilization.gpu,temperature.gpu',
             '--format=csv,noheader,nounits'],
            capture_output=True, text=True, timeout=3,
            creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000)
        )
        if r.returncode == 0:
            gpus = []
            for line in r.stdout.strip().splitlines():
                parts = [x.strip() for x in line.split(',')]
                if len(parts) >= 5:
                    gpus.append({
                        'name':        parts[0],
                        'vram':        int(parts[1]) * 1_048_576,
                        'vramUsed':    int(parts[2]) * 1_048_576,
                        'utilization': float(parts[3]),
                        'temperature': float(parts[4]),
                    })
            stats['gpus'] = gpus
    except Exception:
        pass

    # Processus top RAM
    try:
        procs = sorted(psutil.process_iter(['name', 'memory_info']),
                       key=lambda p: p.info['memory_info'].rss if p.info['memory_info'] else 0,
                       reverse=True)
        stats['processCount']  = len(procs)
        stats['topProcesses']  = [
            {'name': p.info['name'], 'mem': p.info['memory_info'].rss}
            for p in procs[:6] if p.info.get('memory_info')
        ]
    except Exception:
        pass

    return stats


def stats_pusher_loop(interval: float = 1.5) -> None:
    while True:
        try:
            data = json.dumps(_collect_pc_stats()).encode()
            req  = urllib.request.Request(
                f'{DK_BACKEND}/api/system/push', data=data,
                headers={'Content-Type': 'application/json'}, method='POST')
            with urllib.request.urlopen(req, timeout=3):
                pass
        except Exception as e:
            print(f'[STATS] push échoué: {e}')
        time.sleep(interval)


# ═══════════════════════════════════════════════════════════════════════════
#  OPEN-URL APP — lancement d'URLs en mode app sur ce PC
# ═══════════════════════════════════════════════════════════════════════════

# Mapping hostname → nom de l'app (correspondance avec le .lnk dans le Start Menu)
_APP_NAMES: dict[str, str] = {
    'music.youtube.com': 'YouTube Music',
    'youtube.com':       'YouTube',
    'twitch.tv':         'Twitch',
}


def launch_app_or_url(url: str) -> None:
    """Ouvre un URL via son .lnk Start Menu (PWA Chrome installée), ou fallback Chrome --app."""
    hostname = url.split('/')[2] if '//' in url else ''
    app_name = ''
    for h, n in _APP_NAMES.items():
        if h in hostname:
            app_name = n
            break

    if app_name:
        # Cherche le .lnk exact ou partiel dans Start Menu Programs (récursif) + Desktop
        n = app_name.replace("'", '')
        ps = '; '.join([
            f"$n='{n}'",
            r"$base=$env:APPDATA+'\Microsoft\Windows\Start Menu\Programs'",
            "$f1=$n+'.lnk'",
            "$fw='*'+$n+'*.lnk'",
            "$f=Get-ChildItem $base -Recurse -Filter $f1 -EA 0|Select-Object -First 1",
            "if(-not $f){$f=Get-ChildItem $base -Recurse -Filter $fw -EA 0|Where-Object{$_.Name -notlike '*Desktop*'}|Select-Object -First 1}",
            "if(-not $f){$f=Get-ChildItem ($env:USERPROFILE+'\\Desktop') -Filter $fw -EA 0|Select-Object -First 1}",
            f"if($f){{Start-Process $f.FullName}}else{{Start-Process '{url}'}}",
        ])
        try:
            subprocess.Popen(
                ['powershell.exe', '-NoProfile', '-NonInteractive',
                 '-WindowStyle', 'Hidden', '-Command', ps],
                creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000)
            )
            print(f'[URL] .lnk Start Menu: {app_name} ({url})')
            return
        except Exception as e:
            print(f'[URL] .lnk: {e}')

    # Fallback : Chrome --app=URL
    for chrome in [r'C:\Program Files\Google\Chrome\Application\chrome.exe',
                   r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe']:
        if os.path.exists(chrome):
            subprocess.Popen(
                [chrome, f'--app={url}'],
                creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000)
            )
            print(f'[URL] Chrome --app: {url}')
            return

    # Fallback final : navigateur par défaut
    subprocess.Popen(
        ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command',
         f"Start-Process '{url}'"],
        creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000)
    )
    print(f'[URL] défaut: {url}')


def app_url_poller_loop(interval: float = 1.0) -> None:
    while True:
        try:
            req = urllib.request.Request(
                f'{DK_BACKEND}/api/open-url/pending-app',
                headers={'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=3) as resp:
                data = json.loads(resp.read())
            for url in data.get('urls', []):
                launch_app_or_url(url)
        except Exception:
            pass
        time.sleep(interval)


# ═══════════════════════════════════════════════════════════════════════════
#  MQTT
# ═══════════════════════════════════════════════════════════════════════════

_client: 'Client | None' = None


def _publish_state(topic: str, value: int) -> None:
    """Publie la valeur courante sur <topic>/state pour sync le mixer."""
    if _client and value >= 0:
        _client.publish(f'{topic}/state', str(value), retain=True)


def _sync_all_volumes() -> None:
    """Publie l'état actuel de tous les volumes au démarrage."""
    print('[MQTT] Synchronisation volumes…')
    for topic in VOLUME_MAP:
        val = read_volume(topic)
        if val >= 0:
            _publish_state(topic, val)
            label = topic.rsplit('/', 1)[-1]
            print(f'  {label}: {val}%')


def on_connect(client, userdata, flags, reason_code, properties) -> None:
    print(f'[MQTT] Connecté (code {reason_code})')
    for topic in VOLUME_MAP:
        client.subscribe(topic)
    client.subscribe(TOPIC_SYNC_REQUEST)
    print(f'[MQTT] Abonné à {len(VOLUME_MAP)} topics volume')
    # Sync les niveaux actuels vers le dashboard
    _sync_all_volumes()


def on_disconnect(client, userdata, flags, reason_code, properties) -> None:
    print(f'[MQTT] Déconnecté (code {reason_code}) — reconnexion auto…')


def on_message(client, userdata, msg) -> None:
    topic   = msg.topic
    payload = msg.payload.decode('utf-8', errors='replace').strip()

    if topic == TOPIC_SYNC_REQUEST:
        print('[MQTT] Demande sync volumes reçue')
        _sync_all_volumes()
        return

    if topic not in VOLUME_MAP:
        return

    try:
        pct = int(round(float(payload)))
        pct = max(0, min(100, pct))
    except (ValueError, TypeError):
        print(f'[MQTT] payload invalide sur {topic}: {payload!r}')
        return

    apply_volume(topic, pct)
    _publish_state(topic, pct)


# ═══════════════════════════════════════════════════════════════════════════
#  THREAD BATTERIES
# ═══════════════════════════════════════════════════════════════════════════

def _battery_loop(client: Client) -> None:
    """Lit et publie les niveaux de batterie en boucle."""
    while True:
        # Casque (Bose QC35 II via PowerShell)
        h = read_headset_battery()
        if h >= 0:
            client.publish(TOPIC_BATT_HEADSET, str(h), qos=0, retain=True)
            print(f'[BATT] casque: {h}%')
        else:
            print('[BATT] casque: indisponible')

        # Souris Corsair (iCUE SDK)
        m = read_corsair_battery()
        if m >= 0:
            client.publish(TOPIC_BATT_MOUSE, str(m), qos=0, retain=True)
            print(f'[CORSAIR] souris: {m}%')

        time.sleep(BATT_INTERVAL)


# ═══════════════════════════════════════════════════════════════════════════
#  MAIN
# ═══════════════════════════════════════════════════════════════════════════

if __name__ == '__main__':
    print('DesKontroler Bridge v4')
    print('=' * 50)
    print(f'Config:   {CONFIG_FILE}')
    print(f'Broker:   {MQTT_BROKER}:{MQTT_PORT}')
    print(f'Backend:  {DK_BACKEND}')

    # Corsair (ne bloque pas si iCUE absent)
    _init_corsair()

    # MQTT
    _client = Client(callback_api_version=CallbackAPIVersion.VERSION2)
    if MQTT_USER:
        _client.username_pw_set(MQTT_USER, MQTT_PASS)

    _client.on_connect    = on_connect
    _client.on_disconnect = on_disconnect
    _client.on_message    = on_message
    _client.reconnect_delay_set(min_delay=2, max_delay=30)

    try:
        _client.connect(MQTT_BROKER, MQTT_PORT, keepalive=60)
    except Exception as e:
        print(f'[MQTT] Connexion initiale échouée: {e}')
        print('Vérifiez config.ini et que le broker est accessible.')
        sys.exit(1)

    # Thread stats PC → backend
    stats_thread = threading.Thread(
        target=stats_pusher_loop, kwargs={'interval': STATS_INTERVAL},
        daemon=True, name='stats-pusher')
    stats_thread.start()
    print(f'[STATS] Thread démarré (intervalle: {STATS_INTERVAL}s) → {DK_BACKEND}')

    # Thread poll open-url/pending-app → lancement d'apps sur ce PC
    url_thread = threading.Thread(
        target=app_url_poller_loop, daemon=True, name='url-poller')
    url_thread.start()
    print(f'[URL] Thread démarré (poll: 1s) → {DK_BACKEND}')

    # Thread batteries (daemon = s'arrête avec le process principal)
    batt_thread = threading.Thread(
        target=_battery_loop, args=(_client,), daemon=True, name='batteries')
    batt_thread.start()
    print(f'[BATT] Thread démarré (intervalle: {BATT_INTERVAL}s)')

    print()
    print('Topics volume écoutés:')
    for t in VOLUME_MAP:
        print(f'  ← {t}')
    print()
    print('Prêt — Ctrl+C pour arrêter')
    print('=' * 50)

    try:
        _client.loop_forever()
    except KeyboardInterrupt:
        print('\nArrêt demandé…')
    finally:
        _client.disconnect()
        print('Bridge arrêté.')
