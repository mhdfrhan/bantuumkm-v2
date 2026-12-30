#!/usr/bin/env bash
# Menguji urutan bantu.sh dengan docker dan curl tiruan. Pemasangan sungguhannya diuji di .github/workflows/pasang.yml.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
# Tanpa isian semua bagian jalan bersamaan. Isi nomornya buat menjalankan satu bagian saja.
if [ $# = 0 ]; then
  H=$(mktemp -d); trap 'rm -rf "$H"' EXIT
  for n in 1 2 3 4 5 6 7 8; do (bash ./uji-bantu.sh $n > "$H/$n" 2>&1; echo $? > "$H/$n.kode") & done
  wait
  cat "$H"/[1-8]
  [ "$(cat "$H"/*.kode | tr -d '\n')" = 00000000 ]
  exit
fi
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/bin"; export BANTU_JEDA=0 T
lolos=0; salah=0
cek() { if [ "$2" = "$3" ]; then lolos=$((lolos+1)); else salah=$((salah+1)); echo "SALAH $1: dapat '$2', harusnya '$3'"; fi; }
ada() { if grep -q -- "$2" <<< "$3"; then lolos=$((lolos+1)); else salah=$((salah+1)); echo "SALAH $1: tidak ada '$2' di: $3"; fi; }

tiru() { printf '#!/usr/bin/env bash\n%s\n' "$2" > "$T/bin/$1"; chmod +x "$T/bin/$1"; }
# Mencatat tiap panggilan, dan gagal kalau panggilannya cocok dengan $T/rusak.
tiru docker 'echo "${VERSI:-}|${NAMA_DB:-}|$*" >> "$T/log"; if [ -s "$T/rusak" ] && grep -qE -f "$T/rusak" <<< "${VERSI:-}|${NAMA_DB:-}|$*"; then exit 1; fi; exit 0'
tiru git 'case $1 in status) cat "$T/kotor" 2>/dev/null ;; rev-parse) cat "$T/versi" ;; esac; exit 0'
tiru flock '[ ! -e "$T/dikunci" ]'
tiru ss 'cat "$T/port" 2>/dev/null; exit 0'
tiru stat 'cat "$T/izin"'
tiru curl 'u=${!#}; if [ -e "$T/curl-mati" ]; then printf 000; exit 7; fi
case $u in http*://admin.*|http*://api-admin.*) if [ -e "$T/admin-buka" ]; then case $u in *readyz) printf 204 ;; *) printf 200 ;; esac; else printf 000; exit 52; fi ;; *webhooks*) printf 405 ;;
 *percobaan*) printf 000; exit 92 ;; */toko/*) printf 302 ;; *readyz) printf 204 ;; *buka=*) printf 302 ;; *) printf 200 ;; esac'
export PATH="$T/bin:$PATH"
mulai() { rm -rf "$T/rumah" "$T/log" "$T/rusak" "$T/kotor" "$T/port" "$T/curl-mati" "$T/admin-buka" "$T/dikunci"; : > "$T/log"; echo 600 > "$T/izin"; echo aaa111 > "$T/versi"; export BANTU_RUMAH=$T/rumah; }
b() { keluar=$(bash ./bantu.sh "$@" 2>&1 < "${MASUK:-/dev/null}"); kode=$?; }
isi() { sed -n "s/^$1=//p" "$T/rumah/rahasia.env"; }
siap() { mulai; b siapkan "${1:-produksi}" "${2:-contoh.id}"; sed -i 's/^ALAMAT_TIM=.*/ALAMAT_TIM=203.0.113.7/' "$T/rumah/rahasia.env"; }

