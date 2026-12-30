#!/usr/bin/env bash
# Memasang BantuUMKM di mesin yang sudah dipakai "tetangga", lalu mencoba saling membobol. Cuma buat GitHub Actions.
# Kemasan yang lolos di sini yang dipasang di server asli, jadi alamatnya alamat asli.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
[ "${CI:-}" = true ] && [ "$(id -u)" = 0 ] || { echo "Cuma boleh di mesin uji, sebagai root"; exit 1; }
D=bantuumkm.id; TIM=203.0.113.7; LUAR=198.51.100.9; KEMASAN=${KEMASAN:-/tmp/kemasan.tar.zst}
sama() { if [ "$2" = "$3" ]; then echo "  beres  $1"; else echo "  SALAH  $1: dapat '$2', harusnya '$3'"; exit 1; fi; }
AK=(--resolve "$D:443:127.0.0.1"); for h in www app api admin api-admin; do AK+=(--resolve "$h.$D:443:127.0.0.1"); done
# Seperti datang lewat Cloudflare: dari siapa, alamat, sisanya
lewat() { curl -sk -o /dev/null -m 20 -w '%{http_code}' "${AK[@]}" -H "CF-Connecting-IP: $1" "${@:2}" || true; }
tetangga() { curl -sk -m 10 --resolve tetangga.test:443:127.0.0.1 https://tetangga.test/ || true; }
j() { bantuumkm jalankan "$@"; }

echo "== Buat kemasan"
VERSI=$(git -c safe.directory='*' rev-parse --short=12 HEAD); export VERSI
sed -E "s/^DOMAIN=.*/DOMAIN=$D/; s/^LINGKUNGAN=.*/LINGKUNGAN=produksi/; s/^((SANDI|SECRET|BACKUP|ALAMAT)[A-Z_]*)=.*/\1=x/" contoh.env > /tmp/kosong.env
docker compose --env-file /tmp/kosong.env --profile wa build --quiet api web dashboard admin contoh gowa
GOWA=$(sed -n 's/^ *image: \(bantu-gowa:[^ ]*\)$/\1/p' compose.yaml)
docker save bantu-{api,web,dashboard,admin,contoh}:"$VERSI" "$GOWA" | zstd -q -T0 -10 -o "$KEMASAN"
ls -lh "$KEMASAN"

echo "== Tetangga dan Caddy bersama"
# Mesin GitHub memaksa semua akun memakai folder milik akun runner, dan /home-nya mewariskan izin tambahan. Server biasa tidak.
sed -i '/^XDG_/d' /etc/environment
python3 -c "import os; [os.removexattr('/home', x) for x in os.listxattr('/home') if 'posix_acl' in x]"
docker create --name ambil caddy:2.11.9-alpine > /dev/null; docker cp -q ambil:/usr/bin/caddy /usr/local/bin/caddy
systemctl stop docker.service docker.socket containerd.service
useradd -r -m caddy; useradd -m tetangga; mkdir -p /etc/caddy /srv/tetangga; echo "halo tetangga" > /srv/tetangga/index.html
systemd-run -q --unit tetangga -p User=tetangga python3 -m http.server 3000 --bind 127.0.0.1 -d /srv/tetangga
cat > /etc/caddy/Caddyfile <<'CADDY'
{
	acme_ca https://127.0.0.1:1/directory
}
tetangga.test {
	tls internal
	reverse_proxy 127.0.0.1:3000
}
CADDY
cat > /etc/systemd/system/caddy.service <<'UNIT'
[Service]
User=caddy
Restart=on-failure
RestartSec=2
ExecStart=/usr/local/bin/caddy run --config /etc/caddy/Caddyfile
ExecReload=/usr/local/bin/caddy reload --config /etc/caddy/Caddyfile --force
AmbientCapabilities=CAP_NET_BIND_SERVICE
ProtectSystem=full
PrivateTmp=true
UNIT
# Port 443 di mesin GitHub kadang sudah terpakai. Pemakainya dicatat supaya sebabnya ketahuan.
echo "pemakai port 443: $(ss -Htanp '( sport = :443 )' | tr -s ' ' | head -5 | tr '\n' '|')"
systemctl daemon-reload; systemctl start caddy
for _ in $(seq 30); do [ "$(tetangga)" = "halo tetangga" ] && break; sleep 1; done
sama "tetangga hidup" "$(tetangga)" "halo tetangga"
pid_caddy=$(systemctl show caddy -p MainPID --value); aturan=$(iptables-save | grep -v '^[#:]' | sort | sha256sum)

echo "== Siapkan tempatnya, dua kali supaya terbukti aman diulang"
bash ./siapkan-berbagi.sh
bash ./siapkan-berbagi.sh > /dev/null
sama "Docker versi root mati" "$(systemctl is-active docker.service || true)" inactive
sama "aturan jaringan server tidak berubah" "$(iptables-save | grep -v '^[#:]' | sort | sha256sum)" "$aturan"
sama "tetangga tidak terganggu" "$(tetangga)" "halo tetangga"

echo "== Pasang"
git -c safe.directory='*' clone -q --no-hardlinks ../.. /home/bantuumkm/kode; chown -R bantuumkm: /home/bantuumkm/kode
bantuumkm siapkan produksi $D berbagi
if bantuumkm pasang 2> /dev/null; then echo "  SALAH  jalan tanpa ALAMAT_TIM"; exit 1; fi
bantuumkm alamat-tim $TIM
if bantuumkm pasang; then echo "  SALAH  jalan tanpa kemasan"; exit 1; fi
zstd -dc "$KEMASAN" | j docker load -q
bantuumkm pasang

echo "== Sambungkan ke Caddy bersama"
install -m 644 depan.caddy /etc/caddy/bantuumkm.caddy; echo 'import /etc/caddy/bantuumkm.caddy' >> /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile > /dev/null 2>&1
systemctl reload caddy
# Sertifikat tiap alamat jadi sendiri-sendiri. 000 berarti belum ada.
for h in "" www. app. api. admin. api-admin.; do for _ in $(seq 40); do [ "$(lewat $LUAR "https://$h$D/")" != 000 ] && break; sleep 2; done; done
sama "Caddy bersama tidak dimatikan" "$(systemctl show caddy -p MainPID --value)" "$pid_caddy"
sama "tetangga tetap hidup" "$(tetangga)" "halo tetangga"
sama situs "$(lewat $LUAR https://$D/)" 200
sama dashboard "$(lewat $LUAR https://app.$D/masuk)" 200
kepala() { curl -sk -D - -o /dev/null -m 20 "${AK[@]}" -H "CF-Connecting-IP: ${DARI:-$LUAR}" "$@" | tr -d '\r'; }
versi() { kepala "$@" | grep -ci '^x-bantu-contoh: ya' || true; }
sama "memilih usaha contoh" "$(kepala "https://app.$D/contoh?buka=kafe" | grep -iE '^(location|set-cookie)' | sort | tr '\n' '|' | tr A-Z a-z)" "location: /masuk?buka=kafe|set-cookie: contoh=1; path=/; secure; httponly; samesite=lax|"
sama "usaha contoh terbuka" "$(lewat $LUAR -H 'Cookie: a=b; contoh=1' "https://app.$D/masuk?buka=kafe") $(versi -H 'Cookie: a=b; contoh=1' "https://app.$D/masuk?buka=kafe")" "200 1"
sama "tanpa penanda ke dashboard asli" "$(versi "https://app.$D/masuk") $(versi -H 'Cookie: xcontoh=1' "https://app.$D/masuk") $(versi -H 'Cookie: contoh=10' "https://app.$D/masuk")" "0 0 0"
for h in undangan daftar lupa-sandi; do sama "$h selalu ke yang asli" "$(versi -H 'Cookie: contoh=1' "https://app.$D/$h") $(kepala -H 'Cookie: contoh=1' "https://app.$D/$h" | grep -ciE '^set-cookie: contoh=; .*max-age=0')" "0 1"; done
sama "keluar dari usaha contoh" "$(kepala -H 'Cookie: contoh=1' "https://app.$D/contoh/keluar" | grep -iE '^(location|set-cookie)' | sort | tr '\n' '|' | tr A-Z a-z)" "location: /masuk#contoh|set-cookie: contoh=; path=/; max-age=0; secure; httponly; samesite=lax|"
sama "tidak bisa dialihkan ke situs lain" "$(kepala "https://app.$D/contoh?//jahat.test" | grep -i '^location' | grep -c 'location: /masuk?' || true)" 1
sama "usaha contoh dilarang mengirim ke luar" "$(kepala -H 'Cookie: contoh=1' "https://app.$D/masuk?buka=kafe" | grep -io "connect-src 'self';")" "connect-src 'self';"
sama "dashboard asli tanpa data contoh" "$(j docker exec bantuumkm-dashboard-1 grep -rlE 'Toko Beras Barokah' /app/apps/dashboard/.next | wc -l)" 0
sama API "$(lewat $LUAR https://api.$D/readyz)" 204
sama "www dialihkan" "$(lewat $LUAR https://www.$D/harga)" 301
sama "situs mengambil setelan lewat jaringan dalam" "$(j docker exec bantuumkm-web-1 node -e "fetch(process.env.ALAMAT_API_DALAM+'/v1/config').then(r=>console.log(r.status))")" 200
# Halaman dari kemasan isinya cuma bawaan. Pengunjung pertama sesudah dinyalakan ulang harus dibuatkan yang baru.
for x in web:cara-daftar; do
  s=${x%:*}; j docker restart "bantuumkm-$s-1" > /dev/null
  for _ in $(seq 40); do [ "$(j docker inspect -f '{{.State.Health.Status}}' "bantuumkm-$s-1")" = healthy ] && break; sleep 2; done
  sama "$s, halaman pertama bukan bawaan" "$(j docker exec "bantuumkm-$s-1" node -e "fetch('http://127.0.0.1:3000/${x#*:}').then(r=>console.log(r.status,r.headers.get('x-nextjs-cache')))")" "200 MISS"
  sleep 2; sama "$s, halamannya tersimpan" "$(j docker logs "bantuumkm-$s-1" 2>&1 | grep -c 'Failed to update prerender cache' || true)" 0
done
# Kunci skripnya acak, jadi halamannya tidak boleh tersimpan di mana pun. Kunci yang terpakai dua kali bisa ditebak penyisip skrip.
kunci_skrip() { kepala "$@" | grep -io "script-src 'self' 'nonce-[^;]*"; }
for x in "dashboard https://app.$D/masuk $LUAR" "contoh https://app.$D/masuk?buka=kafe $LUAR contoh=1" "admin https://admin.$D/masuk $TIM"; do
  read -r s alamat DARI kue <<< "$x"; minta=(-H "Cookie: ${kue:-a=b}" "$alamat")
  satu=$(kunci_skrip "${minta[@]}" || true); dua=$(kunci_skrip "${minta[@]}" || true)
  sama "$s, kunci skrip baru tiap buka" "$([ -n "$satu" ] && [ -n "$dua" ] && [ "$satu" != "$dua" ] && echo ya)" ya
  sama "$s, skrip tanpa kunci dilarang" "$(grep -ci 'unsafe' <<< "$satu" || true)" 0
  sama "$s, halamannya tidak disimpan" "$(kepala "${minta[@]}" | grep -i '^cache-control' | grep -c 'no-store')" 1
done
unset DARI

echo "== Admin cuma buat tim"
for h in admin api-admin; do
  sama "$h buat tim" "$(lewat $TIM https://$h.$D/$([ $h = admin ] && echo masuk || echo readyz))" "$([ $h = admin ] && echo 200 || echo 204)"
  sama "$h buat orang luar" "$(lewat $LUAR https://$h.$D/)" 502
  sama "$h mengaku tim" "$(lewat $LUAR -H "X-Forwarded-For: $TIM" -H "X-Real-IP: $TIM" -H "Forwarded: for=$TIM" https://$h.$D/)" 502
  sama "$h tanpa lewat Cloudflare" "$(curl -sk -o /dev/null -m 20 -w '%{http_code}' "${AK[@]}" -H "X-Forwarded-For: $TIM" https://$h.$D/ || true)" 502
done
bantuumkm alamat-tim 203.0.113.8 2001:db8:1::/64
sleep 3
sama "alamat tim lama sudah ditolak" "$(lewat $TIM https://admin.$D/masuk)" 502
sama "alamat tim baru diterima" "$(lewat 203.0.113.8 https://admin.$D/masuk)" 200
sama "alamat tim IPv6 diterima" "$(lewat 2001:db8:1::5 https://admin.$D/masuk)" 200
sama "IPv6 lain ditolak" "$(lewat 2001:db8:2::5 https://admin.$D/masuk)" 502

echo "== Pagar admin dilepas, lalu dipasang lagi"
bantuumkm alamat-tim semua
sleep 3
sama "admin dari mana saja" "$(lewat $LUAR https://admin.$D/masuk)" 200
sama "admin dari IPv6 mana saja" "$(lewat 2001:db8:2::5 https://admin.$D/masuk)" 200
sama "tanpa masuk tidak dapat data" "$(lewat $LUAR -X POST -H "Origin: https://admin.$D" -H 'Content-Type: application/json' -d '[]' https://api-admin.$D/v1/admin/beranda)" 401
sama "dari situs lain ditolak" "$(lewat $LUAR -X POST -H 'Origin: https://jahat.test' -H 'Content-Type: application/json' -d '[]' https://api-admin.$D/v1/admin/beranda)" 403
bantuumkm periksa
bantuumkm alamat-tim $TIM
sleep 3
sama "pagarnya kembali" "$(lewat $LUAR https://admin.$D/masuk)" 502

echo "== Masa uji"
isi_config() { curl -sk -m 20 "${AK[@]}" -H "CF-Connecting-IP: $LUAR" https://api.$D/v1/config | python3 -c "import json,sys; c=json.load(sys.stdin); print(c['settings']['daftar_buka'], len(c['posters']))"; }
sama "awalnya tertutup" "$(isi_config)" "tidak 0"
bantuumkm admin-pertama uji@uji.test "Orang Uji" > /dev/null
bantuumkm masa-uji
sleep 12
sama "pendaftaran dibuka dan poster terpasang" "$(isi_config)" "ya 1"
# Yang diatur dari admin harus berlaku sejak permintaan pertama, dan tidak ada bawaan yang keburu tersimpan jadi halaman.
j docker restart bantuumkm-api-1 bantuumkm-web-1 > /dev/null
for _ in $(seq 60); do [ "$(lewat $LUAR https://api.$D/readyz)" = 204 ] && break; sleep 0.5; done
sama "pengaturan admin berlaku sejak awal" "$(isi_config)" "ya 1"
for _ in $(seq 40); do [ "$(j docker inspect -f '{{.State.Health.Status}}' bantuumkm-web-1)" = healthy ] && break; sleep 1; done
for h in "" cara-daftar; do sama "situs /$h tidak memakai bawaan" "$(curl -sk -m 20 "${AK[@]}" -H "CF-Connecting-IP: $LUAR" "https://$D/$h" | grep -c 'belum dibuka' || true)" 0; done
GAMBAR=$(curl -sk -m 20 "${AK[@]}" -H "CF-Connecting-IP: $LUAR" https://api.$D/v1/config | python3 -c "import json,sys; print(json.load(sys.stdin)['posters'][0]['image'])")
sama "gambar poster terbuka" "$(lewat $LUAR https://api.$D/v1/article-images/$GAMBAR)" 200
sama "dashboard boleh memuat gambar poster" "$(kepala "https://app.$D/masuk" | grep -io "img-src [^;]*" | grep -c "https://api.$D")" 1
sama "usaha contoh tetap tidak memuat dari luar" "$(kepala -H 'Cookie: contoh=1' "https://app.$D/masuk?buka=kafe" | grep -io "img-src [^;]*" | grep -c "https://api.$D" || true)" 0

echo "== Penghubung WA"
sama "belum menyala sebelum dipasang" "$(j docker ps --format '{{.Names}}' | grep -c gowa || true)" 0
bantuumkm wa-pasang
W=bantuumkm-gowa-1; g() { j docker exec "$W" "$@"; }
db_wa() { g sqlite3 -cmd '.timeout 5000' storages/chatstorage.db "$1"; }
sama "API bisa menghubungi" "$(j docker exec bantuumkm-api-1 wget -q -T 5 -O - http://gowa:3000/health)" OK
sama "tanpa sandi ditolak" "$(j docker exec bantuumkm-api-1 wget -S -T 5 -O /dev/null http://gowa:3000/devices 2>&1 | grep -oE 'HTTP/1\.1 [0-9]+' | sort -u)" "HTTP/1.1 401"
for s in web dashboard contoh admin; do sama "$s tidak bisa menghubungi" "$(j docker exec "bantuumkm-$s-1" node -e "fetch('http://gowa:3000/health').then(()=>console.log('bisa'),()=>console.log('tidak'))")" tidak; done
sama "penghubung tidak bisa ke database" "$(g nc -z -w 3 db 5432 > /dev/null 2>&1 && echo bisa || echo tidak)" tidak
# GOWA mengirim kabar percobaan dengan rahasia yang dipasang, lalu dengan rahasia tebakan.
kabar() { j docker exec -e GOWA_TEST_WEBHOOK_URL=http://api:8080/v1/webhooks/whatsapp -e GOWA_TEST_WEBHOOK_SECRET="$1" "$W" gowa test webhook --json --send 2>&1 | grep -oE 'WEBHOOK_(ACCEPTED|REJECTED|UNREACHABLE)' | head -1; }
sama "kabar asli diterima" "$(kabar "$(sed -n 's/^GOWA_WEBHOOK_SECRET=//p' /home/bantuumkm/rumah/rahasia.env)")" WEBHOOK_ACCEPTED
sama "kabar palsu ditolak" "$(kabar "$(openssl rand -hex 32)")" WEBHOOK_REJECTED
db_wa "INSERT INTO devices (device_id) VALUES ('uji'); INSERT INTO chats (jid, name, last_message_time, updated_at) VALUES ('1@s.whatsapp.net', 'x', datetime('now'), datetime('now', '-6 minutes'));
  INSERT INTO messages (id, chat_jid, sender, content, timestamp, created_at) VALUES ('lama', '1@s.whatsapp.net', '1', 'RAHASIACHAT', datetime('now'), datetime('now', '-6 minutes')), ('baru', '2@s.whatsapp.net', '2', 'x', datetime('now'), datetime('now'));"
sleep 66
sama "isi chat lama dibuang, nomornya tetap" "$(db_wa "SELECT (SELECT group_concat(id) FROM messages), (SELECT count(*) FROM chats), (SELECT count(*) FROM devices WHERE device_id = 'uji')")" "baru|0|1"
sama "isinya tidak tersisa di berkas" "$(g sh -c 'cat storages/* 2>/dev/null | grep -c RAHASIACHAT' || true)" 0
sama "server admin sudah mengecek nomornya" "$(j docker logs --since 40s bantuumkm-api-admin-1 2>&1 | grep -c 'penghubung WA tidak menjawab' || true)" 0
sama "sandinya tidak tertulis di log" "$(j docker logs "$W" 2>&1 | grep -cF -e "$(sed -n 's/^GOWA_PASSWORD=//p' /home/bantuumkm/rumah/rahasia.env)" -e "$(sed -n 's/^GOWA_WEBHOOK_SECRET=//p' /home/bantuumkm/rumah/rahasia.env)" || true)" 0
bantuumkm wa-copot
sama "bisa dicopot" "$(j docker ps -a --format '{{.Names}}' | grep -c gowa || true) $(lewat $LUAR https://api.$D/readyz)" "0 204"
bantuumkm wa-pasang
sama "sambungannya masih ada sesudah dipasang lagi" "$(db_wa "SELECT count(*) FROM devices WHERE device_id = 'uji'")" 1
db_wa "DELETE FROM devices WHERE device_id = 'uji'"

echo "== Tetangga mencoba masuk"
t() { sudo -u tetangga "$@" > /dev/null 2>&1 && echo tembus || echo ditolak; }
sama "membuka pintu dalam" "$(t curl -s -m 5 --unix-socket /srv/bantuumkm/situs.sock -H "X-Forwarded-For: 203.0.113.8" http://admin.$D/masuk)" ditolak
sama "melihat folder pintu" "$(t ls /srv/bantuumkm)" ditolak
sama "melihat rumah BantuUMKM" "$(t ls /home/bantuumkm)" ditolak
sama "membaca rahasia" "$(t cat /home/bantuumkm/rumah/rahasia.env)" ditolak
sama "memakai Docker BantuUMKM" "$(t curl -s -m 5 --unix-socket "/run/user/$(id -u bantuumkm)/docker.sock" http://x/info)" ditolak
sama "Caddy bersama boleh" "$(sudo -u caddy curl -s -o /dev/null -w '%{http_code}' --unix-socket /srv/bantuumkm/situs.sock -H 'X-Forwarded-For: 192.0.2.1' http://$D/)" 200

echo "== BantuUMKM mencoba keluar"
sama "akunnya tidak punya sudo" "$(j sudo -n true > /dev/null 2>&1 && echo tembus || echo ditolak)" ditolak
sama "tidak ada yang jalan sebagai root server" "$(for c in $(j docker ps -q); do ps -o uid= -p "$(j docker inspect -f '{{.State.Pid}}' "$c")"; done | grep -c '^ *0$' || true)" 0
sama "tidak bisa membaca berkas root server" "$(j docker run --rm -v /etc/shadow:/x:ro alpine:3.25.1 cat /x > /dev/null 2>&1 && echo tembus || echo ditolak)" ditolak
alamat_mesin=$(hostname -I | awk '{print $1}')
for a in 127.0.0.1 10.0.2.2 172.30.10.1 "$alamat_mesin"; do
  sama "tidak bisa ke tetangga lewat $a" "$(j docker exec bantuumkm-web-1 node -e "const s=require('net').connect({host:'$a',port:3000,timeout:3000});let d='tidak';s.on('connect',()=>s.write('GET / HTTP/1.0\r\n\r\n')).on('data',b=>{if(/halo tetangga/.test(b))d='tembus'}).on('timeout',()=>s.destroy()).on('error',()=>{}).on('close',()=>console.log(d))")" tidak
done
sama "tidak ada port yang terbuka" "$(j docker ps --format '{{.Ports}}' | grep -c -- '->' || true)" 0

echo "== Pemakaian memori"
G=/sys/fs/cgroup/user.slice/user-$(id -u bantuumkm).slice
ukur() { echo "  $1: dipakai program $(awk '/^anon /{print int($2/1048576)}' "$G/memory.stat") MB, total $(( $(cat "$G/memory.current") / 1048576 )) MB, swap $(( $(cat "$G/memory.swap.current") / 1048576 )) MB, tertinggi $(( $(cat "$G/memory.peak") / 1048576 )) MB"; }
ukur "diam"
for u in https://$D/ https://$D/harga https://app.$D/masuk https://api.$D/v1/config https://$D/kontak; do for _ in $(seq 80); do echo "$u"; done; done | xargs -P 12 -I{} curl -sk -o /dev/null -m 20 "${AK[@]}" -H "CF-Connecting-IP: $LUAR" {} || true
ukur "sesudah 400 kunjungan"
j docker stats --no-stream --format '  {{.Name}} {{.MemUsage}}'
sama "tidak ada yang dihentikan karena memori" "$(awk '/^oom_kill /{print $2}' "$G/memory.events")" 0

echo "== BantuUMKM menghabiskan memori"
timeout 90 bantuumkm jalankan docker run --rm --name rakus bantu-web:"$VERSI" node -e "const a=[];for(;;)a.push(Buffer.alloc(5e7,1))" > /dev/null 2>&1 || true
# Kernel boleh lewat beberapa MB sesaat, karena jatahnya dihitung per rombongan.
puncak=$(( $(cat "$G/memory.peak") / 1048576 )); [ $puncak -le 1650 ] && echo "  beres  mentok di $puncak MB" || { echo "  SALAH  sampai $puncak MB"; exit 1; }
sama "tetangga tidak terganggu" "$(tetangga)" "halo tetangga"

echo "== Dihidupkan ulang"
systemctl restart "user@$(id -u bantuumkm).service"
for _ in $(seq 40); do [ "$(lewat $LUAR https://api.$D/readyz)" = 204 ] && [ "$(lewat $LUAR https://app.$D/masuk)" = 200 ] && break; sleep 3; done
sama "API nyala sendiri" "$(lewat $LUAR https://api.$D/readyz)" 204
for _ in $(seq 30); do g nc -z 127.0.0.1 3000 && break; sleep 2; done
sama "penghubung WA nyala sendiri" "$(g nc -z 127.0.0.1 3000 && echo ya)" ya
bantuumkm periksa
bantuumkm cadangkan
sama "tetangga tetap hidup" "$(tetangga)" "halo tetangga"
echo "Semua lolos."
