#!/usr/bin/env bash
set -euo pipefail
source /etc/os-release
[[ $EUID == 0 && $ID == ubuntu && $VERSION_ID == 24.04 ]] || { echo "Richiesto root su Ubuntu 24.04 LTS." >&2; exit 1; }
apt-get update
apt-get install -y ca-certificates curl openssl age ufw unattended-upgrades
install -m 0755 -d /etc/apt/keyrings
key=$(mktemp)
trap 'rm -f -- "$key"' EXIT
curl --proto '=https' --fail --silent --show-error https://download.docker.com/linux/ubuntu/gpg -o "$key"
install -m 0644 "$key" /etc/apt/keyrings/docker.asc
cat >/etc/apt/sources.list.d/docker.sources <<APT
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: noble
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
APT
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker apt-daily.timer apt-daily-upgrade.timer
docker compose version
