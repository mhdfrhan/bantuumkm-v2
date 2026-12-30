#!/usr/bin/env bash
# Mengurus bagian BantuUMKM di Caddy yang dipakai bersama. Yang disentuh cuma /etc/caddy/bantuumkm.caddy dan sertifikat tokonya.
#   minta                  bikin kunci dan surat permintaan sertifikat bintang. Kuncinya tidak pernah keluar dari server.
#   sertifikat < berkas    simpan sertifikat dari Cloudflare, sesudah dicocokkan dengan kuncinya
#   pasang                 pasang depan.caddy, lalu cek semua alamat di server. Kalau ada yang berubah, dibalikkan sendiri.
#   kembali                pakai lagi setelan sebelum pasang yang terakhir
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
gagal() { echo "GAGAL: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || gagal "Jalankan pakai sudo"
D=bantuumkm.id
E=/etc/caddy; BLOK=$E/bantuumkm.caddy; KUNCI=$E/bantuumkm-toko.key; SURAT=$E/bantuumkm-toko.pem
SIMPAN=/root/cadangan-caddy; umask 077

minta() {
  # Kunci yang sudah ada dipakai lagi, supaya sertifikat yang sudah jadi tetap cocok.
  [ -s "$KUNCI" ] || { openssl ecparam -name prime256v1 -genkey -noout -out "$KUNCI.baru"; chown root:caddy "$KUNCI.baru"; chmod 640 "$KUNCI.baru"; mv "$KUNCI.baru" "$KUNCI"; }
  openssl req -new -key "$KUNCI" -subj "/CN=*.$D" -addext "subjectAltName=DNS:*.$D"
}

sertifikat() {
  local s; s=$(mktemp); trap 'rm -f "$s"' RETURN
  head -c 20000 | tr -d '\r' > "$s"
  openssl x509 -in "$s" -noout 2> /dev/null || gagal "Itu bukan sertifikat"
  ! grep -q 'PRIVATE KEY' "$s" || gagal "Jangan kirim kunci. Yang dibutuhkan cuma sertifikatnya"
  [ "$(openssl x509 -in "$s" -noout -pubkey)" = "$(openssl pkey -in "$KUNCI" -pubout)" ] || gagal "Sertifikat ini bukan pasangan kunci di server"
  openssl x509 -in "$s" -noout -ext subjectAltName | grep -qF "DNS:*.$D" || gagal "Sertifikatnya bukan buat *.$D"
  openssl x509 -in "$s" -noout -checkend 2592000 > /dev/null || gagal "Sertifikatnya hampir atau sudah lewat"
  install -o root -g caddy -m 640 "$s" "$SURAT"
  openssl x509 -in "$SURAT" -noout -issuer -enddate
}

# Jawaban dan sertifikat tiap alamat di server ini, termasuk punya proyek lain.
keadaan() {
  local h
  for h in $ALAMAT; do
    echo "$h $(curl -sk -o /dev/null -m 10 -w '%{http_code}' --resolve "$h:443:127.0.0.1" -H 'CF-Connecting-IP: 192.0.2.1' "https://$h/" || true) $(openssl s_client -connect 127.0.0.1:443 -servername "$h" < /dev/null 2> /dev/null | openssl x509 -noout -fingerprint 2> /dev/null || true)"
  done
}
muat() {
  local kata
  kata=$(caddy validate --config $E/Caddyfile 2>&1) || { grep -E '"level":"error"|^Error' <<< "$kata" | tail -3; return 1; }
  systemctl reload caddy
}
balik() { cp -p "$1" "$BLOK"; muat || gagal "Setelan lama juga tidak mau dimuat. Lihat: journalctl -u caddy"; echo "Setelan sebelumnya dipakai lagi"; }

pasang() {
  local lama awal kini n
  [ -s "$KUNCI" ] && [ -s "$SURAT" ] || gagal "Sertifikat tokonya belum ada. Jalankan minta, lalu sertifikat"
  ALAMAT=$(caddy adapt --config $E/Caddyfile 2> /dev/null | python3 -c "
import json, sys
def cari(x):
    if isinstance(x, dict):
        for k, v in x.items():
            if k == 'host' and isinstance(v, list): yield from v
            else: yield from cari(v)
    elif isinstance(x, list):
        for v in x: yield from cari(v)
print(*sorted({h for h in cari(json.load(sys.stdin)['apps']['http']) if isinstance(h, str) and '*' not in h}))")
  [ -n "$ALAMAT" ] || gagal "Alamat di Caddy tidak terbaca"
  mkdir -p "$SIMPAN"; lama=$SIMPAN/bantuumkm.caddy.$(date +%Y%m%d-%H%M%S); cp -p "$BLOK" "$lama"
  awal=$(keadaan); echo "$awal" | cut -d' ' -f1,2
  # Sertifikat sementara cuma buat domain yang belum diarahkan. Kalau dibiarkan, ia bisa menggantikan yang asli waktu perpanjangannya gagal.
  if [ "${SEMENTARA:-}" = ya ]; then cat "${1:-depan.caddy}"; else sed '/^\t\tissuer internal$/d' "${1:-depan.caddy}"; fi > "$BLOK"
  chmod 644 "$BLOK"
  if ! muat; then balik "$lama"; gagal "Setelan baru ditolak Caddy"; fi
  for n in 1 2 3 4 5; do
    sleep 2; kini=$(keadaan)
    [ "$kini" != "$awal" ] || { ln -sfn "$lama" "$SIMPAN/terakhir"; echo "Terpasang. Semua alamat menjawab sama seperti sebelumnya"; return 0; }
  done
  diff <(echo "$awal") <(echo "$kini") || true
  balik "$lama"; gagal "Ada alamat yang berubah"
}

case ${1:-} in
  minta | sertifikat | pasang) "$@" ;;
  kembali) [ -e "$SIMPAN/terakhir" ] || gagal "Belum ada setelan sebelumnya"; balik "$SIMPAN/terakhir" ;;
  *) sed -n '2,6p' depan.sh; exit 1 ;;
esac