bagian1() { # Rahasia
siap; cek "siapkan" "$kode" 0
for k in SANDI_DB_PENGELOLA SANDI_DB_MIGRASI SANDI_DB_APP SANDI_DB_ADMIN SANDI_DB_CADANGAN; do cek "panjang $k" "$(isi $k | tr -d '\n' | wc -c | tr -d ' ')" 64; done
cek "semua sandi beda" "$(grep -E '^SANDI_DB' "$T/rumah/rahasia.env" | cut -d= -f2 | sort -u | wc -l | tr -d ' ')" 5
cek "SECRET_KEY 32 byte" "$(isi SECRET_KEY | base64 -d | wc -c | tr -d ' ')" 32
cek "BACKUP_KEY 32 byte" "$(isi BACKUP_KEY | base64 -d | wc -c | tr -d ' ')" 32
if [ "$(isi SECRET_KEY)" = "$(isi BACKUP_KEY)" ]; then cek "kunci beda" sama beda; fi
for k in SECRET_KEY BACKUP_KEY SANDI_DB_APP; do if grep -qF -- "$(isi $k)" <<< "$keluar"; then cek "$k tidak tampil" tampil diam; else lolos=$((lolos+1)); fi; done
sebelum=$(cat "$T/rumah/rahasia.env"); b siapkan produksi contoh.id; cek "tidak menimpa" "$kode" 1; cek "isinya tetap" "$(cat "$T/rumah/rahasia.env")" "$sebelum"

}
bagian2() { # Alamat
for x in "produksi percobaan.contoh.id" "percobaan contoh.id" "percobaan bukanpercobaan.id" "lain contoh.id" "produksi https://contoh.id" "produksi contoh" 'produksi a;b.id'; do mulai; b siapkan $x; cek "ditolak: $x" "$kode" 1; [ ! -e "$T/rumah/rahasia.env" ] || cek "tidak bikin berkas: $x" ada kosong; done
siap; echo 644 > "$T/izin"; b pasang; cek "berkas terbuka ditolak" "$kode" 1; cek "docker belum disentuh" "$(cat "$T/log")" ""
for x in 0.0.0.0/0 private_ranges "203.0.113.7 0.0.0.0/0"; do siap; sed -i "s#^ALAMAT_TIM=.*#ALAMAT_TIM=$x#" "$T/rumah/rahasia.env"; b pasang; cek "pagar terbuka ditolak: $x" "$kode" 1; done
siap; sed -i 's/^ALAMAT_TIM=.*/ALAMAT_TIM=/' "$T/rumah/rahasia.env"; b pasang; cek "tanpa alamat tim" "$kode" 1
siap; sed -i 's/^SERTIFIKAT=.*/SERTIFIKAT=internal/' "$T/rumah/rahasia.env"; b pasang; cek "sertifikat uji di produksi" "$kode" 1

}
bagian3() { # Pasang pertama, perbarui, lalu gagal di tiap langkah
siap; b pasang; cek "pasang pertama" "$kode" 0; cek "versi tercatat" "$(cat "$T/rumah/versi.txt")" aaa111
cek "pertama tanpa cadangan" "$(grep -c 'run.*backup' "$T/log")" 0
echo bbb222 > "$T/versi"; : > "$T/log"; b pasang; cek "perbarui" "$kode" 0; cek "versi baru" "$(tail -n1 "$T/rumah/versi.txt")" bbb222
urut=$(grep -oE 'build api|run .*-T (backup|setup|migrate)|up -d --wait --wait-timeout' "$T/log" | sed -E 's/run .*-T //; s/up -d.*/nyala/; s/build api/build/' | tr '\n' ' ')
cek "urutannya" "$urut" "build backup setup migrate nyala "
ada "cadangan memakai versi lama" '^aaa111|.*backup' "$(cat "$T/log")"

# Gagal di tiap langkah
langkah() { siap; b pasang; echo bbb222 > "$T/versi"; echo "$1" > "$T/rusak"; : > "$T/log"; b pasang; cek "gagal: $1" "$kode" 1; cek "tetap versi lama: $1" "$(tail -n1 "$T/rumah/versi.txt")" aaa111; }
langkah 'run .*backup'; cek "cadangan gagal, migrasi tidak jalan" "$(grep -c 'migrate' "$T/log")" 0
langkah 'run .*setup$'; cek "setup gagal, tidak dinyalakan" "$(grep -c 'wait-timeout' "$T/log")" 0
langkah 'run .*migrate$'; cek "migrasi gagal, tidak dinyalakan" "$(grep -c 'wait-timeout' "$T/log")" 0
langkah '^bbb222.*wait-timeout'; cek "balik sendiri" "$(grep 'wait-timeout' "$T/log" | tail -n1 | cut -d'|' -f1)" aaa111
}
bagian4() { # Yang ketahuan dari luar
siap; b pasang; echo bbb222 > "$T/versi"; touch "$T/admin-buka"; b pasang; cek "admin terbuka dibatalkan" "$(tail -n1 "$T/rumah/versi.txt")" aaa111
siap; b pasang; touch "$T/curl-mati"; b periksa; cek "server mati bukan tertutup" "$kode" 1
siap; b pasang; echo 'LISTEN 0 1 0.0.0.0:5432 0.0.0.0:*' | cut -d' ' -f1-5 > "$T/port"; b periksa; cek "database terbuka ketahuan" "$kode" 1
siap; echo ' M x' > "$T/kotor"; b pasang; cek "berkas diubah di server" "$kode" 1
siap; echo 'LISTEN 0 1 0.0.0.0:443 0.0.0.0:* users:nginx' > "$T/port"; b pasang; cek "port sudah dipakai" "$kode" 1; ada "nama pemakainya" nginx "$keluar"; cek "belum bikin apa pun" "$(grep -c build "$T/log")" 0
siap; touch "$T/dikunci"; b pasang; cek "dua pemasangan" "$kode" 1

# Percobaan
siap percobaan percobaan.contoh.id; b pasang; cek "percobaan" "$kode" 0

# Balik versi
siap; b pasang; b kembali; cek "belum ada yang lama" "$kode" 1; echo bbb222 > "$T/versi"; b pasang; b kembali; cek "kembali" "$kode" 0; cek "jadi versi lama" "$(tail -n1 "$T/rumah/versi.txt")" aaa111
b kembali ccc333; cek "versi asing" "$kode" 1

}
bagian5() { # Pulihkan
siap; b pasang; : > "$T/log"; b pulihkan ../rahasia.btb; cek "nama berkas nakal" "$kode" 1; cek "docker belum disentuh" "$(cat "$T/log")" ""
MASUK=/dev/null b pulihkan a.btb; cek "tanpa ketik PULIHKAN" "$kode" 1; cek "database tetap" "$(isi NAMA_DB)" bantuumkm
echo PULIHKAN > "$T/ya"
}
bagian6() { # Pulihkan gagal di tiap langkah
echo PULIHKAN > "$T/ya"
for r in 'restore backup cek' 'run .*setup$' 'run .*migrate$' 'backup pulihkan' '^aaa111\|\|.*wait-timeout'; do
  siap; b pasang; echo "$r" > "$T/rusak"; MASUK=$T/ya b pulihkan a.btb; cek "pulihkan gagal: $r" "$kode" 1; cek "database tetap: $r" "$(isi NAMA_DB)" bantuumkm; done
}
bagian5b() {
siap; b pasang; : > "$T/log"; MASUK=$T/ya b pulihkan a.btb; cek "pulihkan" "$kode" 0; ada "pindah database" '^bantuumkm_[0-9]\{14\}$' "$(isi NAMA_DB)"
ada "ke database baru" 'bantuumkm_[0-9]*|.*backup pulihkan /cadangan/a.btb' "$(cat "$T/log")"
cek "tidak menghapus apa pun" "$(grep -ciE 'drop|volume rm|down' "$T/log")" 0

}
bagian8() { # Menutup masa uji
tiru docker 'echo "${VERSI:-}|${NAMA_DB:-}|$*" >> "$T/log"; if [ -s "$T/rusak" ] && grep -qE -f "$T/rusak" <<< "$*"; then exit 1; fi
case "$*" in *"ls restore -t"*) printf "baru.btb\nlama.btb\n" ;; *"setup tutup-uji") printf "Data percobaan: 3 usaha\nHITUNGAN 3-4-50\n" ;; esac; exit 0'
siap; b pasang; b masa-uji; cp -r "$T/rumah" "$T/awal"
uji() { rm -rf "$T/rumah" "$T/rusak"; cp -r "$T/awal" "$T/rumah"; : > "$T/log"; }
hapus() { grep -c 'tutup-uji 3-4-50' "$T/log"; }
echo 'HAPUS 3 USAHA' > "$T/ya"; echo 'HAPUS 4 USAHA' > "$T/salah"
siap; b pasang; : > "$T/log"; MASUK=$T/ya b masa-uji-tutup HAPUS; cek "bukan masa uji" "$kode $(cat "$T/log")" "1 "
uji; sed -i 's/^PAYMENT_PROVIDER=.*/PAYMENT_PROVIDER=midtrans/' "$T/rumah/rahasia.env"; MASUK=$T/ya b masa-uji-tutup HAPUS; cek "penyedia asli" "$kode $(cat "$T/log")" "1 "
uji; b masa-uji-tutup; cek "cuma menghitung" "$kode $(hapus)" "0 0"; cek "layanan tidak dimatikan" "$(grep -c ' stop ' "$T/log")" 0; cek "masih masa uji" "$(isi MASA_UJI)" ya
uji; b masa-uji-tutup hapus; cek "perintah salah ketik" "$kode $(cat "$T/log")" "1 "
for x in /dev/null "$T/salah"; do uji; MASUK=$x b masa-uji-tutup HAPUS; cek "tanpa ketikan yang pas" "$kode $(hapus) $(isi MASA_UJI)" "1 0 ya"; ada "dinyalakan lagi" 'wait-timeout' "$(tail -n1 "$T/log")"; done
for r in ' stop ' 'setup tutup-uji$' ' -T backup$' 'ls restore' 'restore backup cek'; do uji; echo "$r" > "$T/rusak"; MASUK=$T/ya b masa-uji-tutup HAPUS; cek "gagal sebelum hapus: $r" "$kode $(hapus) $(isi MASA_UJI)" "1 0 ya"; ada "nyala lagi: $r" 'wait-timeout' "$(tail -n1 "$T/log")"; done
uji; echo 'tutup-uji 3-4-50' > "$T/rusak"; MASUK=$T/ya b masa-uji-tutup HAPUS; cek "ditolak databasenya" "$kode $(isi MASA_UJI)" "1 ya"; ada "nyala lagi sesudah ditolak" 'wait-timeout' "$(tail -n1 "$T/log")"
uji; MASUK=$T/ya b masa-uji-tutup HAPUS; cek "ditutup" "$kode $(hapus) $(isi MASA_UJI)" "0 1 "; ada "cadangan yang dibaca ulang" 'backup cek /cadangan/baru.btb' "$(cat "$T/log")"
urut=$(grep -oE ' stop api|-T backup$|backup cek|tutup-uji 3-4-50|wait-timeout|masa-uji-selesai' "$T/log" | tr -s ' \n' ' '); cek "urutannya" "$urut" " stop api -T backup backup cek tutup-uji 3-4-50 wait-timeout masa-uji-selesai "
}
bagian7() { # Server bersama, dan siapa yang boleh membuka admin
siap; cek "sendiri tidak berbagi" "$(isi BERBAGI)" ""
mulai; b siapkan produksi contoh.id berbagi; cek "siapkan berbagi" "$kode" 0; cek "tercatat berbagi" "$(isi BERBAGI)" ya
b alamat-tim 203.0.113.7; cek "alamat tim" "$(isi ALAMAT_TIM)" 203.0.113.7
echo 'LISTEN 0 1 0.0.0.0:443 0.0.0.0:* users:caddy' > "$T/port"; b pasang; cek "port 443 milik Caddy bersama" "$kode" 0
cek "tidak membuat kemasan di server" "$(grep -c ' build ' "$T/log")" 0; ada "memakai susunan bersama" 'compose.berbagi.yaml' "$(cat "$T/log")"
echo bbb222 > "$T/versi"; echo 'image inspect' > "$T/rusak"; : > "$T/log"; b pasang; cek "kemasan belum dimuat" "$kode" 1; cek "database belum disentuh" "$(grep -c 'run\|up -d' "$T/log")" 0
mulai; b siapkan produksi contoh.id asal; cek "pilihan asing" "$kode" 1
siap; for x in 0.0.0.0/0 10.0.0.0/8 ::/0 2001:db8::/32 private_ranges 'x;reboot' '1.2.3.4#e'; do b alamat-tim "$x"; cek "alamat tim ditolak: $x" "$kode" 1; cek "tetap yang lama: $x" "$(isi ALAMAT_TIM)" 203.0.113.7; done
b alamat-tim 203.0.113.8 2001:db8:1::/64; cek "dua alamat" "$(isi ALAMAT_TIM)" "203.0.113.8 2001:db8:1::/64"; cek "izinnya tetap" "$kode" 0
# Keputusan 0033: pagarnya boleh dilepas, cuma di produksi dan cuma kalau diminta
siap; b alamat-tim semua; cek "semua alamat" "$kode" 0; cek "tersimpan" "$(isi ALAMAT_TIM)" "0.0.0.0/0 ::/0"; b periksa; cek "admin harusnya terbuka" "$kode" 1; ada "yang salah adminnya" 'SALAH  admin' "$keluar"
touch "$T/admin-buka"; b periksa; cek "admin terbuka" "$kode" 0; b pasang; cek "pasang dengan pagar lepas" "$kode" 0
b alamat-tim 203.0.113.7; cek "pagar dipasang lagi" "$(isi ALAMAT_TIM)" 203.0.113.7; b periksa; cek "admin bocor ketahuan" "$kode" 1
siap; b pasang; b toko-pasang; cek "alamat toko di server sendiri" "$kode" 1; cek "tetap mati" "$(isi TOKO_DOMAIN)" ""
siap; sed -i 's/^BERBAGI=.*/BERBAGI=ya/' "$T/rumah/rahasia.env"; b toko-pasang; cek "alamat toko sebelum dipasang" "$kode" 1; cek "belum menyala" "$(isi TOKO_DOMAIN)" ""; b pasang
echo 'up -d --wait --wait-timeout' > "$T/rusak"; b toko-pasang; cek "alamat toko tidak sehat" "$kode" 1; cek "dibalikkan" "$(isi TOKO_DOMAIN)" ""; rm "$T/rusak"
b toko-pasang; cek "alamat toko menyala" "$kode $(isi TOKO_DOMAIN)" "0 contoh.id"; ada "ikut diperiksa" 'beres  alamat toko yang lama' "$keluar"; b toko-copot; cek "alamat toko dicopot" "$kode $(isi TOKO_DOMAIN)" "0 "
siap percobaan percobaan.contoh.id; b alamat-tim semua; cek "percobaan tetap berpagar" "$kode" 1; cek "alamat percobaan tetap" "$(isi ALAMAT_TIM)" 203.0.113.7
siap; b masa-uji; cek "masa uji sebelum dipasang" "$kode" 1
b pasang; sed -i '/^MASA_UJI=/d' "$T/rumah/rahasia.env"; b masa-uji; cek "masa uji" "$kode" 0; cek "MASA_UJI terisi" "$(isi MASA_UJI)" ya; ada "perintah masa uji" 'run.*admin masa-uji' "$(cat "$T/log")"
b masa-uji; cek "masa uji diulang" "$(grep -c '^MASA_UJI=' "$T/rumah/rahasia.env")" 1; cek "izin rahasia tetap" "$kode" 0
siap; b pasang; sed -i 's/^PAYMENT_PROVIDER=.*/PAYMENT_PROVIDER=midtrans/' "$T/rumah/rahasia.env"; b masa-uji; cek "masa uji dengan penyedia asli" "$kode" 1; cek "MASA_UJI tetap kosong" "$(isi MASA_UJI)" ""
# Penghubung WA
siap; b wa-pasang; cek "wa sebelum dipasang" "$kode" 1
b pasang; cek "wa belum ikut" "$(grep -c 'profile wa' "$T/log")" 0; : > "$T/log"; b wa-pasang; cek "wa pasang" "$kode" 0; cek "alamat wa" "$(isi GOWA_URL)" http://gowa:3000
for k in GOWA_PASSWORD GOWA_WEBHOOK_SECRET; do cek "panjang $k" "$(isi $k | tr -d '\n' | wc -c | tr -d ' ')" 64; if grep -qF -- "$(isi $k)" <<< "$keluar$(cat "$T/log")"; then cek "$k tidak tampil" tampil diam; fi; done
if [ "$(isi GOWA_PASSWORD)" = "$(isi GOWA_WEBHOOK_SECRET)" ]; then cek "rahasia wa beda" sama beda; fi
sandi=$(isi GOWA_PASSWORD); b wa-pasang; cek "wa dua kali" "$kode" 1; cek "sandi wa tetap" "$(isi GOWA_PASSWORD)" "$sandi"
echo bbb222 > "$T/versi"; : > "$T/log"; b pasang; cek "perbarui dengan wa" "$kode" 0; ada "wa ikut nyala" 'profile wa up -d --wait --wait' "$(cat "$T/log")"
b wa-copot; cek "wa copot" "$kode" 0; cek "alamat wa kosong" "$(isi GOWA_URL)" ""; ada "wadahnya dibuang" 'rm -sf gowa' "$(cat "$T/log")"; cek "datanya tidak dibuang" "$(grep -c 'volume' "$T/log")" 0; b wa-copot; cek "copot dua kali" "$kode" 1
siap; b pasang; echo 'profile wa.*wait-timeout' > "$T/rusak"; b wa-pasang; cek "wa gagal" "$kode" 1; cek "wa dibalikkan" "$(isi GOWA_URL)" ""; cek "yang terakhir tanpa wa" "$(grep wait-timeout "$T/log" | tail -n1 | grep -c 'profile wa')" 0
siap; b pasang; sed -i 's#^GOWA_URL=.*#GOWA_URL=https://lain.id#' "$T/rumah/rahasia.env"; b wa-pasang; cek "alamat wa lain tidak ditimpa" "$(isi GOWA_URL)" https://lain.id
# Cadangan di luar server
siap; b pasang; AK=https://$(printf 'a%.0s' $(seq 32)).r2.cloudflarestorage.com; ID=$(printf 'i%.0s' $(seq 32)); SR=$(printf 's%.0s' $(seq 64))
r2() { printf '%s\n' "$@" > "$T/kunci"; MASUK=$T/kunci b cadangan-pasang; }
for x in "https://jahat.test ember-uji $ID $SR" "$AK/ember-uji ember-uji $ID $SR" "http${AK#https} ember-uji $ID $SR" "$AK Ember#x $ID $SR" "$AK ember-uji pendek $SR" "$AK ember-uji $ID a#b" "$AK.jahat.test ember-uji $ID $SR"; do r2 $x; cek "R2 ditolak: ${x:0:60}" "$kode" 1; cek "R2 tetap kosong" "$(isi BACKUP_R2_URL)$(isi BACKUP_R2_SECRET)" ""; done
echo 'backup cek-luar' > "$T/rusak"; r2 $AK ember-uji $ID $SR; cek "kunci R2 tidak jalan" "$kode" 1; cek "R2 dibalikkan" "$(isi BACKUP_R2_URL)$(isi BACKUP_R2_SECRET)" ""; rm "$T/rusak"
: > "$T/log"; r2 $AK ember-uji $ID $SR; cek "R2 pasang" "$kode" 0; cek "R2 tersimpan" "$(isi BACKUP_R2_URL) $(isi BACKUP_R2_BUCKET) $(isi BACKUP_R2_ID) $(isi BACKUP_R2_SECRET)" "$AK ember-uji $ID $SR"
if grep -qF -- "$SR" <<< "$keluar$(cat "$T/log")"; then cek "rahasia R2 tidak tampil" tampil diam; else lolos=$((lolos+1)); fi
b cadangan-ambil '../rahasia.env'; cek "nama berkas luar ditolak" "$kode" 1; b cadangan-ambil bantu-1.btb; ada "ambil dari luar" 'api-admin backup ambil bantu-1.btb' "$(cat "$T/log")"
b cadangan-copot; cek "R2 copot" "$kode" 0; cek "kunci R2 dibuang" "$(isi BACKUP_R2_ID)$(isi BACKUP_R2_SECRET)" ""; cek "izin tetap 600" "$(cat "$T/izin")" 600

# Foto di R2
siap; b pasang; f2() { printf '%s\n' "$@" > "$T/kunci"; MASUK=$T/kunci b foto-pasang; }; foto() { echo "$(isi FOTO_R2_URL) $(isi FOTO_R2_BUCKET) $(isi FOTO_R2_ID) $(isi FOTO_R2_SECRET)$(isi FOTO_R2_TAHAN)"; }
b foto-copot; cek "foto copot sebelum dipasang" "$kode" 1; f2 https://jahat.test ember-foto $ID $SR; cek "alamat foto asing" "$kode" 1; cek "foto tetap kosong" "$(foto)" "   "
r2 $AK ember-uji $ID $SR; f2 $AK ember-uji k$ID $SR; cek "ember foto sama dengan cadangan" "$kode" 1; f2 $AK ember-foto $ID $SR; cek "kunci foto sama dengan cadangan" "$kode" 1; cek "foto masih kosong" "$(foto)" "   "
echo 'photos cek' > "$T/rusak"; f2 $AK ember-foto k$ID $SR; cek "kunci foto tidak jalan" "$kode" 1; cek "foto dibalikkan" "$(foto)" "   "; rm "$T/rusak"
: > "$T/log"; f2 $AK ember-foto k$ID $SR; cek "foto pasang" "$kode" 0; cek "foto tersimpan" "$(foto)" "$AK ember-foto k$ID $SR"; if grep -qF -- "$SR" <<< "$keluar$(cat "$T/log")"; then cek "rahasia foto tidak tampil" tampil diam; else lolos=$((lolos+1)); fi
b cadangan-copot; r2 $AK ember-foto x$ID $SR; cek "ember cadangan sama dengan foto" "$kode" 1; cek "cadangan tetap kosong" "$(isi BACKUP_R2_URL)" ""
f2 $AK ember-lain k$ID $SR; cek "pindah ember tanpa ditarik" "$kode" 1; cek "embernya tetap" "$(isi FOTO_R2_BUCKET)" ember-foto
echo 'photos cek' > "$T/rusak"; f2 $AK ember-foto baru$ID $SR; cek "kunci baru tidak jalan" "$kode" 1; cek "kunci lama dipakai lagi" "$(isi FOTO_R2_ID)" "k$ID"; rm "$T/rusak"; f2 $AK ember-foto baru$ID $SR; cek "ganti kunci" "$(isi FOTO_R2_ID)" "baru$ID"
echo 'photos tarik' > "$T/rusak"; b foto-copot; cek "tarikan gagal" "$kode" 1; cek "R2 foto tetap terpasang" "$(foto)" "$AK ember-foto baru$ID $SR"; rm "$T/rusak"; b foto-copot asal; cek "pilihan asing" "$kode" 1
: > "$T/log"; b foto-copot; cek "foto copot" "$kode" 0; cek "kunci foto dibuang" "$(foto)" "   "; cek "ditahan, ditarik, baru dilepas" "$(grep -oE 'photos tarik|wait-timeout' "$T/log" | tr '\n' ' ')" "wait-timeout photos tarik wait-timeout "

# Notifikasi ke layar HP
siap; b notif-copot; cek "notif copot sebelum dipasang" "$kode" 1; b notif-pasang; cek "notif sebelum ada versi" "$kode" 1; b pasang
RH=kunci-rahasia-$(printf 'z%.0s' $(seq 1500)); printf '{"private_key":"%s"}\n' "$RH" > "$T/kunci"; nk() { MASUK=${1:-$T/kunci} b notif-pasang; }; KN=$(base64 -w 0 < "$T/kunci")
nk /dev/null; cek "kunci notif kosong" "$kode" 1; echo pendek > "$T/k2"; nk "$T/k2"; cek "kunci notif pendek" "$kode" 1; head -c 20000 /dev/zero > "$T/k2"; nk "$T/k2"; cek "kunci notif kebesaran" "$kode" 1; cek "notif tetap kosong" "$(isi PUSH_ACCOUNT)" ""
echo 'push cek' > "$T/rusak"; nk; cek "Google menolak kuncinya" "$kode" 1; cek "notif dibalikkan" "$(isi PUSH_ACCOUNT)" ""; rm "$T/rusak"
: > "$T/log"; nk; cek "notif pasang" "$kode" 0; cek "kunci notif utuh" "$(isi PUSH_ACCOUNT)" "$KN"; cek "diperiksa dulu, baru dinyalakan" "$(grep -oE 'push cek|wait-timeout' "$T/log" | tr '\n' ' ')" "push cek wait-timeout "
for x in "$RH" "$KN"; do if grep -qF -- "$x" <<< "$keluar$(cat "$T/log")"; then cek "kunci notif tidak tampil" tampil diam; else lolos=$((lolos+1)); fi; done
cek "kunci notif tidak jadi berkas" "$(grep -rlF -- "$RH" "$T/rumah" | wc -l | tr -d ' ')" 0; cek "izin rahasia tetap" "$(cat "$T/izin")" 600
printf '{"private_key":"lain-%s"}\n' "$RH" > "$T/k2"; echo 'wait-timeout' > "$T/rusak"; nk "$T/k2"; cek "kunci notif baru gagal menyala" "$kode" 1; cek "kunci notif lama dipakai lagi" "$(isi PUSH_ACCOUNT)" "$KN"; b notif-copot; cek "copot notif gagal menyala" "$kode" 1; rm "$T/rusak"
nk "$T/k2"; cek "ganti kunci notif" "$(isi PUSH_ACCOUNT)" "$(base64 -w 0 < "$T/k2")"; b notif-copot; cek "notif copot" "$kode" 0; cek "kunci notif dibuang" "$(isi PUSH_ACCOUNT)" ""

# Pengirim email
siap; b pasang; for x in '' pendek 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa;reboot' 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa#x'; do echo "$x" > "$T/kunci"; MASUK=$T/kunci b email-pasang; cek "kunci email ditolak: $x" "$kode" 1; cek "email tetap kosong: $x" "$(isi EMAIL_PROVIDER)$(isi SMTP_PASSWORD)" ""; done
K=$(printf 'k%.0s' $(seq 40)); echo "$K" > "$T/kunci"; : > "$T/log"; MASUK=$T/kunci b email-pasang; cek "email pasang" "$kode" 0; cek "kunci email" "$(isi SMTP_PASSWORD)" "$K"; cek "alamat pengirim email" "$(isi SMTP_HOST) $(isi SMTP_USER)" "smtp.resend.com:465 resend"; cek "pengirim email" "$(isi MAIL_FROM)" '"BantuUMKM <kode@contoh.id>"'
if grep -qF -- "$K" <<< "$keluar$(cat "$T/log")"; then cek "kunci email tidak tampil" tampil diam; fi
b email-copot; cek "email copot" "$kode" 0; cek "kunci email dibuang" "$(isi EMAIL_PROVIDER)$(isi SMTP_PASSWORD)" ""
echo 'wait-timeout' > "$T/rusak"; MASUK=$T/kunci b email-pasang; cek "email gagal" "$kode" 1; cek "email dibalikkan" "$(isi EMAIL_PROVIDER)$(isi SMTP_PASSWORD)" ""
}
case $1 in 5) bagian5; bagian5b ;; [1-8]) "bagian$1" ;; *) echo "Bagiannya 1 sampai 8"; exit 1 ;; esac
echo "bagian $1: $lolos lolos, $salah salah"; [ $salah = 0 ]
