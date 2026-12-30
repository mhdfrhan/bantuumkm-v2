package backoffice

import (
	"context"

	"github.com/google/uuid"

	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
)

// call adalah satu fungsi di LayananAdmin. Yang tidak punya baris di calls tidak bisa dipanggil sama sekali.
type call struct {
	// menu bisa beberapa, dipisah garis tegak. Kosong berarti fungsinya memeriksa haknya sendiri dari isinya.
	menu, need string
	special    string
	code       bool // minta kode autentikator yang masih baru
	write      bool
	size       int64
	// open jalan tanpa sesi yang sudah masuk, atau mengatur transaksinya sendiri.
	open func(a *args) func(context.Context, *Service, *Visit, call) (any, error)
	run  func(a *args) func(*Desk) (any, error)
}

func (c call) allowed(d *Desk) error {
	switch {
	case c.menu != "" && !d.can(c.menu, c.need), c.special != "" && !d.special(c.special):
		return noAccess
	case c.code && !d.coded:
		return needCode
	}
	return nil
}

const (
	smallBody   = 64 << 10
	articleBody = 1 << 20
	imageBody   = 4 << 20
)

type (
	plain = func(context.Context, *Service, *Visit, call) (any, error)
	desk  = func(*Desk) (any, error)
)

// calls menulis siapa boleh memanggil apa. contracts/openapi-admin.yaml dijaga sama dengan daftar ini oleh uji.
var calls map[string]call

