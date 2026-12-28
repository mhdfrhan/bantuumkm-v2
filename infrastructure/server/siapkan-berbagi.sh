#!/usr/bin/env bash
# Menyiapkan tempat terisolasi buat BantuUMKM di server yang sudah dipakai proyek lain. Dijalankan sekali sebagai root, aman diulang.
# Yang disentuh cuma akun bantuumkm, paket Docker, dan batas pemakaiannya. Layanan lain, dinding api, dan Caddy server tidak diubah.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Jalankan pakai sudo"; exit 1; }
AKUN=bantuumkm
RUMAH=/home/$AKUN
PINTU=/srv/bantuumkm
getent group caddy > /dev/null || { echo "GAGAL: Caddy belum terpasang di server ini"; exit 1; }
[ "$(stat -fc %T /sys/fs/cgroup)" = cgroup2fs ] || { echo "GAGAL: server ini tidak bisa membatasi memori per akun"; exit 1; }

echo "== Docker, versi root dikunci supaya tidak pernah menyala"
if [ ! -e /etc/systemd/system/docker.service ] && systemctl is-active -q docker; then echo "GAGAL: Docker versi root sedang dipakai di server ini"; exit 1; fi
systemctl mask docker.service docker.socket containerd.service
# Tanpa ini Ubuntu bisa menghidupkan ulang layanan proyek lain waktu memasang paket.
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1 NEEDRESTART_MODE=l
if ! command -v dockerd-rootless-setuptool.sh > /dev/null || ! command -v newuidmap > /dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  gpg --show-keys --with-colons /etc/apt/keyrings/docker.asc | grep -q '^fpr:::::::::9DC858229FC7DD38854AE2D88D81803C0EBFCD88:' || { rm -f /etc/apt/keyrings/docker.asc; echo "GAGAL: kunci Docker tidak cocok"; exit 1; }
  chmod a+r /etc/apt/keyrings/docker.asc
  . /etc/os-release
  grep -rqs download.docker.com /etc/apt/sources.list.d || echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $VERSION_CODENAME stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -q
  # Paket lain tidak boleh dicopot atau dinaikkan versinya, karena dipakai proyek lain.
  apt-get install -y -q --no-remove --no-upgrade --no-install-recommends docker-ce docker-ce-cli containerd.io docker-compose-plugin docker-buildx-plugin docker-ce-rootless-extras uidmap slirp4netns dbus-user-session git curl openssl zstd
fi
! systemctl is-active -q docker || { echo "GAGAL: Docker versi root menyala"; exit 1; }

echo "== Akun sendiri, tanpa sandi dan tanpa hak sudo"
id "$AKUN" > /dev/null 2>&1 || useradd --create-home --user-group --shell /usr/sbin/nologin "$AKUN"
chmod 700 "$RUMAH"
NOMOR=$(id -u "$AKUN")
grep -q "^$AKUN:" /etc/subuid && grep -q "^$AKUN:" /etc/subgid || { echo "GAGAL: akun $AKUN belum punya jatah nomor"; exit 1; }
[ "$(id -nG "$AKUN")" = "$AKUN" ] || { echo "GAGAL: akun $AKUN ikut grup lain"; exit 1; }

echo "== Batas buat semuanya sekaligus"
mkdir -p "/etc/systemd/system/user-$NOMOR.slice.d" "/etc/systemd/system/user@$NOMOR.service.d"
cat > "/etc/systemd/system/user-$NOMOR.slice.d/batas.conf" <<'BATAS'
[Slice]
# Sengaja tanpa MemoryHigh. Itu membuat semuanya merayap tanpa henti, bukan menghentikan yang rakus.
MemoryMax=1600M
MemorySwapMax=512M
CPUQuota=100%
CPUWeight=50
IOWeight=50
TasksMax=1500
BATAS
# OOMScoreAdjust: kalau server kehabisan memori, yang dihentikan duluan BantuUMKM, bukan proyek lain.
cat > "/etc/systemd/system/user@$NOMOR.service.d/batas.conf" <<'BATAS'
[Service]
Delegate=cpu cpuset io memory pids
OOMScoreAdjust=500
BATAS
systemctl daemon-reload
loginctl enable-linger "$AKUN"
systemctl start "user@$NOMOR.service"

echo "== Pintu, cuma bisa dibuka Caddy server"
# Induknya cuma bisa dilewati akun ini dan Caddy. Huruf 2 membuat soketnya ikut grup caddy.
install -d -o "$AKUN" -g caddy -m 2750 "$PINTU"

cat > /usr/local/sbin/bantuumkm <<PERINTAH
#!/usr/bin/env bash
# Menjalankan bantu.sh sebagai akun $AKUN. Contoh: sudo bantuumkm status
set -euo pipefail
cd $RUMAH
S=(sudo -u $AKUN env -i HOME=$RUMAH USER=$AKUN LANG=C.UTF-8 PATH=/usr/bin:/bin XDG_RUNTIME_DIR=/run/user/$NOMOR DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/$NOMOR/bus DOCKER_HOST=unix:///run/user/$NOMOR/docker.sock BANTU_RUMAH=$RUMAH/rumah)
if [ "\${1:-}" = jalankan ]; then shift; exec "\${S[@]}" "\$@"; fi
exec "\${S[@]}" bash $RUMAH/kode/infrastructure/server/bantu.sh "\$@"
PERINTAH
chmod 755 /usr/local/sbin/bantuumkm

echo "== Docker tanpa root"
for _ in $(seq 20); do [ -S "/run/user/$NOMOR/bus" ] && break; sleep 0.5; done
bantuumkm jalankan dockerd-rootless-setuptool.sh install > /dev/null || { journalctl -n 40 --no-pager "_UID=$NOMOR"; echo "GAGAL: Docker tanpa root tidak mau menyala"; exit 1; }
bantuumkm jalankan systemctl --user enable --now docker
bantuumkm jalankan docker info --format '{{.SecurityOptions}} {{.CgroupDriver}}' | tee /dev/stderr | grep -q 'rootless.*systemd' || { echo "GAGAL: Docker tidak jalan tanpa root"; exit 1; }
echo "Siap."
