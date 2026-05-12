#!/bin/bash
# Lance screen_manager.py comme service systemd au démarrage du Pi.
# Usage : chmod +x install_service.sh && sudo ./install_service.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$SCRIPT_DIR/screen_manager.py"
SERVICE="/etc/systemd/system/deskontroler-screen.service"
RUN_USER="${SUDO_USER:-$(whoami)}"

echo "=== DesKontroler Screen Manager — Installation ==="
echo "Script  : $SCRIPT"
echo "Service : $SERVICE"
echo "User    : $RUN_USER"
echo ""

# Installer evdev (nécessaire pour la détection tactile)
echo "Installation de evdev..."
pip3 install evdev --break-system-packages 2>/dev/null || pip3 install evdev

# Créer le fichier service
cat > "$SERVICE" << EOF
[Unit]
Description=DesKontroler Screen Manager
After=network.target multi-user.target

[Service]
Type=simple
User=$RUN_USER
ExecStart=/usr/bin/python3 $SCRIPT
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable deskontroler-screen
systemctl start deskontroler-screen

echo ""
echo "✓ Service installé et démarré."
echo ""
echo "Commandes utiles :"
echo "  journalctl -u deskontroler-screen -f   # logs en direct"
echo "  systemctl status deskontroler-screen   # état"
echo "  systemctl stop deskontroler-screen     # arrêter"
echo "  systemctl disable deskontroler-screen  # désinstaller"
