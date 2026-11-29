#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 && $# == 2 && -n ${SSH_CONNECTION:-} ]] || {
  echo "Uso via sessione SSH aperta: sudo --preserve-env=SSH_CONNECTION bash secure-host.sh UTENTE CIDR_ADMIN" >&2
  exit 2
}
admin=$1
cidr=$2
[[ $admin =~ ^[a-z_][a-z0-9_-]*$ && $admin != root && ${SUDO_USER:-} == "$admin" ]] || exit 2
read -r client _ server port <<< "$SSH_CONNECTION"
[[ $port == 22 ]] || { echo "Prevista porta SSH 22 sul VPS dedicato." >&2; exit 2; }
python3 - "$client" "$cidr" <<'PY'
import ipaddress
import sys

address = ipaddress.ip_address(sys.argv[1])
network = ipaddress.ip_network(sys.argv[2], strict=True)
if not network.prefixlen or address not in network:
    sys.exit("Il CIDR deve contenere la sessione corrente ed escludere l'accesso globale.")
PY
home=$(getent passwd "$admin" | cut -d: -f6)
[[ -n $home && -s $home/.ssh/authorized_keys ]] || { echo "Manca authorized_keys per l'utente amministrativo." >&2; exit 2; }
target=/etc/ssh/sshd_config.d/00-kilomystery-rewards.conf
[[ ! -e $target ]] || { echo "Configurazione SSH già presente. Verificarla manualmente." >&2; exit 2; }
cat >"$target" <<CONF
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
AllowUsers $admin
X11Forwarding no
AllowAgentForwarding no
MaxAuthTries 3
CONF
if ! sshd -t || ! sshd -T -C "user=$admin,addr=$client,laddr=$server,lport=$port" | python3 -c '
import sys
lines = set(sys.stdin.read().splitlines())
allowed = {line for line in lines if line.startswith("allowusers ")}
required = {"permitrootlogin no","passwordauthentication no","kbdinteractiveauthentication no",
            "pubkeyauthentication yes","authenticationmethods publickey"}
sys.exit(not (required.issubset(lines) and allowed == {"allowusers " + sys.argv[1]}))
' "$admin"; then
  rm -- "$target"
  echo "Configurazione SSH effettiva inattesa. Nessun reload eseguito." >&2
  exit 1
fi
ufw allow from "$cidr" to any port 22 proto tcp
ufw default deny incoming
ufw default allow outgoing
ufw --force enable
systemctl reload ssh
echo "Aprire una seconda sessione SSH e verificarla prima di chiudere questa sessione."
