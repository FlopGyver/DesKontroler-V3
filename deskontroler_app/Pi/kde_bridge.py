#!/usr/bin/env python3
"""
KDE Connect -> MQTT Bridge pour DesKontroler
Publie la batterie et les notifications du telephone en temps reel via DBus.
"""

import json, sys, time
import dbus
import dbus.mainloop.glib
from gi.repository import GLib

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

# ── Config ────────────────────────────────────────────────────────────────────
MQTT_HOST = '192.168.1.44'
MQTT_PORT = 9001
MQTT_USER = 'FlopGyver'
MQTT_PASS = 'MQTT_PASSWORD_REMOVED'

DEVICE_ID = '79ba26b83c8e4a79bc818e4f6b1e5891'

TOPIC_BATT   = 'homeassistant/deskontroler/phone/battery'
TOPIC_NOTIFS = 'homeassistant/deskontroler/phone/notifications/details'

KDE_SERVICE  = 'org.kde.kdeconnect'
DEVICE_PATH  = f'/modules/kdeconnect/devices/{DEVICE_ID}'
BATTERY_PATH = f'{DEVICE_PATH}/battery'
NOTIF_PATH   = f'{DEVICE_PATH}/notifications'

# ── MQTT ──────────────────────────────────────────────────────────────────────
import paho.mqtt.client as paho

try:
    _mqtt = paho.Client(paho.CallbackAPIVersion.VERSION2, transport='websockets')
except AttributeError:
    _mqtt = paho.Client(transport='websockets')

def mqtt_setup():
    if MQTT_USER:
        _mqtt.username_pw_set(MQTT_USER, MQTT_PASS)
    _mqtt.reconnect_delay_set(2, 30)
    # Retry jusqu'à 60s au boot (broker peut démarrer après le service)
    for attempt in range(1, 13):
        try:
            _mqtt.connect(MQTT_HOST, MQTT_PORT, keepalive=60)
            _mqtt.loop_start()
            print(f'[MQTT] Connecte a {MQTT_HOST}:{MQTT_PORT}', flush=True)
            return
        except Exception as e:
            print(f'[MQTT] Tentative {attempt}/12 echec: {e}', flush=True)
            time.sleep(5)
    raise RuntimeError(f'[MQTT] Impossible de joindre {MQTT_HOST}:{MQTT_PORT}')

def pub(topic: str, payload: str, retain: bool = True):
    _mqtt.publish(topic, payload, retain=retain)
    preview = payload if len(payload) < 80 else payload[:77] + '...'
    print(f'[MQTT] {topic} -> {preview}', flush=True)


# ── DBus helpers ──────────────────────────────────────────────────────────────
_bus = None

def bus() -> dbus.SessionBus:
    global _bus
    if _bus is None:
        _bus = dbus.SessionBus()
    return _bus

def _get_prop(path: str, iface: str, prop: str) -> str:
    try:
        obj   = bus().get_object(KDE_SERVICE, path)
        props = dbus.Interface(obj, 'org.freedesktop.DBus.Properties')
        return str(props.Get(iface, prop))
    except Exception:
        return ''


# ── Batterie ──────────────────────────────────────────────────────────────────

def read_battery() -> int:
    try:
        obj   = bus().get_object(KDE_SERVICE, BATTERY_PATH)
        props = dbus.Interface(obj, 'org.freedesktop.DBus.Properties')
        return int(props.Get('org.kde.kdeconnect.device.battery', 'charge'))
    except Exception as e:
        print(f'[BATT] Erreur lecture: {e}', flush=True)
        return -1

def on_battery_refreshed(is_charging, charge):
    pct = int(charge)
    print(f'[BATT] {pct}% ({"en charge" if is_charging else "decharge"})', flush=True)
    pub(TOPIC_BATT, str(pct))


# ── Notifications ─────────────────────────────────────────────────────────────

def _read_single_notif(path: str) -> dict | None:
    iface = 'org.kde.kdeconnect.device.notification'
    try:
        obj  = bus().get_object(KDE_SERVICE, path)
        prop = dbus.Interface(obj, 'org.freedesktop.DBus.Properties')

        def g(*names):
            for n in names:
                try:
                    v = str(prop.Get(iface, n))
                    if v: return v
                except Exception:
                    pass
            return ''

        app   = g('appName', 'app')
        title = g('title')
        text  = g('text', 'body', 'ticker')
        nid   = g('id')
        ts_s  = g('time')

        try:
            ts = int(ts_s)
            if ts < 1_000_000_000_000:  # secondes -> millisecondes
                ts *= 1000
        except Exception:
            ts = int(time.time() * 1000)

        return {'id': nid, 'app': app, 'title': title, 'text': text, 'timestamp': ts}
    except Exception as e:
        print(f'[NOTIF] Erreur lecture {path}: {e}', flush=True)
        return None

def read_all_notifications() -> list:
    try:
        obj   = bus().get_object(KDE_SERVICE, NOTIF_PATH)
        iface = dbus.Interface(obj, 'org.kde.kdeconnect.device.notifications')
        paths = iface.activeNotifications()
        return [n for p in paths if (n := _read_single_notif(str(p)))]
    except Exception as e:
        print(f'[NOTIF] Erreur liste: {e}', flush=True)
        return []

def publish_notifications():
    notifs = read_all_notifications()
    pub(TOPIC_NOTIFS, json.dumps(notifs))

def on_notif_posted(notif_id):
    print(f'[NOTIF] Nouvelle: {notif_id}', flush=True)
    publish_notifications()

def on_notif_removed(notif_id):
    print(f'[NOTIF] Supprimee: {notif_id}', flush=True)
    publish_notifications()

def on_all_notifs_removed():
    print('[NOTIF] Toutes supprimees', flush=True)
    pub(TOPIC_NOTIFS, '[]')


# ── Signaux DBus ──────────────────────────────────────────────────────────────

def subscribe_signals():
    b = bus()

    b.add_signal_receiver(
        on_battery_refreshed,
        signal_name='refreshed',
        dbus_interface='org.kde.kdeconnect.device.battery',
        path=BATTERY_PATH,
    )
    print('[KDE] Signal batterie souscrit', flush=True)

    for sig, fn in [
        ('notificationPosted',      on_notif_posted),
        ('notificationRemoved',     on_notif_removed),
        ('notificationUpdated',     on_notif_posted),   # mise à jour = re-lire tout
        ('allNotificationsRemoved', on_all_notifs_removed),
    ]:
        b.add_signal_receiver(
            fn,
            signal_name=sig,
            dbus_interface='org.kde.kdeconnect.device.notifications',
            path=NOTIF_PATH,
        )
    print('[KDE] Signaux notifications souscrits', flush=True)


# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    print('KDE Connect -> MQTT Bridge', flush=True)
    print('=' * 40, flush=True)
    print(f'Appareil : {DEVICE_ID}', flush=True)
    print(f'MQTT     : {MQTT_HOST}:{MQTT_PORT}', flush=True)
    print(flush=True)

    # DBus main loop (doit etre initialise avant SessionBus())
    dbus.mainloop.glib.DBusGMainLoop(set_as_default=True)

    mqtt_setup()
    subscribe_signals()

    # Sync initiale
    batt = read_battery()
    if batt >= 0:
        pub(TOPIC_BATT, str(batt))
        print(f'[BATT] Initial: {batt}%', flush=True)
    else:
        print('[BATT] Telephone non joignable ou plugin batterie desactive', flush=True)

    publish_notifications()

    print(flush=True)
    print('[KDE] En attente de signaux...', flush=True)
    GLib.MainLoop().run()


if __name__ == '__main__':
    main()
