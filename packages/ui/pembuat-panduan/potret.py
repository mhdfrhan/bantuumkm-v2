"""Mengambil gambar layar buat panduan dari usaha contoh. Panduannya: docs/panduan-kerja/ATURAN.md

  python -X utf8 packages/ui/pembuat-panduan/potret.py retail/jual     satu panduan
  python -X utf8 packages/ui/pembuat-panduan/potret.py retail          satu kelompok
  python -X utf8 packages/ui/pembuat-panduan/potret.py                 semua

Butuh dashboard contoh menyala di 3104. Gagal kalau nama tombol di panduan tidak kelihatan di layarnya.
"""
import io, json, pathlib, re, subprocess, sys
from PIL import Image
from playwright.sync_api import sync_playwright
from adegan import ADEGAN

AKAR = pathlib.Path(__file__).resolve().parents[3]
KE = AKAR / "apps/web/public/panduan"
ALAMAT = "http://localhost:3104"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
ALAT = {"hp": (390, 780, 2), "laptop": (1280, 800, 1.5)}
GAYA = "nextjs-portal,[data-nextjs-toast]{display:none!important} *{caret-color:transparent!important;scrollbar-width:none!important}"
LINGKAR = """e=>{const r=e.getBoundingClientRect(),b=5,d=document.createElement('div');d.id='lingkar-panduan';
Object.assign(d.style,{position:'fixed',left:r.left-b+'px',top:r.top-b+'px',width:r.width+2*b+'px',height:r.height+2*b+'px',border:'4px solid #ff6b54',borderRadius:(Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius)||16,r.height/2)+b)+'px',boxSizing:'border-box',zIndex:2147483647,pointerEvents:'none'});
const q=document.querySelectorAll('[role=dialog]');(q[q.length-1]?.contains(e)?q[q.length-1].parentElement:document.body).append(d)}"""


def isi_panduan():
    x = subprocess.run(["node", str(pathlib.Path(__file__).with_name("cek.mjs")), "--isi"], capture_output=True, text=True, encoding="utf-8", cwd=AKAR)
    if x.returncode: sys.exit(x.stderr)
    return json.loads(x.stdout)


