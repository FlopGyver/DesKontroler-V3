#!/usr/bin/env python3
"""
DesKontroler Screen Manager — Raspberry Pi
Logique :
  • PC joignable (ping 192.168.1.27) -> écran ON en continu
  • Toucher l'écran                  -> écran ON pendant TOUCH_TIMEOUT secondes
  • Aucun des deux                   -> écran OFF
"""

import subprocess, time, threading, os, sys, io

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

# ── Config ──────────────────────────────────────────────────────────────────
PC_IP         = '192.168.1.27'
TOUCH_TIMEOUT = 60    # secondes d'allumage après un toucher
PING_INTERVAL = 20    # secondes entre chaque ping
PING_TIMEOUT  = 2     # secondes max pour réponse ping

# ── État ────────────────────────────────────────────────────────────────────
_last_touch = 0.0
_screen_on  = True
_lock       = threading.Lock()


# ═══════════════════════════════════════════════════════════════════════════
#  CONTRÔLE ÉCRAN  (vcgencmd — fonctionne sur Pi OS X11 et Wayland)
# ═══════════════════════════════════════════════════════════════════════════

def _set_screen(on: bool) -> None:
    global _screen_on
    with _lock:
        if on == _screen_on:
            return
        _screen_on = on

    val = '1' if on else '0'
    subprocess.run(['vcgencmd', 'display_power', val], capture_output=True)
    print(f'[SCREEN] {"ON" if on else "OFF"}', flush=True)


# ═══════════════════════════════════════════════════════════════════════════
#  PING PC
# ═══════════════════════════════════════════════════════════════════════════

def _ping_pc() -> bool:
    r = subprocess.run(
        ['ping', '-c', '1', '-W', str(PING_TIMEOUT), PC_IP],
        capture_output=True,
    )
    return r.returncode == 0


# ═══════════════════════════════════════════════════════════════════════════
#  DÉTECTION TOUCHER  (evdev — événements bruts, indépendant de l'écran)
# ═══════════════════════════════════════════════════════════════════════════

def _find_touchscreen():
    """Retourne le périphérique tactile (ABS sans REL = pas une souris)."""
    try:
        import evdev
        for path in evdev.list_devices():
            try:
                dev  = evdev.InputDevice(path)
                caps = dev.capabilities()
                if evdev.ecodes.EV_ABS in caps and evdev.ecodes.EV_REL not in caps:
                    print(f'[TOUCH] Peripherique : {dev.name} ({path})', flush=True)
                    return path   # retourne le path pour pouvoir rouvrir
            except Exception:
                pass
    except ImportError:
        print('[TOUCH] evdev absent -- pip3 install evdev', flush=True)
    return None


def _touch_loop(device_path: str) -> None:
    """Lit les events tactiles en boucle. Se relance automatiquement si erreur."""
    global _last_touch
    import evdev

    while True:
        try:
            dev = evdev.InputDevice(device_path)
            for event in dev.read_loop():
                if event.type in (evdev.ecodes.EV_ABS, evdev.ecodes.EV_KEY):
                    _last_touch = time.time()
                    _set_screen(True)
        except Exception as e:
            print(f'[TOUCH] Erreur : {e} -- relance dans 2s', flush=True)
            time.sleep(2)


# ═══════════════════════════════════════════════════════════════════════════
#  BOUCLE PRINCIPALE
# ═══════════════════════════════════════════════════════════════════════════

def main() -> None:
    print('DesKontroler Screen Manager', flush=True)
    print('=' * 40, flush=True)
    print(f'PC cible      : {PC_IP}', flush=True)
    print(f'Touch timeout : {TOUCH_TIMEOUT}s', flush=True)
    print(f'Ping interval : {PING_INTERVAL}s', flush=True)
    print(flush=True)

    # Lancer le thread tactile
    device_path = _find_touchscreen()
    if device_path:
        threading.Thread(
            target=_touch_loop, args=(device_path,),
            daemon=True, name='touch'
        ).start()
    else:
        print('[TOUCH] Aucun ecran tactile detecte -- toucher desactive', flush=True)

    # Boucle ping
    while True:
        pc_alive    = _ping_pc()
        touch_fresh = (time.time() - _last_touch) < TOUCH_TIMEOUT

        if pc_alive:
            _set_screen(True)
            print('[PING] PC en ligne -> ON', flush=True)
        elif touch_fresh:
            remaining = int(TOUCH_TIMEOUT - (time.time() - _last_touch))
            print(f'[TOUCH] Actif -> ON ({remaining}s restantes)', flush=True)
        else:
            _set_screen(False)
            print('[PING] PC hors ligne, pas de toucher -> OFF', flush=True)

        time.sleep(PING_INTERVAL)


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        print('\nArret -- ecran remis en marche.')
        _set_screen(True)
