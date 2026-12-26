"""Membuat gambar 3D BantuUMKM dari benda.js.

  python -X utf8 buat.py kopi,toko           coba cepat, hasilnya di folder sementara
  python -X utf8 buat.py kopi --simpan       halus, ditulis ke packages/ui/gambar

Butuh Chrome dan Pillow.
"""
import functools, http.server, io, os, pathlib, subprocess, sys, tempfile, threading, time
from PIL import Image

SINI = pathlib.Path(__file__).parent
simpan = '--simpan' in sys.argv
nama = next((a for a in sys.argv[1:] if not a.startswith('-')), '')
if not nama:
    sys.exit(__doc__)
hasil = {}


class Pintu(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        hasil[os.path.basename(self.path)] = self.rfile.read(int(self.headers['Content-Length']))
        self.send_response(204)
        self.end_headers()

    def log_message(self, *a):
        pass


pintu = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Pintu, directory=str(SINI)))
threading.Thread(target=pintu.serve_forever, daemon=True).start()
chrome = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
sampel, sisi = (300, 1000) if simpan else (48, 420)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profil:
    p = subprocess.Popen([chrome, '--headless=new', f'--user-data-dir={profil}', '--no-first-run', '--use-angle=d3d11', '--force_high_performance_gpu', '--window-size=600,600',
                          f'http://127.0.0.1:{pintu.server_port}/index.html?spp={sampel}&n={sisi}&o={nama}'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    batas = time.time() + 560
    while 'log.txt' not in hasil and time.time() < batas:
        time.sleep(0.5)
    p.kill()
    p.wait()
print(hasil.pop('log.txt', b'Kelamaan, dihentikan.').decode())

tujuan = SINI.parent / 'gambar' if simpan else pathlib.Path(tempfile.gettempdir()) / 'gambar-bantuumkm'
tujuan.mkdir(exist_ok=True)
for berkas, isi in hasil.items():
    m = Image.open(io.BytesIO(isi)).convert('RGBA')
    k = m.getbbox()
    if not k:
        print(berkas, 'kosong')
        continue
    if k[0] == 0 or k[1] == 0 or k[2] == m.width or k[3] == m.height:
        print(berkas, 'kepotong di tepi. Kecilkan bendanya, atau tambah namanya di daftar FOV di index.html.')
    lebar, tinggi = k[2] - k[0], k[3] - k[1]
    sisi_baru = int(max(lebar, tinggi) * 1.04)
    kotak = Image.new('RGBA', (sisi_baru, sisi_baru))
    kotak.paste(m.crop(k), ((sisi_baru - lebar) // 2, (sisi_baru - tinggi) // 2))
    kotak = kotak.convert('RGBa')
    for akhiran, w in (('', 640), ('-kecil', 200)):
        ke = tujuan / (berkas[:-4] + akhiran + '.webp')
        kotak.resize((w, w), Image.LANCZOS).convert('RGBA').save(ke, quality=86, method=6)
        print(ke, os.path.getsize(ke) // 1024, 'KB')
