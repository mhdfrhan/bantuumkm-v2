# Membuat kunci unggah Play Store. Dijalankan pemilik, sekali saja. Sandinya diketik sendiri dan tidak pernah tampil.
# Kuncinya disimpan di luar folder proyek. Salinan sandinya dikunci Windows, jadi cuma bisa dibuka akun Windows ini.
param([string]$Tempat = "$env:USERPROFILE\Kunci-BantuUMKM", [string]$SandiUji)
$ErrorActionPreference = 'Stop'
$java = @("$env:JAVA_HOME\bin\keytool.exe", 'C:\Program Files\Java\jdk-17.0.12\bin\keytool.exe') | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $java) { Write-Host 'keytool dari Java tidak ketemu.'; exit 1 }
$kunci = Join-Path $Tempat 'unggah.p12'
if (Test-Path $kunci) { Write-Host "Kuncinya sudah ada di $kunci. Tidak ada yang diubah."; exit 1 }
function Buka-Sandi($s) { [Net.NetworkCredential]::new('', $s).Password }
if ($SandiUji) { $aman = New-Object Security.SecureString; $SandiUji.ToCharArray() | ForEach-Object { $aman.AppendChar($_) } }
else {
  Write-Host 'Bikin sandi buat kunci aplikasimu. Paling sedikit 12 huruf atau angka. Waktu diketik cuma tampil bintang.'
  $aman = Read-Host 'Sandi' -AsSecureString
  $lagi = Read-Host 'Ketik sekali lagi' -AsSecureString
  if ((Buka-Sandi $aman) -cne (Buka-Sandi $lagi)) { Write-Host 'Tidak sama. Jalankan lagi, ya.'; exit 1 }
}
if ((Buka-Sandi $aman) -notmatch '^[\x21-\x7e]{12,}$') { Write-Host 'Paling sedikit 12, tanpa spasi, pakai huruf, angka, atau tanda biasa.'; exit 1 }
New-Item -ItemType Directory -Force $Tempat | Out-Null
$ErrorActionPreference = 'Continue'
$env:BANTU_KUNCI_SANDI = Buka-Sandi $aman
& $java -genkeypair -keystore $kunci -storetype PKCS12 -alias unggah -keyalg RSA -keysize 4096 -sigalg SHA256withRSA -validity 10950 -dname 'CN=BantuUMKM, O=BantuUMKM, C=ID' -storepass:env BANTU_KUNCI_SANDI -keypass:env BANTU_KUNCI_SANDI 2>&1 | Out-Null
$jadi = ($LASTEXITCODE -eq 0) -and (Test-Path $kunci)
if ($jadi) { $sidik = [regex]::Match((& $java -J'-Duser.language=en' -list -v -keystore $kunci -storepass:env BANTU_KUNCI_SANDI 2>&1 | Out-String), 'SHA256:\s*([0-9A-F:]+)').Groups[1].Value }
$env:BANTU_KUNCI_SANDI = $null
if (-not $jadi -or -not $sidik) { Write-Host 'Kuncinya gagal dibuat.'; exit 1 }
$aman | ConvertFrom-SecureString | Set-Content -Encoding ascii (Join-Path $Tempat 'sandi-terkunci.txt')
$sidik | Set-Content -Encoding ascii (Join-Path $Tempat 'sidik.txt')
Write-Host ''
Write-Host "Jadi. Kuncinya di $kunci"
Write-Host '1. Salin berkas unggah.p12 ke satu tempat lain, misalnya flashdisk.'
Write-Host '2. Simpan sandinya di tempat kamu biasa menyimpan sandi.'
Write-Host '3. Jangan kirim berkas atau sandinya lewat chat, ke siapa pun.'
