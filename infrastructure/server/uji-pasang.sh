#!/usr/bin/env bash
# Pemasangan sungguhan dari nol dengan Docker. Cuma buat mesin kosong seperti GitHub Actions, jangan dijalankan di server yang ada isinya.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
[ "${CI:-}" = true ] || { echo "Cuma boleh di mesin uji (CI=true)"; exit 1; }
[ ! -e /etc/bantuumkm ] || { echo "Server ini sudah pernah dipasang"; exit 1; }

D=percobaan.uji.test
TIM=172.30.10.50
export BANTU_CURL=-k BANTU_JEDA=5
b() { bash ./bantu.sh "$@"; }
sama() { if [ "$2" = "$3" ]; then echo "  beres  $1"; else echo "  SALAH  $1: dapat '$2', harusnya '$3'"; exit 1; fi; }
luar() { curl -sk -o /dev/null -m 15 -w '%{http_code}' "$@" || true; }
tim() { docker exec orang-tim curl -sk -m 15 "$@"; }
tim_kode() { tim -o /dev/null -w '%{http_code}' "$@" || true; }
sql() { docker compose --env-file /etc/bantuumkm/rahasia.env exec -T db psql -U postgres -d "$1" -Atc "$2"; }
nama_db() { sed -n 's/^NAMA_DB=//p' /etc/bantuumkm/rahasia.env; }

git config --system --add safe.directory '*'
git config --system user.name uji; git config --system user.email uji@uji.test
for h in "" www. app. api. admin. api-admin.; do echo "127.0.0.1 $h$D" >> /etc/hosts; done

echo "== Pasang dari nol"
b siapkan percobaan $D
sed -i -e "s/^ALAMAT_TIM=.*/ALAMAT_TIM=$TIM/" -e 's/^SERTIFIKAT=.*/SERTIFIKAT=internal/' \
  -e 's/^PAYMENT_PROVIDER=.*/PAYMENT_PROVIDER=midtrans/' -e 's/^MIDTRANS_MODE=.*/MIDTRANS_MODE=sandbox/' \
  -e "s/^MIDTRANS_SERVER_KEY=.*/MIDTRANS_SERVER_KEY=SB-Mid-server-$(printf 'a%.0s' {1..24})/" -e "s/^MIDTRANS_SIGNATURE_KEY=.*/MIDTRANS_SIGNATURE_KEY=$(printf 'g%.0s' {1..24})/" /etc/bantuumkm/rahasia.env
b pasang
export VERSI; VERSI=$(tail -n 1 /etc/bantuumkm/versi.txt)
for l in percobaan produksi; do
  docker run --rm -e DOMAIN=uji.test -e LINGKUNGAN=$l -e ALAMAT_TIM=203.0.113.7 -e SERTIFIKAT=acme -v "$PWD/Caddyfile:/etc/caddy/Caddyfile:ro" caddy:2.11.9-alpine caddy validate --config /etc/caddy/Caddyfile > /dev/null 2>&1 || { echo "Caddyfile $l tidak sah"; exit 1; }
done

echo "== Orang tim bisa masuk"
docker run -d --name orang-tim alpine:3.25.1 sh -c 'apk add -q curl && touch /siap && sleep infinity' > /dev/null
for _ in $(seq 30); do docker exec orang-tim test -e /siap 2> /dev/null && break; sleep 1; done
docker network disconnect bridge orang-tim
docker network connect --ip $TIM bantuumkm_depan orang-tim
for h in "" app. api. admin. api-admin.; do docker exec orang-tim sh -c "echo '172.30.10.2 $h$D' >> /etc/hosts"; done
sama situs "$(tim_kode https://$D/)" 200
sama dashboard "$(tim_kode https://app.$D/masuk)" 200
sama "usaha contoh" "$(tim -H "Cookie: contoh=1" -D - -o /dev/null "https://app.$D/masuk?buka=warung" | grep -ci "^x-bantu-contoh: ya")" 1
sama admin "$(tim_kode https://admin.$D/masuk)" 200
sama API "$(tim_kode https://api.$D/readyz)" 204
sama "API admin" "$(tim_kode https://api-admin.$D/readyz)" 204
sama "harga dari server" "$(tim https://api.$D/v1/config | grep -c '"price_1"')" 1
sama "dashboard boleh memanggil API" "$(tim -D - -o /dev/null -H "Origin: https://app.$D" https://api.$D/v1/config | tr -d '\r' | sed -n 's/^access-control-allow-origin: //Ip')" "https://app.$D"
sama "alamat asing tidak boleh" "$(tim -D - -o /dev/null -H "Origin: https://jahat.test" https://api.$D/v1/config | grep -ci '^access-control-allow-origin' || true)" 0

echo "== Orang luar ditolak"
for h in "" app. api. admin. api-admin.; do
  sama "tertutup $h$D" "$(luar "https://$h$D/")" 000
  sama "mengaku tim $h$D" "$(luar -H "X-Forwarded-For: $TIM" -H "X-Real-IP: $TIM" "https://$h$D/")" 000
