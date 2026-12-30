#!/usr/bin/env bash
# Semua urusan server lewat sini. Jalankan ./bantu.sh tanpa apa pun buat melihat daftarnya.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
umask 077

RUMAH=${BANTU_RUMAH:-/etc/bantuumkm}
RAHASIA=$RUMAH/rahasia.env
# Satu baris per pemasangan yang berhasil, yang terbaru paling bawah.
RIWAYAT=$RUMAH/versi.txt
KEMASAN="api web dashboard admin contoh"

bilang() { printf '\n== %s\n' "$*"; }
gagal() { printf '\nGAGAL: %s\n' "$*" >&2; exit 1; }
acak() { openssl rand -hex 32; }
nilai() { sed -n "s/^$1=//p" "$RAHASIA" | tail -n 1; }
berbagi() { [ "$(nilai BERBAGI)" = ya ]; }
PINTU=${PINTU:-/srv/bantuumkm}
export PINTU
# Penghubung WA cuma ikut kalau sudah dipasang.
wa() { [ "$(nilai GOWA_URL)" = http://gowa:3000 ]; }
KEMASAN_WA=$(sed -n 's/^ *image: \(bantu-gowa:[^ ]*\)\r*$/\1/p' compose.yaml)
dc() { if wa; then set -- --profile wa "$@"; fi; if berbagi; then set -- -f compose.yaml -f compose.berbagi.yaml "$@"; fi; docker compose --env-file "$RAHASIA" "$@"; }
# Masukannya ditutup, supaya jawaban yang diketik di layar tidak termakan kontainer.
kerja() { dc --profile kerja run --rm --no-deps -T "$@" < /dev/null; }
versi_kini() { [ -f "$RIWAYAT" ] && tail -n 1 "$RIWAYAT" || true; }
versi_lalu() { [ -f "$RIWAYAT" ] && tail -n 2 "$RIWAYAT" | head -n 1 || true; }

butuh_berkas() {
  [ -f "$RAHASIA" ] || gagal "Belum disiapkan. Jalankan: ./bantu.sh siapkan percobaan percobaan.domainmu.id"
  [ "$(stat -c %a "$RAHASIA")" = 600 ] || gagal "$RAHASIA bisa dibaca orang lain. Perbaiki dengan: chmod 600 $RAHASIA"
}

butuh_rahasia() {
  butuh_berkas
  local k
  for k in DOMAIN LINGKUNGAN ALAMAT_TIM NAMA_DB SECRET_KEY BACKUP_KEY SANDI_DB_PENGELOLA SANDI_DB_MIGRASI SANDI_DB_APP SANDI_DB_ADMIN SANDI_DB_CADANGAN; do
    [ -n "$(nilai "$k")" ] || gagal "$k di $RAHASIA masih kosong"
  done
  cek_alamat "$(nilai LINGKUNGAN)" "$(nilai DOMAIN)"
  cek_tim "$(nilai ALAMAT_TIM)"
  [ "$(nilai LINGKUNGAN)" = percobaan ] || [ "$(nilai SERTIFIKAT)" != internal ] || gagal "SERTIFIKAT=internal cuma buat uji pemasangan"
}

# Satu rumah atau kantor paling lebar /24 buat IPv4 dan /48 buat IPv6. Yang lebih lebar membuka admin buat orang lain.
# Keputusan 0033: di produksi admin boleh dibuka dari mana saja, tapi cuma kalau diminta persis begini. Percobaan selalu berpagar.
SEMUA_ALAMAT='0.0.0.0/0 ::/0'
cek_tim() {
  local a lebar
  if [ "$1" = "$SEMUA_ALAMAT" ]; then [ "$(nilai LINGKUNGAN)" = produksi ] || gagal "Server percobaan nggak boleh dibuka buat semua orang"; return 0; fi
  for a in $1; do
    lebar=${a#*/}
    if [[ $a =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}(/[0-9]{1,2})?$ ]]; then [ "$lebar" = "$a" ] || [ "$lebar" -ge 24 ] || gagal "ALAMAT_TIM terlalu lebar: $a"
    elif [[ $a =~ ^[0-9a-fA-F:]*:[0-9a-fA-F:]*(/[0-9]{1,3})?$ ]]; then [ "$lebar" = "$a" ] || [ "$lebar" -ge 48 ] || gagal "ALAMAT_TIM terlalu lebar: $a"
    else gagal "ALAMAT_TIM bukan alamat internet: $a"; fi
  done
}

cek_alamat() {
  [[ $2 =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || gagal "Nama domainnya belum benar: $2"
  local coba=tidak
  [[ .$2. != *.percobaan.* ]] || coba=ya
  case $1 in
    percobaan) [ $coba = ya ] || gagal "Domain percobaan harus memuat bagian 'percobaan', misalnya percobaan.$2" ;;
    produksi) [ $coba = tidak ] || gagal "Domain produksi tidak boleh memuat bagian 'percobaan'" ;;
    *) gagal "Lingkungannya pilih percobaan atau produksi" ;;
  esac
}

# Dua pemasangan tidak boleh jalan bersamaan.
kunci() {
  exec 9>"$RUMAH/kunci"
  flock -n 9 || gagal "Masih ada pemasangan lain yang jalan"
}

siapkan() {
  [ $# = 2 ] || { [ $# = 3 ] && [ "$3" = berbagi ]; } || gagal "Pakai: ./bantu.sh siapkan <percobaan|produksi> <domain> [berbagi]"
  cek_alamat "$1" "$2"
  [ ! -e "$RAHASIA" ] || gagal "$RAHASIA sudah ada. Tidak ditimpa, karena data lama tidak bisa dibuka tanpa kuncinya"
  mkdir -p "$RUMAH"
  local contoh
  contoh=$(sed -e "s/^LINGKUNGAN=.*/LINGKUNGAN=$1/" -e "s/^DOMAIN=.*/DOMAIN=$2/" -e "s/^BERBAGI=.*/BERBAGI=${3:+ya}/" contoh.env)
  local k
  for k in SANDI_DB_PENGELOLA SANDI_DB_MIGRASI SANDI_DB_APP SANDI_DB_ADMIN SANDI_DB_CADANGAN; do contoh=${contoh/"$k="/"$k=$(acak)"}; done
  for k in SECRET_KEY BACKUP_KEY; do contoh=${contoh/"$k="/"$k=$(openssl rand -base64 32)"}; done
  printf '%s\n' "$contoh" > "$RAHASIA"
  chmod 600 "$RAHASIA"
  bilang "Rahasia sudah dibuat di $RAHASIA. Isinya sengaja tidak ditampilkan."
  echo "1. Isi ALAMAT_TIM di berkas itu dengan alamat internet tim."
  echo "2. Salin SECRET_KEY dan BACKUP_KEY ke tempat aman di luar server ini, di dua tempat berbeda."
  echo "3. Jalankan ./bantu.sh pasang"
}

# Dicek sebelum mulai, supaya tidak menunggu lama lalu gagal karena server sudah punya nginx atau sejenisnya.
pintu_kosong() {
  local pemakai
  pemakai=$(ss -Hltnp | awk '$4 ~ /:(80|443)$/ {print $4, $6}')
  [ -z "$pemakai" ] || gagal "Port 80 atau 443 sudah dipakai program lain: $pemakai"
}

nyalakan() { VERSI=$1 dc up -d --wait --wait-timeout 180 --remove-orphans; }

# Kemasannya dibuat di GitHub kalau servernya berbagi, sama seperti yang lain.
siap_wa() {
  if berbagi; then docker image inspect "$KEMASAN_WA" > /dev/null 2>&1 || gagal "Kemasan $KEMASAN_WA belum dimuat ke server"
  else VERSI=$1 dc --profile wa build gowa; fi
}
tulis() { if grep -q "^$1=" "$RAHASIA"; then sed -i "s#^$1=.*#$1=$2#" "$RAHASIA"; else echo "$1=$2" >> "$RAHASIA"; fi; }

wa_pasang() {
  butuh_rahasia
  local kini
  kini=$(versi_kini)
  [ -n "$kini" ] || gagal "Belum ada yang terpasang"
  ! wa || gagal "Penghubung WA sudah terpasang"
  [ -z "$(nilai GOWA_URL)" ] || gagal "GOWA_URL sudah diisi alamat lain. Kosongkan dulu"
  kunci
  siap_wa "$kini"
  tulis GOWA_USER bantu
  tulis GOWA_PASSWORD "$(acak)"
  tulis GOWA_WEBHOOK_SECRET "$(acak)"
  tulis GOWA_URL http://gowa:3000
  if ! nyalakan "$kini"; then
    VERSI=$kini dc rm -sf gowa > /dev/null 2>&1 || true
    tulis GOWA_URL ""
    nyalakan "$kini" || true
    gagal "Penghubung WA tidak mau menyala. Dibalikkan seperti semula"
  fi
  bilang "Penghubung WA jalan. Sambungkan nomornya dari admin, Pengaturan sistem, Nomor WA"
}

wa_copot() {
  butuh_rahasia
  local kini
  kini=$(versi_kini)
  wa || gagal "Penghubung WA tidak terpasang"
  kunci
  VERSI=$kini dc rm -sf gowa
  tulis GOWA_URL ""
  nyalakan "$kini" || gagal "Belum bisa menyala. Lihat: ./bantu.sh log"
  bilang "Penghubung WA dicopot. Sambungan nomornya masih tersimpan di volume data-gowa"
}

# Kuncinya diketik sendiri di sini, tidak tampil di layar, dan tidak lewat baris perintah. Mengisi akun, ember, nomor, dan rahasia milik pemanggilnya.
tanya_r2() {
  read -rp "Alamat S3 dari Cloudflare (https://....r2.cloudflarestorage.com): " akun || true
  read -rp "Nama ember: " ember || true
  read -rp "Access Key ID: " nomor || true
  read -rsp "Secret Access Key, tidak akan tampil: " rahasia || true
  echo
  [[ "$akun" =~ ^https://[0-9a-f]{32}(\.eu)?\.r2\.cloudflarestorage\.com$ ]] || gagal "Alamatnya bukan alamat R2. Salin tanpa nama ember di belakangnya. Tidak ada yang diubah"
  [[ "$ember" =~ ^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$ ]] || gagal "Nama embernya belum benar. Tidak ada yang diubah"
  [[ "$nomor" =~ ^[A-Za-z0-9]{16,128}$ && "$rahasia" =~ ^[A-Za-z0-9/+=]{32,128}$ ]] || gagal "Kuncinya kosong atau ada huruf asing. Tidak ada yang diubah"
}
# Cadangan di luar server. Kuncinya dicoba dulu sebelum layanannya dinyalakan ulang.
cadangan_pasang() {
  butuh_rahasia
  local kini akun ember nomor rahasia k
  kini=$(versi_kini)
  [ -n "$kini" ] || gagal "Belum ada yang terpasang"
  echo "Sebelum lanjut, di Cloudflare R2: ember khusus cadangan, aturan kunci (bucket lock) 30 hari, aturan buang 90 hari,"
  echo "dan kunci Object Read & Write yang cuma berlaku buat ember itu."
  tanya_r2
  [ "$ember" != "$(nilai FOTO_R2_BUCKET)" ] && [ "$nomor" != "$(nilai FOTO_R2_ID)" ] || gagal "Ember dan kuncinya harus beda dari punya foto. Tidak ada yang diubah"
  kunci
  tulis BACKUP_R2_URL "$akun"; tulis BACKUP_R2_BUCKET "$ember"; tulis BACKUP_R2_ID "$nomor"; tulis BACKUP_R2_SECRET "$rahasia"
  if ! VERSI=$kini luar backup cek-luar || ! nyalakan "$kini"; then
    for k in URL BUCKET ID SECRET; do tulis "BACKUP_R2_$k" ""; done
    nyalakan "$kini" || true
    gagal "Tempat cadangannya belum bisa dipakai. Dibalikkan seperti semula"
  fi
  bilang "Cadangan sekarang ikut disimpan di luar server. Hasil kirimannya tampil di admin, Server, Cadangan data"
}
cadangan_copot() {
  butuh_rahasia
  local kini k
  kini=$(versi_kini)
  [ -n "$(nilai BACKUP_R2_URL)" ] || gagal "Tempat cadangan di luar server tidak terpasang"
  kunci
  for k in URL BUCKET ID SECRET; do tulis "BACKUP_R2_$k" ""; done
  nyalakan "$kini" || gagal "Belum bisa menyala. Lihat: ./bantu.sh log"
  bilang "Dilepas. Cadangan yang sudah di R2 tidak dihapus. Kuncinya di Cloudflare sebaiknya ikut dicabut"
}

# Foto muka absen dan foto besar toko pindah ke R2 sedikit-sedikit sesudah ini, tanpa layanannya berhenti.
foto_pasang() {
  butuh_rahasia
  local kini akun ember nomor rahasia lama
  kini=$(versi_kini)
  [ -n "$kini" ] || gagal "Belum ada yang terpasang"
  echo "Sebelum lanjut, di Cloudflare R2: ember khusus foto yang tertutup, terpisah dari ember cadangan, tanpa aturan kunci,"
  echo "aturan buang 31 hari buat awalan absen/, dan kunci Object Read & Write yang cuma berlaku buat ember itu."
  tanya_r2
  [ "$ember" != "$(nilai BACKUP_R2_BUCKET)" ] && [ "$nomor" != "$(nilai BACKUP_R2_ID)" ] || gagal "Ember dan kuncinya harus beda dari punya cadangan. Tidak ada yang diubah"
  # Foto yang sudah pindah cuma ada di ember yang lama. Yang boleh diganti di sini cuma kuncinya.
  if [ -n "$(nilai FOTO_R2_URL)" ]; then
    [ "$akun $ember" = "$(nilai FOTO_R2_URL) $(nilai FOTO_R2_BUCKET)" ] || gagal "Fotonya masih di ember lain. Jalankan foto-copot dulu. Tidak ada yang diubah"
  fi
  kunci
  lama=("$(nilai FOTO_R2_URL)" "$(nilai FOTO_R2_BUCKET)" "$(nilai FOTO_R2_ID)" "$(nilai FOTO_R2_SECRET)" "$(nilai FOTO_R2_TAHAN)")
  foto_isi "$akun" "$ember" "$nomor" "$rahasia" ""
  if ! VERSI=$kini luar photos cek || ! nyalakan "$kini"; then
    foto_isi "${lama[@]}"
    nyalakan "$kini" || true
    gagal "Tempat fotonya belum bisa dipakai. Dibalikkan seperti semula"
  fi
  bilang "Foto sekarang dipindah ke R2 sedikit-sedikit. Keadaannya tampil di admin, Server"
}
foto_isi() { tulis FOTO_R2_URL "$1"; tulis FOTO_R2_BUCKET "$2"; tulis FOTO_R2_ID "$3"; tulis FOTO_R2_SECRET "$4"; tulis FOTO_R2_TAHAN "$5"; }
# Semua foto ditarik balik dulu, baru kuncinya dibuang. Kalau ada yang gagal, R2 tetap terpasang dan tidak ada foto yang hilang.
foto_copot() {
  butuh_rahasia
  local kini
  [ $# = 0 ] || { [ $# = 1 ] && [ "$1" = lewati ]; } || gagal "Pakai: ./bantu.sh foto-copot [lewati]"
  kini=$(versi_kini)
  [ -n "$(nilai FOTO_R2_URL)" ] || gagal "Tempat foto di R2 tidak terpasang"
  kunci
  tulis FOTO_R2_TAHAN ya
  if ! nyalakan "$kini" || ! VERSI=$kini luar photos tarik "$@"; then
    tulis FOTO_R2_TAHAN ""
    nyalakan "$kini" || true
    gagal "Fotonya belum balik semua, jadi R2 tetap terpasang. Kalau memang ada berkas yang hilang di sana: ./bantu.sh foto-copot lewati"
  fi
  foto_isi "" "" "" "" ""
  nyalakan "$kini" || gagal "Belum bisa menyala. Lihat: ./bantu.sh log"
  bilang "Dilepas. Semua foto sudah balik ke database. Kuncinya di Cloudflare sebaiknya ikut dicabut"
}
# Dijalankan dari layanan admin, karena cuma dia yang punya kuncinya dan jalan ke internet.
luar() { dc run --rm --no-deps -T api-admin "$@" < /dev/null; }

# Berkas akun layanan dari Google dialirkan lewat masukan perintah ini, jadi tidak tampil di layar dan tidak tersimpan sebagai berkas di server.
notif_pasang() {
  butuh_rahasia
  local kini isi lama
  kini=$(versi_kini)
  [ -n "$kini" ] || gagal "Belum ada yang terpasang"
  [ ! -t 0 ] || gagal "Alirkan berkas kuncinya, misalnya: ./bantu.sh notif-pasang < kunci.json"
  isi=$(head -c 16385 | base64 -w 0)
  [ "${#isi}" -ge 1000 ] && [ "${#isi}" -lt 21848 ] || gagal "Berkasnya kosong atau bukan kunci dari Google. Tidak ada yang diubah"
  kunci
  lama=$(nilai PUSH_ACCOUNT)
  tulis PUSH_ACCOUNT "$isi"
  if ! VERSI=$kini luar push cek || ! nyalakan "$kini"; then
    tulis PUSH_ACCOUNT "$lama"
    nyalakan "$kini" || true
    gagal "Kuncinya belum bisa dipakai. Dibalikkan seperti semula"
  fi
  bilang "Notifikasi ke layar HP terpasang. Berkas kuncinya di komputermu sebaiknya langsung dihapus"
}
notif_copot() {
  butuh_rahasia
  local kini
  kini=$(versi_kini)
  [ -n "$(nilai PUSH_ACCOUNT)" ] || gagal "Notifikasi ke layar HP tidak terpasang"
  kunci
  tulis PUSH_ACCOUNT ""
  nyalakan "$kini" || gagal "Belum bisa menyala. Lihat: ./bantu.sh log"
  bilang "Dicopot. Kabarnya tetap ada di dalam aplikasi. Kuncinya di Google sebaiknya ikut dihapus"
}

email_pasang() {
  butuh_rahasia
  local kini kunci_email
  kini=$(versi_kini)
  [ -n "$kini" ] || gagal "Belum ada yang terpasang"
  read -rsp "Tempel kunci pengirim email dari Resend, lalu Enter: " kunci_email || true
  echo
  [[ "$kunci_email" =~ ^[A-Za-z0-9_-]{20,200}$ ]] || gagal "Kuncinya kosong atau ada huruf asing. Tidak ada yang diubah"
  kunci
  tulis SMTP_HOST smtp.resend.com:465
  tulis SMTP_USER resend
  tulis SMTP_PASSWORD "$kunci_email"
  tulis MAIL_FROM "\"BantuUMKM <kode@$(nilai DOMAIN)>\""
  tulis EMAIL_PROVIDER smtp
  if ! nyalakan "$kini"; then
    tulis EMAIL_PROVIDER ""
    tulis SMTP_PASSWORD ""
    nyalakan "$kini" || true
    gagal "Server tidak mau menyala dengan isian itu. Dibalikkan seperti semula"
  fi
  bilang "Pengirim email terpasang. Selama Resend menolak kuncinya, kode lewat email tidak ditawarkan ke pelanggan"
}

email_copot() {
  butuh_rahasia
  local kini
  kini=$(versi_kini)
  [ -n "$(nilai EMAIL_PROVIDER)" ] || gagal "Pengirim email tidak terpasang"
  kunci
  tulis EMAIL_PROVIDER ""
  tulis SMTP_PASSWORD ""
  nyalakan "$kini" || gagal "Belum bisa menyala. Lihat: ./bantu.sh log"
  bilang "Pengirim email dicopot. Kuncinya di Resend sebaiknya ikut dicabut"
}

# Nyala menurut Docker belum tentu bisa dibuka orang, jadi dicek lagi dari pintu depan.
periksa() {
  butuh_rahasia
  local d salah=0 kode dalam=()
  d=$(nilai DOMAIN)
  # Di server bersama diperiksa lewat pintunya, sebagai pengunjung biasa. Jadi bisa dicek sebelum domainnya diarahkan.
  if berbagi; then dalam=(--unix-socket "$PINTU/situs.sock" -H "X-Forwarded-For: 192.0.2.1"); fi
  tujuan() { if berbagi; then echo "http${1#https}"; else echo "$1"; fi; }
  cek() { # nama, alamat, jawaban yang benar
    kode=$(curl -s -o /dev/null -m 15 -w '%{http_code}' ${BANTU_CURL:-} "${dalam[@]}" "$(tujuan "$2")" || true)
    if [[ " $3 " == *" $kode "* ]]; then echo "  beres  $1"; else echo "  SALAH  $1 (dijawab $kode)"; salah=1; fi
  }
  # Diputus pagar beda dari server mati, alamat salah, atau sertifikat belum ada. Yang tiga itu tidak dihitung tertutup.
  tertutup() {
    local sebab=0
    kode=$(curl -s -o /dev/null -m 15 -w '%{http_code}' ${BANTU_CURL:-} "${dalam[@]}" "$(tujuan "$2")") || sebab=$?
    case $kode:$sebab in 000:52 | 000:56 | 000:92 | 000:16) echo "  beres  $1 tertutup buat umum" ;; *) echo "  SALAH  $1 (dijawab $kode, curl $sebab)"; salah=1 ;; esac
  }
  if [ "$(nilai LINGKUNGAN)" = produksi ]; then
    cek "situs" "https://$d/" "200"
    cek "dashboard" "https://app.$d/masuk" "200"
    cek "usaha contoh" "https://app.$d/contoh?buka=warung" "302"
    cek "API dan database" "https://api.$d/readyz" "204"
    cek "daftar harga" "https://api.$d/v1/config" "200"
    if [ -n "$(nilai TOKO_DOMAIN)" ]; then
      cek "alamat toko" "https://toko-tidak-ada.$d/" "200"
      cek "alamat toko yang lama dialihkan" "https://$d/toko/toko-tidak-ada" "302"
    fi
  else
    # Server sendiri bukan alamat tim, jadi percobaan memang harus menolaknya.
    tertutup "situs percobaan" "https://$d/"
    tertutup "API percobaan" "https://api.$d/readyz"
    cek "kabar bayar bisa masuk" "https://api.$d/v1/webhooks/payments/tidak-ada" "404 405"
  fi
  if [ "$(nilai ALAMAT_TIM)" = "$SEMUA_ALAMAT" ]; then
    cek "admin, terbuka dari mana saja" "https://admin.$d/masuk" "200"
    cek "API admin" "https://api-admin.$d/readyz" "204"
  else
    tertutup "admin" "https://admin.$d/"
    tertutup "API admin" "https://api-admin.$d/readyz"
  fi
  if ss -Hltn | awk '{print $4}' | grep -E ':(5432|8080|8081|3000)$' | grep -qv '^127\.'; then echo "  SALAH  ada layanan dalam yang terbuka ke luar"; salah=1; else echo "  beres  database dan layanan dalam tidak terbuka"; fi
  return $salah
}

cadangkan() { VERSI=$(versi_kini) kerja backup; }

# Alamat sendiri tiap toko, nama.domain. Sertifikat bintangnya diurus depan.sh dulu.
toko_alamat() { # domainnya, atau kosong buat balik ke domain/toko/nama
  butuh_rahasia
  local kini lama
  kini=$(versi_kini); lama=$(nilai TOKO_DOMAIN)
  [ -n "$kini" ] || gagal "Belum ada yang terpasang"
  [ -z "$1" ] || berbagi || gagal "Alamat toko baru didukung di server bersama"
  kunci
  tulis TOKO_DOMAIN "$1"
  if nyalakan "$kini" && sabar; then return 0; fi
  tulis TOKO_DOMAIN "$lama"
  nyalakan "$kini" || true
  gagal "Tidak sehat. Dibalikkan seperti sebelumnya"
}

pasang() {
  butuh_rahasia
  kunci
  local lama baru
  lama=$(versi_kini)
  [ -z "$(git status --porcelain)" ] || gagal "Ada berkas yang diubah di server. Yang dipasang harus sama persis dengan yang di Git"
  baru=$(git rev-parse --short=12 HEAD)
  local s
  if berbagi; then
    # Membuat kemasan di sini bisa mengganggu proyek lain, jadi harus sudah dimuat dari hasil GitHub.
    for s in $KEMASAN; do docker image inspect "bantu-$s:$baru" > /dev/null 2>&1 || gagal "Kemasan versi $baru belum dimuat ke server"; done
  else
    [ -n "$lama" ] || pintu_kosong
    bilang "Bikin versi $baru"
    # Satu per satu, supaya memori server kecil tidak habis.
    for s in $KEMASAN; do VERSI=$baru dc build "$s"; done
  fi
  if wa; then siap_wa "$baru"; fi
  VERSI=$baru dc up -d --wait db
  if [ -n "$lama" ]; then bilang "Cadangkan data dulu"; cadangkan || gagal "Cadangannya tidak jadi. Tidak ada yang diubah"; fi
  bilang "Siapkan database"
  VERSI=$baru kerja setup || gagal "Database belum siap. Yang lama tetap jalan"
  VERSI=$baru kerja migrate || gagal "Migrasi berhenti di tengah. Yang lama tetap jalan. Jangan diulang sebelum sebabnya ketemu"
  bilang "Nyalakan"
  if ! nyalakan "$baru" || ! { bilang "Periksa dari luar"; sabar; }; then
    [ -n "$lama" ] || gagal "Belum bisa menyala. Lihat: ./bantu.sh log"
    bilang "Tidak sehat, balik ke $lama"
    nyalakan "$lama" || gagal "Versi $lama juga tidak mau menyala. Lihat: ./bantu.sh log"
    gagal "Versi $baru dibatalkan, yang jalan sekarang $lama"
  fi
  [ "$baru" = "$lama" ] || echo "$baru" >> "$RIWAYAT"
  buang_lama
  bilang "Versi $baru jalan"
}

# Tiga versi terakhir disimpan supaya bisa balik. Sisanya dibuang biar disk tidak penuh.
buang_lama() {
  local s v simpan
  simpan=$(tail -n 3 "$RIWAYAT")
  for s in $KEMASAN; do
    for v in $(docker image ls --format '{{.Tag}}' "bantu-$s"); do
      grep -qx -- "$v" <<< "$simpan" || docker image rm "bantu-$s:$v" > /dev/null 2>&1 || true
    done
  done
}

# Sertifikat pertama kali butuh beberapa detik.
sabar() {
  local n
  for n in 1 2 3 4 5 6; do
    if periksa; then return 0; fi
    [ "$n" = 6 ] || { echo "  dicoba lagi sebentar"; sleep "${BANTU_JEDA:-10}"; }
  done
  return 1
}

# Dipakai kalau alamat internet tim berubah dan admin jadi tidak bisa dibuka.
alamat_tim() {
  [ $# -ge 1 ] || gagal "Pakai: ./bantu.sh alamat-tim <alamat> [alamat lain], atau alamat-tim semua"
  butuh_berkas
  [ "$*" != semua ] || set -- $SEMUA_ALAMAT
  cek_tim "$*"
  kunci
  sed -i "s#^ALAMAT_TIM=.*#ALAMAT_TIM=$*#" "$RAHASIA"
  butuh_rahasia
  [ -z "$(versi_kini)" ] || VERSI=$(versi_kini) dc up -d --no-deps caddy
  if [ "$*" = "$SEMUA_ALAMAT" ]; then bilang "Admin sekarang bisa dibuka dari mana saja. Penjaganya kata sandi dan autentikator"; else bilang "Admin sekarang cuma bisa dibuka dari $*"; fi
}

# Simulasi bayar, pendaftaran, Saldo, dan poster. Dimatikan dengan mengosongkan MASA_UJI, lalu pasang.
masa_uji() {
  butuh_rahasia
  local kini
  kini=$(versi_kini)
  [ -n "$kini" ] || gagal "Belum ada yang terpasang"
  [ -z "$(nilai PAYMENT_PROVIDER)" ] || gagal "Penyedia bayar asli sudah terpasang, jadi masa uji tidak bisa dinyalakan"
  kunci
  if grep -q '^MASA_UJI=' "$RAHASIA"; then sed -i 's/^MASA_UJI=.*/MASA_UJI=ya/' "$RAHASIA"; else echo 'MASA_UJI=ya' >> "$RAHASIA"; fi
  nyalakan "$kini" || gagal "Belum bisa menyala. Lihat: ./bantu.sh log"
  VERSI=$kini dc run --rm --no-deps -T api-admin admin masa-uji
  bilang "Masa uji nyala"
}

# Bawaannya cuma menghitung. Menghapus baru jalan kalau HAPUS ditulis, lalu jumlahnya diketik ulang orangnya.
masa_uji_tutup() {
  [ $# = 0 ] || [ "$*" = HAPUS ] || gagal "Pakai: ./bantu.sh masa-uji-tutup, atau ./bantu.sh masa-uji-tutup HAPUS"
  butuh_rahasia
  local kini isi hitungan berkas yakin
  kini=$(versi_kini)
  [ -n "$kini" ] || gagal "Belum ada yang terpasang"
  [ "$(nilai MASA_UJI)" = ya ] && [ -z "$(nilai PAYMENT_PROVIDER)" ] || gagal "Server ini tidak di masa uji. Tidak ada yang dihapus"
  export VERSI=$kini
  if [ $# = 0 ]; then
    kerja setup setup tutup-uji || gagal "Belum bisa dihitung"
    echo "Belum ada yang dihapus. Yang disimpan: isian tim, harga, tulisan, artikel, dan pengaturan."
    echo "Kalau sudah yakin: ./bantu.sh masa-uji-tutup HAPUS"
    return
  fi
  kunci
  bilang "Berhentikan layanan dulu, supaya tidak ada yang masuk di tengahnya"
  dc stop api api-admin || { nyalakan "$kini" || true; gagal "Layanannya tidak mau berhenti. Tidak ada yang dihapus"; }
  batal() { nyalakan "$kini" || true; gagal "$1"; }
  isi=$(kerja setup setup tutup-uji) || batal "Belum bisa dihitung. Tidak ada yang dihapus"
  echo "$isi"
  hitungan=$(sed -n 's/^HITUNGAN \([0-9]*-[0-9]*-[0-9]*\)$/\1/p' <<< "$isi")
  [ -n "$hitungan" ] || batal "Hitungannya tidak terbaca. Tidak ada yang dihapus"
  bilang "Cadangkan, lalu baca ulang cadangannya"
  cadangkan || batal "Cadangannya tidak jadi. Tidak ada yang dihapus"
  berkas=$(kerja --entrypoint ls restore -t /cadangan | grep -E '^[A-Za-z0-9._-]+\.btb$' | head -n 1) || true
  [ -n "$berkas" ] && kerja restore backup cek "/cadangan/$berkas" || batal "Cadangannya tidak bisa dibaca ulang. Tidak ada yang dihapus"
  echo "Semua usaha dan akun di atas akan hilang. Kalau salah, bisa balik lewat: ./bantu.sh pulihkan $berkas"
  read -r -p "Ketik HAPUS ${hitungan%%-*} USAHA buat lanjut: " yakin || true
  [ "$yakin" = "HAPUS ${hitungan%%-*} USAHA" ] || batal "Dibatalkan. Tidak ada yang dihapus"
  kerja setup setup tutup-uji "$hitungan" || batal "Tidak ada yang dihapus"
  sed -i 's/^MASA_UJI=.*/MASA_UJI=/' "$RAHASIA"
  nyalakan "$kini" || gagal "Datanya sudah dikosongkan, tapi belum bisa menyala. Lihat: ./bantu.sh log"
  VERSI=$kini dc run --rm --no-deps -T api-admin admin masa-uji-selesai || gagal "Datanya sudah dikosongkan, tapi poster dan Saldo belum dimatikan. Matikan lewat admin"
  bilang "Masa uji ditutup. Pendaftaran masih mengikuti pengaturan di admin, dan pembayaran tutup sampai penyedia aslinya dipasang"
}

kembali() {
  butuh_rahasia
  kunci
  local kini ke
  kini=$(versi_kini)
  ke=${1:-$(versi_lalu)}
  [ -n "$ke" ] && [ "$ke" != "$kini" ] || gagal "Tidak ada versi sebelumnya"
  grep -qx -- "$ke" "$RIWAYAT" || gagal "Versi $ke belum pernah jalan di sini"
  local s
  for s in $KEMASAN; do docker image inspect "bantu-$s:$ke" > /dev/null 2>&1 || gagal "Kemasan versi $ke sudah tidak ada"; done
  bilang "Balik dari $kini ke $ke. Databasenya tetap, tidak ikut mundur"
  if ! nyalakan "$ke"; then nyalakan "$kini" || true; gagal "Versi $ke tidak mau menyala"; fi
  echo "$ke" >> "$RIWAYAT"
  bilang "Versi $ke jalan"
}

pulihkan() {
  [ $# = 1 ] && [[ $1 =~ ^[A-Za-z0-9._-]+\.btb$ ]] || gagal "Pakai: ./bantu.sh pulihkan <nama berkas>. Daftarnya: ./bantu.sh daftar-cadangan"
  butuh_rahasia
  kunci
  local kini lama baru
  kini=$(versi_kini)
  [ -n "$kini" ] || gagal "Pasang dulu, baru bisa memulihkan"
  lama=$(nilai NAMA_DB)
  baru=bantuumkm_$(date -u +%Y%m%d%H%M%S)
  export VERSI=$kini
  bilang "Periksa cadangannya"
  kerja restore backup cek "/cadangan/$1" || gagal "Cadangannya rusak atau kuncinya bukan yang ini"
  echo "Semua yang dicatat sesudah cadangan itu dibuat tidak akan ikut. Data yang sekarang tetap disimpan di database $lama."
  local yakin
  read -r -p "Ketik PULIHKAN buat lanjut: " yakin
  [ "$yakin" = PULIHKAN ] || gagal "Dibatalkan. Tidak ada yang berubah"
  bilang "Pulihkan ke database baru"
  NAMA_DB=$baru kerja setup || gagal "Database baru belum siap. Yang lama tidak disentuh"
  NAMA_DB=$baru kerja migrate || gagal "Migrasinya berhenti. Yang lama tidak disentuh"
  NAMA_DB=$baru kerja restore backup pulihkan "/cadangan/$1" || gagal "Belum pulih. Yang lama tidak disentuh dan masih jalan"
  bilang "Pindahkan layanan ke database yang pulih"
  sed -i "s/^NAMA_DB=.*/NAMA_DB=$baru/" "$RAHASIA"
  if ! nyalakan "$kini"; then
    sed -i "s/^NAMA_DB=.*/NAMA_DB=$lama/" "$RAHASIA"
    nyalakan "$kini" || true
    gagal "Tidak mau menyala dengan data yang pulih. Dibalikkan ke data sebelumnya"
  fi
  bilang "Beres. Yang dipakai sekarang $baru, data sebelumnya ada di $lama"
}

case ${1:-} in
  siapkan) shift; siapkan "$@" ;;
  pasang) pasang ;;
  periksa) periksa ;;
  kembali) shift; kembali "$@" ;;
  alamat-tim) shift; alamat_tim "$@" ;;
  toko-pasang) butuh_berkas; toko_alamat "$(nilai DOMAIN)"; bilang "Toko sekarang dibuka di nama.$(nilai DOMAIN)" ;;
  toko-copot) toko_alamat ""; bilang "Toko balik ke $(nilai DOMAIN)/toko/nama" ;;
  masa-uji) masa_uji ;;
  masa-uji-tutup) shift; masa_uji_tutup "$@" ;;
  wa-pasang) wa_pasang ;;
  wa-copot) wa_copot ;;
  email-pasang) email_pasang ;;
  email-copot) email_copot ;;
  cadangkan) butuh_rahasia; [ -n "$(versi_kini)" ] || gagal "Belum ada yang terpasang"; cadangkan ;;
  daftar-cadangan) butuh_rahasia; VERSI=$(versi_kini) kerja --entrypoint ls restore -lh /cadangan ;;
  cadangan-pasang) cadangan_pasang ;;
  cadangan-copot) cadangan_copot ;;
  foto-pasang) foto_pasang ;;
  notif-pasang) notif_pasang ;;
  notif-copot) notif_copot ;;
  foto-copot) shift; foto_copot "$@" ;;
  cadangan-luar) butuh_rahasia; VERSI=$(versi_kini) luar backup daftar-luar ;;
  cadangan-ambil) shift; [ $# = 1 ] && [[ $1 =~ ^[A-Za-z0-9._-]+\.btb$ ]] || gagal "Pakai: ./bantu.sh cadangan-ambil <nama berkas>. Daftarnya: ./bantu.sh cadangan-luar"; butuh_rahasia; VERSI=$(versi_kini) luar backup ambil "$1" ;;
  pulihkan) shift; pulihkan "$@" ;;
  admin-pertama) shift; [ $# -ge 2 ] || gagal "Pakai: ./bantu.sh admin-pertama <email> <nama>"; butuh_rahasia; VERSI=$(versi_kini) dc run --rm --no-deps -T api-admin admin buat "$@" ;;
  status) butuh_rahasia; echo "Versi: $(versi_kini)"; VERSI=$(versi_kini) dc ps ;;
  log) shift; butuh_rahasia; VERSI=$(versi_kini | grep . || git rev-parse --short=12 HEAD) dc logs --tail 200 "$@" ;;
  *)
    cat <<'DAFTAR'
