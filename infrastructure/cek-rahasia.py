"""Mencari kunci rahasia di berkas yang ikut Git, termasuk yang baru dan belum di-commit. Isinya tidak pernah ditampilkan."""
import pathlib
import re
import subprocess
import sys

POLA = {
    "kunci NVIDIA": r"nvapi-[A-Za-z0-9_-]{30,}",
    "kunci Midtrans": r"(?:SB-)?Mid-(?:server|client)-[A-Za-z0-9_-]{16,}",
    "kunci tanda tangan webhook": r"whsec_[A-Za-z0-9+/=]{24,}",
    "kunci OpenAI atau sejenisnya": r"\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{32,}",
    "kunci AWS atau R2": r"\bAKIA[A-Z0-9]{16}\b",
    "token GitHub": r"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})",
    "kunci Google": r"\bAIza[A-Za-z0-9_-]{35}",
    "kunci pribadi": r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
    "isian rahasia yang terisi": r"(?m)^[ \t]*(?:SECRET_KEY|BACKUP_KEY|NVIDIA_API_KEY|AI_API_KEY|SUMOPOD_API_KEY|SUMOPOD_SIGNATURE_KEY|MIDTRANS_SERVER_KEY|MIDTRANS_SIGNATURE_KEY|SANDI_DB_[A-Z]+)=[^\s$<#]{12,}",
    "sandi di alamat database": r"postgres(?:ql)?://[a-z_]+:(?!GANTI@|postgres@)[A-Za-z0-9_-]{8,}@(?!127\.0\.0\.1|localhost)[a-z0-9.-]+",
}

KUNCI = re.compile(r"\.(?:jks|keystore|p12|pfx)$|(^|/)sandi-terkunci", re.I)


def tiruan(teks: str) -> bool:
    """Contoh di uji biasanya satu huruf yang diulang. Kunci asli hurufnya beragam."""
    isi = re.sub(r"^(?:nvapi-|(?:SB-)?Mid-(?:server|client)-|whsec_|sk-)", "", teks.split("=", 1)[-1])
    return "PRIVATE KEY" not in teks and len(set(isi)) < 8


def cari(teks: str):
    for nama, pola in POLA.items():
        for m in re.finditer(pola, teks):
            if not tiruan(m.group()):
                yield nama, teks.count("\n", 0, m.start()) + 1


def uji():
    """Pengeceknya sendiri dicoba dulu, supaya pola yang rusak tidak dikira bersih."""
    acak = "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8s9T0"
    for x in ("nvapi-" + acak, "SB-Mid-server-" + acak, "whsec_" + acak, "sk-" + acak, "ghp_" + acak, "SECRET_KEY=" + acak, "postgres://bantu_app:" + acak + "@db.contoh.id/x", "-----BEGIN PRIVATE " + "KEY-----"):
        assert list(cari(x)), "pola tidak menangkap contohnya: " + x[:8]
    for x in ("Mid-server-" + "a" * 20, "SECRET_KEY=", "SECRET_KEY: ${SECRET_KEY:?}", "postgres://bantu_app:GANTI@localhost:5432/x"):
        assert not list(cari(x)), "contoh aman ikut tertangkap: " + x[:12]
    assert KUNCI.search("apps/mobile/unggah.p12") and KUNCI.search("a/rilis.JKS") and not KUNCI.search("docs/kunci.md")


uji()
akar = pathlib.Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip())
daftar = subprocess.check_output(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=akar).decode().split("\0")
temuan = []
for nama in filter(None, daftar):
    p = akar / nama
    if re.search(r"(^|/)\.env($|\.(?!example$))", nama):
        temuan.append(f"{nama}: berkas rahasia ikut Git")
    if KUNCI.search(nama):
        temuan.append(f"{nama}: berkas kunci ikut Git")
    if p.is_file() and p.stat().st_size < 3_000_000:
        temuan += [f"{nama}:{baris}: {apa}" for apa, baris in cari(p.read_text("utf-8", "ignore"))]
print("\n".join(temuan) if temuan else f"Bersih, {len(daftar) - 1} berkas dicek.")
sys.exit(bool(temuan))