class Layar:
    def __init__(s, b, alat):
        s.alat, (w, h, skala) = alat, ALAT[alat]
        s.g = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=skala, reduced_motion="reduce", locale="id-ID", timezone_id="Asia/Jakarta").new_page()
        s.g.set_default_timeout(9000)

    def mulai(s, usaha):
        g = s.g
        g.goto(ALAMAT + "/masuk", timeout=60000)
        t = g.get_by_role("button", name="Toko Bu Sari" if usaha.startswith("jenis:") else usaha)
        g.get_by_role("button", name="Lihat semua contoh").click()
        if usaha.startswith("jenis:"):
            # Usaha kosong dari jenis apa pun. Alatnya dititip ke komponen pemilih contoh, jadi diambil dari sana.
            if not t.first.evaluate("(e,k)=>{let f=e[Object.keys(e).find(x=>x.startsWith('__reactFiber'))];while(f&&!f.memoizedProps?.alat?.bukaJenis)f=f.return;return f.memoizedProps.alat.bukaJenis(k)}", usaha[6:]): raise SystemExit(f"  Jenis usaha '{usaha[6:]}' tidak dikenal")
            g.goto(ALAMAT + "/ringkasan")
        else: t.first.click()
        g.wait_for_url("**/ringkasan", timeout=60000)
        try: g.get_by_role("button", name="Nanti aja").click(timeout=6000)
        except Exception: pass
        s.diam()

    def diam(s):
        s.g.wait_for_timeout(700); s.g.add_style_tag(content=GAYA)

    def ruang(s):
        d = s.g.locator("[role=dialog]:visible")
        return d.last if d.count() else s.g.locator("body")

    def cari(s, nama, persis=True):
        """Tombol dengan nama persis dulu, baru yang namanya diawali begitu."""
        r = s.ruang()
        for p in (re.compile(rf"^\s*{re.escape(nama)}\s*$"), re.compile(rf"^\s*(\w{{2}}\s+)?{re.escape(nama)}\b")):
            for peran in ("button", "link", "radio", "tab", "checkbox", "switch"):
                for e in r.get_by_role(peran, name=p).all():
                    if e.is_visible(): return e
        for e in r.get_by_text(nama, exact=True).all():
            if e.is_visible():
                luar = e.locator("xpath=ancestor-or-self::*[self::button or self::a or self::label][1]")
                return luar if luar.count() else e
        raise SystemExit(f"  GAGAL [{s.alat}]: '{nama}' tidak ada di layar. Yang ada: " + ", ".join(sorted({t.strip().split(chr(10))[0] for t in r.get_by_role("button").all_inner_texts() if t.strip()}))[:600])

    def jalan(s, l):
        g, (apa, *isi) = s.g, l
        if apa in ALAT: return s.jalan(isi[0]) if apa == s.alat else None
        if apa == "lainnya":
            if s.alat == "hp": s.cari("Lainnya").click()
        elif apa == "menu":
            bawah = g.locator("nav:visible").last.get_by_role("link", name=re.compile(rf"^\s*{re.escape(isi[0])}\b"))
            if not g.locator("[role=dialog]:visible").count() and s.alat == "hp" and not bawah.count(): s.cari("Lainnya").click(); g.wait_for_timeout(500)
            s.cari(isi[0]).click()
            g.wait_for_timeout(1200); g.evaluate("scrollTo(0,0)")
        elif apa == "tekan":
            e = s.cari(isi[0])
            try: e.click(timeout=2500)
            except Exception: e.click(force=True)  # radio asli ketutup tulisannya sendiri
        elif apa == "isi": s.ruang().get_by_label(isi[0]).first.fill(isi[1])
        elif apa == "pilih": s.ruang().get_by_label(isi[0]).first.select_option(label=isi[1])
        elif apa == "gulir": s.cari(isi[0]).evaluate("e=>e.scrollIntoView({block:'center'})")
        elif apa == "nyala":
            e = s.ruang().get_by_role("switch", name=re.compile(isi[0])).first; e.evaluate("e=>e.scrollIntoView({block:'center'})")
            if e.get_attribute("aria-checked") != "true": e.click()
        elif apa == "tunggu": g.wait_for_timeout(isi[0] * 1000)
        elif apa == "buka": g.goto(ALAMAT + isi[0])
        else: raise SystemExit(f"  Langkah '{apa}' tidak dikenal")
        s.diam()

    def potret(s, lingkar, wajib, ke):
        g = s.g
        g.evaluate("document.activeElement?.blur()")
        nama = lingkar[s.alat == "laptop"] if isinstance(lingkar, tuple) else lingkar
        for w in wajib: s.cari_teks(w)
        if nama:
            e = s.cari(nama); k = e.bounding_box(); v = g.viewport_size
            if k["y"] < 0 or k["y"] + k["height"] > v["height"]: e.evaluate("e=>e.scrollIntoView({block:'center'})"); g.wait_for_timeout(300)
            e.evaluate(LINGKAR)
        ke.parent.mkdir(parents=True, exist_ok=True)
        Image.open(io.BytesIO(g.screenshot())).convert("RGB").save(ke, "WEBP", quality=80, method=6)
        g.evaluate("document.getElementById('lingkar-panduan')?.remove()")

    def cari_teks(s, w):
        if not any(e.is_visible() for e in s.g.get_by_text(re.compile(rf"\s*{re.escape(w)}\b")).all()): raise SystemExit(f"  GAGAL [{s.alat}]: panduannya menyebut '{w}', tapi tidak kelihatan di layar")


def main():
    mau = sys.argv[1] if len(sys.argv) > 1 else ""
    semua = isi_panduan(); salah = 0
    pilih = [k for k in ADEGAN if not mau or k == mau or k.startswith(mau + "/")]
    if not pilih: sys.exit(f"Adegan '{mau}' belum ada di adegan.py")
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME)
        for kunci in pilih:
            langkah = {l["gambar"]: l for l in semua.get(kunci, []) if l.get("gambar")}
            for alat in ALAT:
                l = Layar(b, alat)
                try:
                    l.mulai(ADEGAN[kunci]["usaha"])
                    for nama, aksi, lingkar in ADEGAN[kunci]["gambar"]:
                        if nama not in langkah: raise SystemExit(f"  GAGAL: gambar '{nama}' tidak dipakai di panduan {kunci}")
                        for a in aksi: l.jalan(a)
                        t = langkah[nama]; teks = (alat == "laptop" and t.get("laptop")) or t["teks"]
                        l.potret(lingkar, re.findall(r"\*\*(.+?)\*\*", teks), KE / f"{kunci}-{nama}-{alat}.webp")
                    print("beres", kunci, alat, flush=True)
                except (SystemExit, Exception) as e: salah += 1; print("SALAH", kunci, alat, str(e)[:700], flush=True)
                l.g.context.close()
        b.close()
    sys.exit(1 if salah else 0)


main()