Pakai: ./bantu.sh <perintah>
  siapkan <percobaan|produksi> <domain> [berbagi]
                                          bikin rahasia, sekali di awal
  pasang                                  pasang atau perbarui dari Git
  periksa                                 cek dari pintu depan
  kembali [versi]                         balik ke versi sebelumnya
  alamat-tim <alamat>|semua               ganti siapa yang bisa membuka admin
  cadangkan                               bikin cadangan sekarang
  daftar-cadangan                         lihat cadangan di server
  cadangan-pasang, cadangan-copot         simpan cadangan di luar server juga (R2)
  cadangan-luar                           lihat cadangan yang ada di luar server
  cadangan-ambil <berkas>                 ambil dari luar server, lalu bisa dipulihkan
  foto-pasang, foto-copot                 simpan foto absen dan toko di R2
  notif-pasang, notif-copot               kabar ke layar HP lewat Google
  pulihkan <berkas>                       pulihkan ke database baru
  admin-pertama <email> <nama>            tautan buat Admin Utama pertama
  masa-uji                                simulasi bayar, pendaftaran dibuka, dan poster masa uji
  masa-uji-tutup [HAPUS]                  hitung data percobaan, atau hapus semuanya
  toko-pasang, toko-copot                 alamat sendiri tiap toko, nama.domain
  wa-pasang, wa-copot                     penghubung WA buat kode lupa kata sandi
  email-pasang, email-copot               pengirim kode lewat email
  status, log [layanan]                   lihat keadaannya
DAFTAR
    ;;
esac