func init() {
	calls = map[string]call{
		/* Masuk */
		"masuk": {open: func(a *args) plain {
			email, password := a.text(0), a.text(1)
			return func(ctx context.Context, s *Service, v *Visit, _ call) (any, error) {
				return nil, s.login(ctx, v, email, password)
			}
		}},
		"kodeMasuk": {open: func(a *args) plain {
			code := a.text(0)
			return func(ctx context.Context, s *Service, v *Visit, _ call) (any, error) {
				if err := s.enterCode(ctx, v, code); err != nil {
					return nil, err
				}
				return s.info(ctx, v)
			}
		}},
		"kodeBaru": {open: func(a *args) plain {
			code := a.text(0)
			return func(ctx context.Context, s *Service, v *Visit, _ call) (any, error) {
				if err := s.freshCode(ctx, v, code); err != nil {
					return nil, err
				}
				return s.info(ctx, v)
			}
		}},
		"sesi": {open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, _ call) (any, error) { return s.info(ctx, v) }
		}},
		"keluar": {open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, _ call) (any, error) { return nil, s.logout(ctx, v) }
		}},
		"bukaUndangan": {open: func(a *args) plain {
			code := a.text(0)
			return func(ctx context.Context, s *Service, v *Visit, _ call) (any, error) {
				return s.openInvite(ctx, v, code)
			}
		}},
		"siapkanAkun": {open: func(a *args) plain {
			code, password, digits := a.text(0), a.text(1), a.text(2)
			return func(ctx context.Context, s *Service, v *Visit, _ call) (any, error) {
				return s.setUp(ctx, v, code, password, digits)
			}
		}},
		"sentuh":  {run: func(*args) desk { return func(*Desk) (any, error) { return nil, nil } }},
		"beranda": {run: func(*args) desk { return (*Desk).home }},

		/* Isi semua menu. Haknya ikut koleksinya, diperiksa di dalam. */
		"semua": {run: func(a *args) desk { k := a.text(0); return func(d *Desk) (any, error) { return d.all(k) } }},
		"simpan": {write: true, run: func(a *args) desk {
			var id *string
			var change settings.Object
			var o saveOptions
			k := a.text(0)
			a.into(1, &id)
			a.into(2, &change)
			a.into(3, &o)
			return func(d *Desk) (any, error) { return d.save(k, id, change, o) }
		}},
		"hapus": {write: true, run: func(a *args) desk {
			k, id, why := a.text(0), a.text(1), a.text(2)
			return func(d *Desk) (any, error) { return d.remove(k, id, why) }
		}},
		"kembalikan": {write: true, run: func(a *args) desk {
			id, force := a.id(0), a.flag(1)
			return func(d *Desk) (any, error) { return nil, d.restore(id, force) }
		}},
		"catatan": {menu: "catatan", need: "lihat", run: func(*args) desk { return func(d *Desk) (any, error) { return d.entries(2000) } }},
		"antrean": {run: func(*args) desk { return (*Desk).queue }},
		"putuskan": {write: true, run: func(a *args) desk {
			id, yes := a.id(0), a.flag(1)
			return func(d *Desk) (any, error) { return nil, d.decide(id, yes) }
		}},
		"sampah": {run: func(*args) desk { return func(d *Desk) (any, error) { return d.trash() } }},
		"pulihkan": {write: true, run: func(a *args) desk {
			k, id := a.text(0), a.text(1)
			return func(d *Desk) (any, error) { return nil, d.unbury(k, id) }
		}},
		"buang": {write: true, code: true, run: func(a *args) desk {
			k, id := a.text(0), a.text(1)
			return func(d *Desk) (any, error) { return nil, d.purge(k, id) }
		}},
		"undang": {menu: "tim", need: "atur", code: true, write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.invite(id) }
		}},

		/* Pesan dari situs */
		"daftarSurat": {menu: "tiket", need: "lihat", run: func(*args) desk { return func(d *Desk) (any, error) { return d.letters(nil) } }},
		"tandaiSurat": {menu: "tiket", need: "ubah", write: true, run: func(a *args) desk {
			id, done := a.id(0), a.flag(1)
			return func(d *Desk) (any, error) { return d.settleLetter(id, done) }
		}},

		/* Toko online */
		"daftarToko": {menu: "usaha", need: "lihat", run: func(*args) desk { return func(d *Desk) (any, error) { return d.shops(nil) } }},
		"barangToko": {menu: "usaha", need: "lihat", run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.shopItems(id) }
		}},
		"fotoToko": {menu: "usaha", need: "lihat", run: func(a *args) desk {
			id, image := a.id(0), a.id(1)
			return func(d *Desk) (any, error) { return d.shopPicture(id, image) }
		}},
		"putuskanToko": {menu: "usaha", need: "ubah", write: true, run: func(a *args) desk {
			id, in := a.id(0), shopDecision{}
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.decideShop(id, in) }
		}},
		"cekLaporanToko": {menu: "usaha", need: "ubah", write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.ignoreReports(id) }
		}},

		/* Usaha */
		"daftarUsaha": {menu: "usaha|tagihan|tiket|paket|perangkat", need: "lihat", run: func(*args) desk { return func(d *Desk) (any, error) { return d.tenants(nil) } }},
		"buatUsaha": {menu: "usaha", need: "ubah", write: true, run: func(a *args) desk {
			var in newTenant
			a.into(0, &in)
			return func(d *Desk) (any, error) { return d.create(in) }
		}},
		// Parameter ketiga, siklus, tidak dipakai: pindah paket tidak mengubah sampai kapan masa yang sudah dibayar.
		"pindahPaket": {menu: "usaha", need: "ubah", code: true, write: true, run: func(a *args) desk {
			id, key, why := a.id(0), a.text(1), a.text(3)
			return func(d *Desk) (any, error) { return d.movePlan(id, key, why) }
		}},
		"perpanjang": {menu: "usaha", need: "ubah", write: true, run: func(a *args) desk {
			id, days, why := a.id(0), a.number(1), a.text(2)
			return func(d *Desk) (any, error) { return d.extend(id, days, why) }
		}},
		"hentikan": {menu: "usaha", need: "atur", code: true, write: true, run: func(a *args) desk {
			id, why := a.id(0), a.text(1)
			return func(d *Desk) (any, error) { return d.stop(id, why) }
		}},
		"lanjutkan": {menu: "usaha", need: "atur", code: true, write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.resume(id) }
		}},
		"hapusUsaha": {menu: "usaha", need: "atur", code: true, write: true, run: func(a *args) desk {
			id, why := a.id(0), a.text(1)
			return func(d *Desk) (any, error) { return d.removeTenant(id, why) }
		}},
		"pulihkanUsaha": {menu: "usaha", need: "atur", code: true, write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.restoreTenant(id) }
		}},
		"bantuAkun": {menu: "usaha", need: "lihat", special: "data_usaha", code: true, write: true, run: func(a *args) desk {
			id, what := a.id(0), a.text(1)
			return func(d *Desk) (any, error) { return d.helpAccount(id, what) }
		}},
		"bantuanMasuk": {menu: "usaha", need: "lihat", special: "data_usaha", run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.showRescue(id) }
		}},
		"mintaBantuanMasuk": {menu: "usaha", need: "lihat", special: "data_usaha", code: true, write: true, run: func(a *args) desk {
			id, why := a.id(0), a.text(1)
			return func(d *Desk) (any, error) { return d.askRescue(id, why) }
		}},
		"putuskanBantuanMasuk": {menu: "usaha", need: "lihat", special: "data_usaha", code: true, write: true, run: func(a *args) desk {
			id, yes := a.id(0), a.flag(1)
			return func(d *Desk) (any, error) { return d.decideRescue(id, yes) }
		}},
		"kodeBantuanMasuk": {menu: "usaha", need: "lihat", special: "data_usaha", code: true, write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.rescueCode(id) }
		}},

		/* Uang */
		"terbitkan": {menu: "tagihan", need: "ubah", write: true, run: func(a *args) desk {
			var in newInvoice
			a.into(0, &in)
			return func(d *Desk) (any, error) { return d.issue(in) }
		}},
		"lunasi": {menu: "tagihan", need: "ubah", code: true, write: true, run: func(a *args) desk {
			id, how := a.id(0), a.text(1)
			return func(d *Desk) (any, error) { return d.paid(id, how) }
		}},
		"cekBayar": {menu: "tagihan", need: "ubah", code: true, open: func(a *args) plain {
			id := a.id(0)
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) { return s.checkPay(ctx, v, c, id) }
		}},
		"pasangUlang": {menu: "tagihan", need: "ubah", code: true, write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.settle(id) }
		}},
		// Yang uangnya sudah masuk butuh hak atur, diperiksa di dalamnya.
		"batalkanTagihan": {menu: "tagihan", need: "ubah", code: true, write: true, run: func(a *args) desk {
			id, why, take := a.id(0), a.text(1), a.flag(2)
			amount := a.rupiah(3, "jumlah")
			return func(d *Desk) (any, error) { return d.void(id, why, take, amount) }
		}},
		"kirimUangBalik": {menu: "tagihan", need: "atur", code: true, write: true, run: func(a *args) desk {
			id, how, proof := a.id(0), a.text(1), a.text(2)
			return func(d *Desk) (any, error) { return d.backSent(id, how, proof) }
		}},
		"ulangUangBalik": {menu: "tagihan", need: "atur", code: true, write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) {
				return d.moveBack(id, "Uang balik gagal terkirim", func(t billing.Team, q *dbgen.RefundRequest, tenant uuid.UUID) error {
					return t.Bounced(d.ctx, q, tenant, id)
				})
			}
		}},
		"batalUangBalik": {menu: "tagihan", need: "atur", code: true, write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) {
				return d.moveBack(id, "Nggak jadi balikin uang", func(t billing.Team, q *dbgen.RefundRequest, tenant uuid.UUID) error {
					return t.Dropped(d.ctx, q, tenant, id)
				})
			}
		}},
		"daftarUangBalik": {menu: "tagihan", need: "lihat", run: func(*args) desk { return func(d *Desk) (any, error) { return d.backs(nil) } }},
		"bukaUangBalik": {menu: "tagihan", need: "lihat", run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.openBack(id) }
		}},
		"ambilUangBalik": {menu: "tagihan", need: "ubah", write: true, run: func(a *args) desk {
			id, version := a.id(0), int32(a.number(1))
			return func(d *Desk) (any, error) { return d.takeBack(id, version) }
		}},
		"ringkasUangBalik": {menu: "tagihan", need: "ubah", open: func(a *args) plain {
			id := a.id(0)
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) { return s.sumUp(ctx, v, c, id) }
		}},
		"putuskanUangBalik": {menu: "tagihan", need: "atur", code: true, write: true, run: func(a *args) desk {
			var in backVerdict
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.decideBack(id, in) }
		}},
		"bukaRekening": {menu: "tagihan", need: "atur", code: true, write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.openAccount(id) }
		}},
		"daftarPencairan": {menu: "tagihan", need: "lihat", run: func(*args) desk { return func(d *Desk) (any, error) { return d.payouts() } }},
		"putuskanPencairan": {menu: "tagihan", need: "atur", code: true, write: true, run: func(a *args) desk {
			var in payoutVerdict
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.decidePayout(id, in) }
		}},
		"kirimPencairan": {menu: "tagihan", need: "atur", code: true, write: true, run: func(a *args) desk {
			var in sentInput
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.sendPayout(id, in) }
		}},
		"gagalPencairan": {menu: "tagihan", need: "atur", code: true, write: true, run: func(a *args) desk {
			id, why, version := a.id(0), a.text(1), int32(a.number(2))
			return func(d *Desk) (any, error) { return d.failPayout(id, why, version) }
		}},
		"caraBayar":  {menu: "tagihan", need: "lihat", run: func(*args) desk { return (*Desk).payWays }},
		"pendapatan": {menu: "tagihan", need: "lihat", run: func(*args) desk { return (*Desk).income }},
		"untung": {menu: "tagihan", need: "lihat", run: func(a *args) desk {
			months := a.number(0)
			return func(d *Desk) (any, error) { return d.profit(months) }
		}},
		"aturModal": {menu: "tagihan", need: "ubah", code: true, write: true, run: func(a *args) desk {
			var in costInput
			a.into(0, &in)
			return func(d *Desk) (any, error) { return d.setCost(in) }
		}},
		"daftarPengeluaran": {menu: "tagihan", need: "lihat", run: func(*args) desk { return (*Desk).spendingList }},
		"catatPengeluaran": {menu: "tagihan", need: "ubah", code: true, write: true, run: func(a *args) desk {
			var in spendingInput
			a.into(0, &in)
			return func(d *Desk) (any, error) { return d.addSpending(in) }
		}},
		"hentikanPengeluaran": {menu: "tagihan", need: "ubah", code: true, write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.stopSpending(id) }
		}},
		"batalkanPengeluaran": {menu: "tagihan", need: "ubah", code: true, write: true, run: func(a *args) desk {
			id, why := a.id(0), a.text(1)
			return func(d *Desk) (any, error) { return d.cancelSpending(id, why) }
		}},

		/* Fitur tambahan dan modul khusus */
		"majukanKhusus": {menu: "paket", need: "ubah", code: true, write: true, run: func(a *args) desk {
			id, to, why := a.id(0), a.text(1), a.text(2)
			return func(d *Desk) (any, error) { return d.moveOffer(id, to, why) }
		}},
		"kerjakanKhusus": {menu: "paket", need: "ubah", write: true, run: func(a *args) desk {
			var in offerWork
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.workOffer(id, in) }
		}},
		"pantauTambahan": {menu: "paket|usaha", need: "lihat", run: func(*args) desk { return (*Desk).watchAddons }},
		"pasangTambahan": {menu: "usaha", need: "ubah", code: true, write: true, run: func(a *args) desk {
			var in gift
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.give(id, in) }
		}},
		"aturPunya": {menu: "usaha", need: "ubah", code: true, write: true, run: func(a *args) desk {
			var in struct {
				Reason string `json:"alasan"`
				Days   int    `json:"hari"`
			}
			id, what := a.id(0), a.text(1)
			a.into(2, &in)
			return func(d *Desk) (any, error) {
				if what == "lepas" && !d.can("usaha", "atur") {
					return nil, noAccess
				}
				return d.manageGrant(id, what, in.Reason, in.Days)
			}
		}},
		"koreksiKuota": {menu: "usaha", need: "ubah", code: true, write: true, run: func(a *args) desk {
			id, sku, n, why := a.id(0), a.text(1), a.number(2), a.text(3)
			return func(d *Desk) (any, error) { return d.fixCredit(id, sku, n, why) }
		}},
		"aturSaran": {menu: "jenis", need: "ubah", write: true, run: func(a *args) desk {
			var kinds []string
			sku := a.text(0)
			a.into(1, &kinds)
			return func(d *Desk) (any, error) { return d.suggest(sku, kinds) }
		}},

		/* Sesi Bantuan atur usaha */
		"aturSesi": {menu: "tiket", need: "ubah", write: true, run: func(a *args) desk {
			var in setupStep
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.setup(id, in) }
		}},

		/* Perangkat */
		"hargaiPesanan": {menu: "perangkat", need: "ubah", write: true, run: func(a *args) desk {
			var in orderInput
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.quote(id, in) }
		}},
		"tolakPesanan": {menu: "perangkat", need: "ubah", write: true, run: func(a *args) desk {
			id, why := a.id(0), a.text(1)
			return func(d *Desk) (any, error) { return d.refuseOrder(id, why) }
		}},
		"bikinPesanan": {menu: "perangkat", need: "ubah", write: true, run: func(a *args) desk {
			var in orderInput
			a.into(0, &in)
			return func(d *Desk) (any, error) { return d.makeOrder(in) }
		}},
		"majukanPesanan": {menu: "perangkat", need: "ubah", write: true, run: func(a *args) desk {
			var in orderStep
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.advance(id, in) }
		}},
		"betulinBeli": {menu: "perangkat", need: "ubah", write: true, run: func(a *args) desk {
			var in supply
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.fixSupply(id, in) }
		}},
		"centangUji": {menu: "perangkat", need: "ubah", write: true, run: func(a *args) desk {
			id, at, done := a.id(0), a.number(1), a.flag(2)
			return func(d *Desk) (any, error) { return d.tick(id, at, done) }
		}},
		"klaimGaransi": {menu: "perangkat", need: "ubah", write: true, run: func(a *args) desk {
			var in claimInput
			id := a.id(0)
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.claim(id, in) }
		}},
		"jawabKlaim": {menu: "perangkat", need: "ubah", write: true, run: func(a *args) desk {
			var in claimAnswer
			id, claim := a.id(0), a.id(1)
			a.into(2, &in)
			return func(d *Desk) (any, error) { return d.answerClaim(id, claim, in) }
		}},

		/* Artikel */
		"daftarArtikel": {menu: "artikel", need: "lihat", run: func(*args) desk { return (*Desk).articles }},
		"bukaArtikel": {menu: "artikel", need: "lihat", run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return d.openArticle(id) }
		}},
		"simpanArtikel": {menu: "artikel", need: "ubah", write: true, size: articleBody, run: func(a *args) desk {
			var in articleInput
			if len(a.raw) > 0 && string(a.raw[0]) != "null" {
				id := a.id(0)
				a.into(1, &in)
				return func(d *Desk) (any, error) { return d.saveArticle(&id, in) }
			}
			a.into(1, &in)
			return func(d *Desk) (any, error) { return d.saveArticle(nil, in) }
		}},
		"aturArtikel": {menu: "artikel", need: "ubah", write: true, run: func(a *args) desk {
			id, what := a.id(0), a.text(1)
			return func(d *Desk) (any, error) { return nil, d.moveArticle(id, what) }
		}},
		"unggahPoster": {menu: "tulisan", need: "ubah", size: imageBody, run: func(a *args) desk {
			jpeg := a.text(0)
			return func(d *Desk) (any, error) { return d.upload(jpeg) }
		}},
		"unggahGambar": {menu: "artikel", need: "ubah", size: imageBody, run: func(a *args) desk {
			jpeg := a.text(0)
			return func(d *Desk) (any, error) { return d.upload(jpeg) }
		}},

		/* Server */
		"keadaanServer":  {menu: "kesehatan", need: "lihat", run: func(*args) desk { return (*Desk).health }},
		"daftarCadangan": {menu: "kesehatan", need: "lihat", run: func(*args) desk { return (*Desk).backups }},
		"buatCadangan": {menu: "kesehatan", need: "ubah", open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) { return s.makeBackup(ctx, v, c) }
		}},
		"cekCadangan": {menu: "kesehatan", need: "ubah", open: func(a *args) plain {
			id := a.id(0)
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.checkBackup(ctx, v, c, id)
			}
		}},
		"daftarPerawatan": {menu: "kesehatan", need: "lihat", run: func(*args) desk { return (*Desk).upkeeps }},
		"rawatSekarang": {menu: "kesehatan", need: "atur", code: true, open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) { return s.maintainNow(ctx, v, c) }
		}},

		/* Nomor WA buat kode lupa kata sandi */
		"keadaanWa": {menu: "sistem", need: "lihat", open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waShow(ctx, v, c, s.codeLine())
			}
		}},
		"sambungkanWa": {menu: "sistem", need: "atur", code: true, open: func(a *args) plain {
			phone := a.text(0)
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waPair(ctx, v, c, s.codeLine(), phone)
			}
		}},
		"lepasWa": {menu: "sistem", need: "atur", code: true, open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waLeave(ctx, v, c, s.codeLine())
			}
		}},
		"nyalakanWa": {menu: "sistem", need: "atur", code: true, open: func(a *args) plain {
			on := a.flag(0)
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waSwitch(ctx, v, c, s.codeLine(), on)
			}
		}},
		"cobaWa": {menu: "sistem", need: "atur", open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waTry(ctx, v, c, s.codeLine())
			}
		}},

		/* Nomor WA buat obrolan, dijawab AI */
		"keadaanObrolan": {menu: "sistem", need: "lihat", open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waShow(ctx, v, c, s.chatLine())
			}
		}},
		"sambungkanObrolan": {menu: "sistem", need: "atur", code: true, open: func(a *args) plain {
			phone := a.text(0)
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waPair(ctx, v, c, s.chatLine(), phone)
			}
		}},
		"lepasObrolan": {menu: "sistem", need: "atur", code: true, open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waLeave(ctx, v, c, s.chatLine())
			}
		}},
		"nyalakanObrolan": {menu: "sistem", need: "atur", code: true, open: func(a *args) plain {
			on := a.flag(0)
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waSwitch(ctx, v, c, s.chatLine(), on)
			}
		}},
		"aturJamObrolan": {menu: "sistem", need: "ubah", write: true, run: func(a *args) desk {
			always := a.flag(0)
			var h ChatHours
			a.into(1, &h)
			return func(d *Desk) (any, error) { return d.chatHours(h, always) }
		}},
		"cobaObrolan": {menu: "sistem", need: "atur", open: func(*args) plain {
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.waTry(ctx, v, c, s.chatLine())
			}
		}},

		"daftarTanyaWa": {menu: "tiket|tulisan", need: "lihat", run: func(*args) desk { return (*Desk).chatQuestions }},
		"beresTanyaWa": {menu: "tiket|tulisan", need: "ubah", write: true, run: func(a *args) desk {
			id := a.id(0)
			return func(d *Desk) (any, error) { return nil, d.settleQuestion(id) }
		}},

		/* Jawaban AI */
		"bahanAi": {menu: "tulisan", need: "lihat", run: func(*args) desk { return (*Desk).guideState }},
		"cobaAi": {menu: "tulisan", need: "ubah", open: func(a *args) plain {
			question := a.text(0)
			return func(ctx context.Context, s *Service, v *Visit, c call) (any, error) {
				return s.guideTry(ctx, v, c, question)
			}
		}},

		"catatUnduh": {special: "unduh", code: true, run: func(a *args) desk {
			what := cut(a.text(0), 80)
			return func(d *Desk) (any, error) {
				if what == "" {
					return nil, badArgs
				}
				_, err := d.log(line{menu: "catatan", action: "unduh", text: "Unduh " + what})
				return nil, err
			}
		}},
	}
}
