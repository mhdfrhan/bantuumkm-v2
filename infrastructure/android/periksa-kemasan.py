"""Memeriksa isi kemasan Android sebelum boleh diunggah. python -I periksa-kemasan.py app.aab app.apk"""
import re
import struct
import sys
import zipfile

salah: list[str] = []
WAJIB_ADA = (b"https://api.bantuumkm.id",)
TIDAK_BOLEH = {
    "alamat laptop": rb"localhost:18080|10\.0\.2\.2|127\.0\.0\.1:\d+",
    # Kalimat dari pesanan dan chat karangan. Kalau ada, berarti kemasannya dibangun buat percobaan.
    "alat uji coba": r"Rani \(contoh\)|Halo kak, ini masih ada".encode(),
    "kunci rahasia": rb"-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|Mid-server-[A-Za-z0-9]{16}|nvapi-[A-Za-z0-9_-]{30}|\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{24}",
    "ajakan beli paket": "Lanjut beli|Pilih paketnya|Lihat harganya".encode(),
}
BERKAS_TERLARANG = re.compile(r"\.(?:jks|keystore|p12|pem|env|map)$|service-account|google-services\.json$|sandi", re.I)


def selaras(isi: bytes) -> bool:
    """Play Store meminta pustaka 64-bit cocok buat halaman memori 16 KB."""
    if isi[:4] != b"\x7fELF" or isi[4] != 2:
        return True
    phoff, = struct.unpack_from("<Q", isi, 32)
    besar, banyak = struct.unpack_from("<HH", isi, 54)
    return all(struct.unpack_from("<Q", isi, phoff + n * besar + 48)[0] >= 16384 for n in range(banyak) if struct.unpack_from("<I", isi, phoff + n * besar)[0] == 1)


for alamat in sys.argv[1:]:
    with zipfile.ZipFile(alamat) as z:
        nama = z.namelist()
        bundel = [n for n in nama if n.endswith("index.android.bundle")]
        if len(bundel) != 1:
            salah.append(f"{alamat}: isi aplikasinya tidak ketemu")
            continue
        isi = z.read(bundel[0])
        salah += [f"{alamat}: {x.decode()} tidak ada" for x in WAJIB_ADA if x not in isi]
        for apa, pola in TIDAK_BOLEH.items():
            m = re.search(pola, isi)
            if m:
                salah.append(f"{alamat}: ada {apa}" + ("" if apa == "kunci rahasia" else f" ({m.group().decode('utf-8', 'replace')})"))
        salah += [f"{alamat}: berkas {n} tidak boleh ikut" for n in nama if BERKAS_TERLARANG.search(n) and not n.startswith("BUNDLE-METADATA/")]  # yang terakhir cuma dibaca Google
        so = [n for n in nama if n.endswith(".so")]
        abi = sorted({n.split("/")[-2] for n in so})
        salah += [f"{alamat}: {n} belum 16 KB" for n in so if "64" in n.split("/")[-2] and not selaras(z.read(n))]
        print(f"{alamat.rsplit('/', 1)[-1]}: {sum(i.compress_size for i in z.infolist()) // 1_000_000} MB, {', '.join(abi)}, {len(so)} pustaka")
print("\n".join(salah) if salah else "Isi kemasan lolos.")
sys.exit(bool(salah))