done
kode=$(luar -X POST -H 'Content-Type: application/json' -d '{"order_id":"palsu","status_code":"200","gross_amount":"1.00","signature_key":"palsu","transaction_status":"settlement"}' https://api.$D/v1/webhooks/payments/midtrans)
case $kode in 4??) echo "  beres  kabar bayar palsu sampai lalu ditolak ($kode)" ;; *) echo "  SALAH  kabar bayar palsu dijawab $kode"; exit 1 ;; esac

echo "== Batas antar layanan"
dc() { docker compose --env-file /etc/bantuumkm/rahasia.env "$@"; }
for s in web dashboard admin contoh; do
  sama "$s tidak bisa ke database" "$(dc exec -T $s node -e "require('net').connect({host:'db',port:5432,timeout:3000}).on('connect',()=>{console.log('tembus');process.exit()}).on('error',()=>{console.log('tidak');process.exit()}).on('timeout',()=>{console.log('tidak');process.exit()})")" tidak
  sama "$s tidak memegang rahasia" "$(dc exec -T $s env | grep -ciE 'SECRET|SANDI|DATABASE|BACKUP|MIDTRANS' || true)" 0
done
for x in api:8080 1.1.1.1:443; do
  sama "usaha contoh tidak bisa ke $x" "$(dc exec -T contoh node -e "require('net').connect({host:'${x%:*}',port:${x#*:},timeout:3000}).on('connect',()=>{console.log('tembus');process.exit()}).on('error',()=>{console.log('tidak');process.exit()}).on('timeout',()=>{console.log('tidak');process.exit()})")" tidak
done
sama "API tidak memegang kunci cadangan dan admin" "$(dc exec -T api env | grep -cE '^(BACKUP_|ADMIN_|SETUP_|MIGRATE_)' || true)" 0
for s in api api-admin web dashboard admin contoh; do if [ "$(dc exec -T $s id -u)" = 0 ]; then echo "  SALAH  $s jalan sebagai root"; exit 1; fi; done
sama "database tidak bisa ke internet" "$(dc exec -T db bash -c 'timeout 4 bash -c "</dev/tcp/1.1.1.1/443" 2>/dev/null && echo tembus || echo tidak')" tidak
sama "pintu yang terbuka" "$(docker ps --format '{{.Ports}}' | grep -oE '0\.0\.0\.0:[0-9]+|\[::\]:[0-9]+' | sort -u | tr '\n' ' ')" "0.0.0.0:443 0.0.0.0:80 "
for x in api web dashboard admin contoh; do if docker history --no-trunc "bantu-$x:$VERSI" | grep -qE 'SECRET_KEY=|SANDI_DB'; then echo "  SALAH  rahasia tertanam di bantu-$x"; exit 1; fi; done

echo "== Cadangkan dan pulihkan"
b admin-pertama uji@uji.test "Orang Uji" > /dev/null
lama=$(nama_db)
sama "anggota tersimpan" "$(sql "$lama" 'select count(*) from backoffice.members')" 1
b cadangkan
berkas=$(b daftar-cadangan | grep -oE 'bantu-[A-Za-z0-9.-]+\.btb' | tail -n 1)
sql "$lama" "update backoffice.members set name = 'Salah Ubah'" > /dev/null
echo PULIHKAN | b pulihkan "$berkas"
sama "isi yang pulih" "$(sql "$(nama_db)" 'select name from backoffice.members')" "Orang Uji"
sama "data sebelumnya masih ada" "$(sql "$lama" 'select name from backoffice.members')" "Salah Ubah"
sama "server memakai data yang pulih" "$(tim_kode https://api.$D/readyz)" 204

echo "== Perbarui, versi rusak, dan balik"
git commit -q --allow-empty -m "versi kedua"
b pasang
kedua=$(tail -n 1 /etc/bantuumkm/versi.txt)
sed -i 's/^CMD \["api"\]/CMD ["false"]/' api.Dockerfile
git commit -qam "versi rusak"
if b pasang; then echo "  SALAH  versi rusak diterima"; exit 1; fi
sama "tetap versi yang sehat" "$(tail -n 1 /etc/bantuumkm/versi.txt)" "$kedua"
sama "masih melayani" "$(tim_kode https://api.$D/readyz)" 204
b kembali
sama "balik ke versi pertama" "$(tail -n 1 /etc/bantuumkm/versi.txt)" "$VERSI"
sama "masih melayani sesudah balik" "$(tim_kode https://api.$D/readyz)" 204

echo "== Server dihidupkan ulang"
systemctl restart docker
docker start orang-tim > /dev/null
for h in "" app. api. admin. api-admin.; do docker exec orang-tim sh -c "echo '172.30.10.2 $h$D' >> /etc/hosts"; done
for _ in $(seq 40); do [ "$(tim_kode https://api.$D/readyz)" = 204 ] && break; sleep 3; done
sama "nyala sendiri" "$(tim_kode https://app.$D/masuk)" 200
echo "Semua lolos."
