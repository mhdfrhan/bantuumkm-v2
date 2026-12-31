#!/usr/bin/env bash
# Membangun kemasan Play Store (AAB) dan APK dari kunci yang sama, lalu memeriksa isinya. Git Bash di Windows, emulator mati.
#   bash infrastructure/android/rilis.sh                 pakai kunci di %USERPROFILE%\Kunci-BantuUMKM
#   KUNCI_UJI=1 TEMPAT_KUNCI=... bash .../rilis.sh       pakai kunci percobaan sementara, hasilnya tidak boleh diunggah
set -euo pipefail
R=$(cd "$(dirname "$0")/../.." && pwd); K=${TEMPAT_BANGUN:-/d/gradle-bantu}; P=$K/p; H=${TEMPAT_HASIL:-$R/../uji-sementara/rilis}
T=$(cygpath -u "${TEMPAT_KUNCI:-$USERPROFILE/Kunci-BantuUMKM}"); J=${ABI:-arm64-v8a,armeabi-v7a}
KT="${JAVA_HOME:-/c/Program Files/Java/jdk-17.0.12}/bin/keytool"
# Kunci bawaan React Native. Siapa pun punya, jadi tidak pernah boleh dipakai rilis.
PERCOBAAN=FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C
cd "$R"
gagal() { echo "BERHENTI: $*" >&2; exit 1; }
for x in unggah.p12 sandi-terkunci.txt sidik.txt; do [ -f "$T/$x" ] || gagal "kunci rilisnya belum ada di $T. Jalankan buat-kunci.cmd dulu."; done
[ -n "${KUNCI_UJI:-}" ] || [ -z "$(git status --porcelain -- apps/mobile packages contracts)" ] || gagal "masih ada perubahan yang belum di-commit."
SIDIK=$(tr -d '\r\n' < "$T/sidik.txt"); [ "$SIDIK" != "$PERCOBAAN" ] || gagal "itu kunci percobaan bawaan."
(cd apps/mobile && node uji/uji-tanpa-beli.mjs) || gagal "masih ada jalan beli paket di aplikasi."
export BANTU_RILIS=1 BANTU_NOMOR=${NOMOR:-$(git rev-list --count HEAD)}
V=$(node -p "require('./apps/mobile/app.json').expo.version")

mkdir -p "$P/apps" "$K/tmp" "$H"; rm -rf "${P:?}/apps/mobile" "${P:?}/packages" "${P:?}/contracts"
git ls-files -co --exclude-standard apps/mobile packages contracts package.json pnpm-lock.yaml pnpm-workspace.yaml apps/web/package.json apps/dashboard/package.json apps/admin/package.json | while read -r f; do if [ -f "$f" ]; then echo "$f"; fi; done | tar -cf - -T - | tar -xf - -C "$P"
cp apps/mobile/google-services.json "$P/apps/mobile/"; if [ -f .npmrc ]; then cp .npmrc "$P/"; fi
KW=$(cygpath -w "$K")
export GRADLE_USER_HOME="$KW" ANDROID_HOME="${ANDROID_HOME:-D:\\Program Files\\Android\\Sdk}" EXPO_NO_TELEMETRY=1 CI=1 NODE_ENV=production TMP="$KW\\tmp" TEMP="$KW\\tmp"; export ANDROID_SDK_ROOT="$ANDROID_HOME"
export EXPO_PUBLIC_ALAMAT_API=https://api.bantuumkm.id EXPO_PUBLIC_ALAMAT_WEB=https://bantuumkm.id EXPO_PUBLIC_ALAMAT_DASHBOARD=https://app.bantuumkm.id EXPO_PUBLIC_SUMBER=server
cd "$P"; npx -y pnpm@12.30.1 install --offline --frozen-lockfile --ignore-scripts --config.node-linker=hoisted --filter './apps/mobile...' 2>&1 | tail -2
cd apps/mobile; C=node_modules/expo/bin/cli; [ -f $C ] || C=../../node_modules/expo/bin/cli
node $C prebuild --platform android --no-install --clean 2>&1 | tail -3
grep -q "signingConfig signingConfigs.rilis" android/app/build.gradle || gagal "tanda tangan rilis tidak terpasang."
BANTU_KUNCI=$(cygpath -m "$T/unggah.p12"); export BANTU_KUNCI
BANTU_KUNCI_SANDI=$(BERKAS=$(cygpath -w "$T/sandi-terkunci.txt") powershell -NoProfile -Command '[Net.NetworkCredential]::new("", (Get-Content $env:BERKAS | ConvertTo-SecureString)).Password' | tr -d '\r\n'); export BANTU_KUNCI_SANDI
[ -n "$BANTU_KUNCI_SANDI" ] || gagal "sandinya tidak bisa dibuka dari akun Windows ini."
PENDEK=(); if [ -f "$K/pendek.gradle" ]; then PENDEK=(-I "$(cygpath -m "$K/pendek.gradle")"); fi
cd android
./gradlew.bat :app:bundleRelease :app:assembleRelease -x lintVitalRelease -x lintVitalAnalyzeRelease -x lintVitalReportRelease "${PENDEK[@]}" -PreactNativeArchitectures=$J -Dorg.gradle.jvmargs="-Xmx1792m -XX:MaxMetaspaceSize=640m -Djava.io.tmpdir=$(cygpath -m "$K/tmp")" -Pkotlin.compiler.execution.strategy=in-process --max-workers=2 --no-daemon --console=plain > "$K/rilis.txt" 2>&1 || { grep -nE "FAILED|error:|What went wrong" -A6 "$K/rilis.txt" | tail -40; exit 1; }
unset BANTU_KUNCI_SANDI
A=$PWD/app/build/outputs/bundle/release/app-release.aab; B=$PWD/app/build/outputs/apk/release/app-release.apk
cd "$R"
S=$("$KT" -J-Duser.language=en -printcert -jarfile "$(cygpath -m "$A")" | grep -m1 -oE 'SHA256: [0-9A-F:]+' | cut -d' ' -f2)
[ "$S" = "$SIDIK" ] || gagal "tanda tangannya bukan kunci rilis."
python -I infrastructure/android/periksa-kemasan.py "$(cygpath -m "$A")" "$(cygpath -m "$B")" || gagal "isi kemasannya belum lolos."
# Baru disalin ke sini kalau semuanya lolos.
N="bantuumkm-$V-$BANTU_NOMOR${KUNCI_UJI:+-UJI}"; cp "$A" "$H/$N.aab"; cp "$B" "$H/$N.apk"
echo "Jadi: $N, nomor $BANTU_NOMOR"; ls -la "$H" | grep -- "$N"
