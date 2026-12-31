package reporting

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/workspace"
)

const activityPage = 100

// Activity dibaca dari jejak yang ditulis bareng perubahannya, jadi tidak ada yang bisa terlewat atau dihapus dari layar.
func (s Service) Activity(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, cursor *string) (out contract.ActivityPage, err error) {
	out.Items = []contract.Activity{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = open(ctx, s.DB, c, tenant, business, nil, access.StaffRead, func(ctx context.Context, w scope) error {
		a, all := w.Actor.In(business)
		cost := len(w.where(access.CostRead)) == len(w.outlets)
		rows, err := w.ListActivity(ctx, dbgen.ListActivityParams{TenantID: tenant, BusinessID: business, Whole: all && a.Grant.Owner, Outlets: w.where(), Before: page.Before, BeforeID: page.ID, Size: activityPage})
		if err != nil || len(rows) == 0 {
			return err
		}
		for _, r := range rows {
			var x entry
			if err := json.Unmarshal(r.Changes, &x); err != nil {
				return err
			}
			x.person, x.cost = r.Person, cost
			out.Items = append(out.Items, contract.Activity{Id: r.ID, At: r.OccurredAt, Actor: r.Actor, Text: x.text(r.Action), Outlet: r.Outlet})
		}
		last := rows[len(rows)-1]
		out.Next = workspace.Next(len(rows) == activityPage, last.OccurredAt, last.ID)
		return nil
	})
	return out, err
}

type entry struct {
	Before, After map[string]any
	person        string
	cost          bool
}

func pick(m map[string]any, key string) string { s, _ := m[key].(string); return s }

// say mengambil isian sesudahnya, atau sebelumnya kalau tidak ada.
func (e entry) say(key string) string {
	if s := pick(e.After, key); s != "" {
		return s
	}
	return pick(e.Before, key)
}

func rupiah(s string) string {
	n, err := money.ParseRupiah(strings.TrimPrefix(s, "-"))
	if err != nil {
		return ""
	}
	return n.Text()
}

func (e entry) money(key string) string { return rupiah(e.say(key)) }

// buy menyembunyikan harga belinya dari yang tidak boleh melihat modal.
func (e entry) buy(key string) string {
	if n := e.money(key); e.cost && n != "" {
		return " " + n
	}
	return ""
}

func (e entry) because() string {
	if s := e.say("reason"); s != "" {
		return ": " + s
	}
	return ""
}

func (e entry) on(key string) bool { b, _ := e.After[key].(bool); return b }

var trashed = map[string]string{
	"customer": "pelanggan", "supplier": "pemasok", "product": "barang", "recurring": "biaya rutin", "cart": "keranjang", "outlet": "cabang", "role": "peran", "staff": "karyawan", "order": "kerjaan", "class": "kelas",
}

// text menulis satu kejadian dengan kalimat biasa. Jejak baru wajib ditambah di sini, dijaga TestEveryActionHasText.
func (e entry) text(action string) string {
	name, who := e.say("name"), e.person
	kind, verb, _ := strings.Cut(action, ".")
	if thing, ok := trashed[kind]; ok {
		if kind == "staff" {
			name = who
		}
		if kind == "recurring" {
			name = e.say("description")
		}
		if kind == "order" {
			name = strings.TrimSpace(e.say("number") + " " + e.say("title"))
		}
		label := strings.TrimSpace(thing + " " + name)
		switch verb {
		case "delete":
			return "Buang " + label + " ke Sampah"
		case "restore":
			return "Pulihin " + label + " dari Sampah"
		case "purge":
			return "Hapus " + thing + " selamanya"
		}
	}
	switch action {
	case "business.edit":
		return "Ubah nama atau isi nota usaha"
	case "business.pricing":
		return "Atur kelompok harga"
	case "business.containers":
		return "Atur daftar wadah"
	case "business.points":
		return "Atur poin pelanggan"
	case "business.charges":
		return "Atur biaya di nota"
	case "business.template":
		t, _ := catalog.FindTemplate(e.say("template_id"))
		return "Ganti jenis usaha jadi " + t.Name
	case "logo.set":
		return "Ganti logo di nota"
	case "logo.drop":
		return "Lepas logo dari nota"
	case "business.flows", "outlet.flows":
		where, chosen := "Cara usaha", []string{}
		if action == "outlet.flows" {
			where = "Cara cabang " + name
		}
		keys, _ := e.After["flows"].([]any)
		for _, k := range keys {
			f, _ := catalog.FindFlow(fmt.Sprint(k))
			chosen = append(chosen, f.Name)
		}
		if len(chosen) == 0 {
			return where + " balik ikut usahanya"
		}
		return where + " jadi " + strings.Join(chosen, " + ")
	case "order.plan":
		return "Masukin isi pesanan " + e.say("number") + " ke rencana produksi"
	case "module.set":
		for k, v := range e.After {
			if v == true {
				return "Nyalain fitur " + catalog.ModuleName(k)
			}
			return "Matiin fitur " + catalog.ModuleName(k)
		}
	case "outlet.add":
		return "Tambah cabang " + name
	case "outlet.rename":
		return "Ganti nama cabang " + pick(e.Before, "name") + " jadi " + pick(e.After, "name")
	case "outlet.settings":
		return "Atur jam buka, zona waktu, atau perangkat cabang"
	case "outlet.rest":
		if e.on("resting") {
			return "Istirahatin cabang"
		}
		return "Buka lagi cabang yang istirahat"
	case "tenant.closing":
		return "Minta usahanya ditutup dan datanya dihapus"
	case "tenant.closing_cancelled":
		return "Batalin penutupan usaha"
	case "tenant.create":
		return "Buka usaha di BantuUMKM"
	case "staff.join":
		return "Gabung lewat undangan"
	case "staff.add":
		return "Tambah karyawan " + who
	case "staff.edit":
		if active, ok := e.After["active"].(bool); ok && active != (e.Before["active"] == true) {
			if active {
				return "Aktifin lagi " + who
			}
			return "Nonaktifin " + who
		}
		return "Ubah data " + who
	case "staff.role":
		return "Ganti peran " + who + " dari " + pick(e.Before, "role") + " jadi " + pick(e.After, "role")
	case "staff.invite":
		return "Bikin undangan buat " + who
	case "role.add":
		return "Tambah peran " + name
	case "role.edit":
		return "Ubah akses peran " + name
	case "shift.open":
		return "Buka kasir, uang awal " + e.money("opening_cash")
	case "shift.close":
		return "Tutup kasir, uang dihitung " + rupiah(pick(e.After, "counted")) + e.because()
	case "cash.move":
		if strings.HasPrefix(e.say("amount"), "-") {
			return "Ambil uang laci " + e.money("amount") + e.because()
		}
		return "Tambah uang laci " + e.money("amount") + e.because()
	case "commission.rules":
		return "Atur aturan komisi"
	case "commission.split":
		return "Bagi komisi kerjaan " + e.say("number")
	case "commission.check":
		return "Cek komisi " + name + " " + e.money("amount")
	case "commission.pay":
		return "Bayar komisi " + name + " " + e.money("amount")
	case "expense.add":
		return "Catat pengeluaran " + e.say("description") + " " + e.money("amount")
	case "notify.big_expense":
		return "Ubah batas pengeluaran besar jadi " + rupiah(pick(e.After, "amount"))
	case "expense.cancel":
		return "Batalin pengeluaran " + e.say("description") + " " + e.money("amount") + e.because()
	case "recurring.edit":
		return "Ubah biaya rutin jadi " + rupiah(pick(e.After, "amount"))
	case "container.move":
		return "Catat wadah " + name
	case "customer.add":
		return "Tambah pelanggan"
	case "customer.edit":
		return "Ubah data pelanggan"
	case "customer.pay":
		return "Terima pelunasan utang " + e.money("amount")
	case "stock.set":
		return "Betulin stok " + name + " dari " + comma(pick(e.Before, "stock")) + " jadi " + comma(pick(e.After, "stock")) + e.because()
	case "stock.batches":
		return "Atur tanggal kedaluwarsa " + name + e.because()
	case "stock.damage":
		return "Catat " + name + " rusak atau hilang " + comma(e.say("quantity")) + e.because()
	case "stock.count":
		return "Hitung fisik stok"
	case "stock.send":
		return "Kirim stok " + e.say("number") + " ke " + e.say("to")
	case "stock.receive":
		if s := e.say("difference"); s != "" {
			return "Terima kiriman stok " + e.say("number") + ", ada selisih: " + s
		}
		return "Terima kiriman stok " + e.say("number")
	case "stock.cancel":
		return "Batalin kiriman stok " + e.say("number")
	case "screen.add":
		return "Pasang layar dapur " + name
	case "screen.remove":
		return "Cabut layar dapur " + name
	case "product.code":
		return "Bikin kode buat " + e.say("count") + " barang"
	case "product.add":
		if names, _ := e.After["names"].([]any); len(names) > 0 {
			first, _ := names[0].(string)
			if len(names) > 1 {
				return "Tambah " + first + " dan pilihan lainnya"
			}
			return "Tambah barang " + first
		}
		return "Tambah barang"
	case "product.import":
		return "Masukin banyak barang dari berkas"
	case "product.edit":
		from, to := pick(e.Before, "price"), pick(e.After, "price")
		switch {
		case from != to:
			return "Ubah harga " + name + " dari " + rupiah(from) + " jadi " + rupiah(to)
		case e.on("cost_changed"):
			return "Ubah modal " + name
		}
		return "Ubah barang " + name
	case "purchase.add":
		return "Pesan ke " + e.say("supplier") + e.buy("total")
	case "purchase.receive":
		return "Terima belanjaan dari " + e.say("supplier")
	case "purchase.pay":
		if strings.HasPrefix(e.say("amount"), "-") {
			return "Terima uang balik dari " + e.say("supplier") + e.buy("amount")
		}
		return "Bayar " + e.say("supplier") + e.buy("amount")
	case "purchase.return":
		return "Balikin barang ke " + e.say("supplier") + e.buy("value") + e.because()
	case "purchase.cancel":
		return "Batalin pesanan ke " + e.say("supplier")
	case "supplier.add":
		return "Tambah pemasok " + name
	case "supplier.edit":
		return "Ubah pemasok " + name
	case "approval.ask":
		return "Minta persetujuan harga jadi " + e.money("total") + e.because()
	case "approval.approved", "approval.rejected":
		what := map[string]string{"price": "harga khusus", "return": "uang kembali", "offline": "nota tanpa internet", "order": "harga kerjaan"}[pick(e.Before, "kind")] + " " + rupiah(pick(e.Before, "total"))
		if action == "approval.approved" {
			return "Setujui " + what
		}
		return "Tolak " + what + ": " + pick(e.After, "note")
	case "refund.ask":
		return "Ajuin pengembalian nota " + e.say("number") + " " + e.money("value") + e.because()
	case "sale.refund":
		return "Kembaliin uang nota " + e.say("number") + " " + e.money("total") + e.because()
	case "sale.discount":
		return "Jual di bawah harga normal, nota " + e.say("number") + " " + rupiah(pick(e.Before, "gross")) + " jadi " + rupiah(pick(e.After, "total"))
	case "order.edit":
		if was, now := pick(e.Before, "total"), pick(e.After, "total"); was != now {
			return "Ubah kerjaan " + e.say("number") + " dari " + rupiah(was) + " jadi " + rupiah(now)
		}
		return "Ubah kerjaan " + e.say("number")
	case "order.discount":
		return "Ubah diskon kerjaan " + e.say("number") + " dari " + rupiah(pick(e.Before, "total")) + " jadi " + rupiah(pick(e.After, "total"))
	case "order.cancel":
		return "Batalin kerjaan " + strings.TrimSpace(e.say("number")+" "+e.say("title")) + e.because()
	case "order.materials":
		return "Hitung bahan titipan di " + e.say("number")
	case "subscription.add":
		return "Mulai langganan bulanan " + e.money("price")
	case "subscription.edit":
		if was, now := pick(e.Before, "status"), pick(e.After, "status"); was != now {
			switch now {
			case "paused":
				return "Jeda langganan bulanan"
			case "ended":
				return "Berhentiin langganan bulanan"
			}
			return "Jalanin lagi langganan bulanan"
		}
		if was, now := pick(e.Before, "price"), pick(e.After, "price"); was != now {
			return "Ubah harga langganan bulanan dari " + rupiah(was) + " jadi " + rupiah(now)
		}
		return "Ubah langganan bulanan"
	case "carry.add":
		return "Catat barang dibawa " + e.say("number") + " " + e.money("total")
	case "carry.check":
		return "Hitung barang yang dibawa " + e.say("number") + e.because()
	case "order.short":
		return "Terima kurang di " + e.say("number") + ", tagihannya dari " + rupiah(pick(e.Before, "total")) + " jadi " + rupiah(pick(e.After, "total")) + e.because()
	case "order.penalty":
		what := "Denda sewa " + e.say("number") + " " + e.money("penalty")
		if e.on("lost") {
			what = "Barang sewa " + e.say("number") + " nggak balik, denda " + e.money("penalty")
		}
		return what + e.because()
	case "class.save":
		if e.on("new") {
			return "Tambah kelas " + name
		}
		return "Ubah kelas " + name
	case "board.tables":
		if n := e.say("areas"); n != "" && n != "1" {
			return "Atur meja jadi " + e.say("tables") + " di " + n + " area"
		}
		return "Atur jumlah meja jadi " + e.say("tables")
	case "board.gap":
		return "Jeda antar janji jadi " + e.say("minutes") + " menit"
	case "board.peaks":
		if n := e.say("rules"); n != "0" {
			return "Atur " + n + " jam ramai"
		}
		return "Matiin tarif jam ramai"
	case "receipt.share":
		return "Bikin tautan nota"
	case "receipt.revoke":
		return "Cabut tautan nota"
	case "booking.settings":
		return "Atur booking online"
	case "booking.link":
		return "Bikin tautan booking baru"
	case "booking.close_day":
		return "Tutup booking tanggal " + name + e.because()
	case "booking.open_day":
		return "Buka lagi booking tanggal " + name
	case "booking.approve":
		return "Setujui booking " + name
	case "booking.reject":
		return "Tolak booking " + name + e.because()
	case "store.create":
		return "Bikin toko online " + e.say("title")
	case "store.address":
		return "Ganti alamat toko online jadi " + e.say("slug")
	case "store.publish":
		return "Terbitin toko online " + e.say("title")
	case "store.open":
		if on, _ := e.After["open"].(bool); on {
			return "Buka toko online"
		}
		return "Tutup toko online"
	case "store.accept":
		return "Terima pesanan online " + e.say("number")
	case "store.reject":
		return "Tolak pesanan online " + e.say("number") + e.because()
	case "store.track":
		return "Isi resi pesanan online " + e.say("number")
	case "store.ship":
		return "Pesan kurir buat pesanan online " + e.say("number")
	case "store.courier":
		if on, _ := e.After["connected"].(bool); on {
			return "Sambungin akun kurir"
		}
		return "Lepas akun kurir"
	case "store.settle":
		return "Masalah pesanan online " + e.say("number") + " udah beres"
	case "store.keep":
		return "Nggak setuju pesanan online " + e.say("number") + " dibatalin"
	case "store.buyer":
		if on, _ := e.After["blocked"].(bool); on {
			return "Blokir nomor pembeli dari pesanan " + e.say("number")
		}
		return "Buka blokir nomor pembeli dari pesanan " + e.say("number")
	case "store.block":
		if on, _ := e.After["blocked"].(bool); on {
			return "Blokir chat pembeli"
		}
		return "Buka blokir chat pembeli"
	case "store.team":
		text := map[string]string{"setuju": "Toko onlinenya disetujui", "tolak": "Toko onlinenya diminta diperbaiki", "tutup": "Toko onlinenya ditutup sementara", "buka": "Toko onlinenya dibuka lagi"}[e.say("decision")]
		return text + e.because()
	case "table.codes":
		return "Bikin kode baru buat " + e.say("tables") + " meja"
	case "table.open":
		return "Terima pesanan dari meja"
	case "table.close":
		return "Tutup pesanan dari meja"
	case "table.approve":
		return "Setujui pesanan dari " + name
	case "table.reject":
		return "Tolak pesanan dari " + name + e.because()
	case "salary.set":
		return "Atur gaji " + name + " " + e.money("amount")
	case "payslip.pay":
		return "Bayar gaji " + name + " " + e.money("total")
	case "payslip.void":
		return "Batalin slip gaji"
	case "plan.rule":
		return "Atur rencana beli " + name
	case "plan.ask":
		return "Ajukan beli " + e.say("lines") + " barang"
	case "plan.approve":
		return "Setujui pengajuan beli"
	case "plan.reject":
		return "Tolak pengajuan beli" + e.because()
	case "document.add":
		return "Bikin dokumen " + e.say("number") + " versi " + e.say("revision")
	case "document.share":
		return "Bikin tautan dokumen"
	case "document.revoke":
		return "Cabut tautan dokumen"
	case "document.settings":
		return "Atur isi dokumen"
	case "attendance.settings":
		if e.on("photo_required") {
			return "Atur absensi, foto muka wajib"
		}
		return "Atur absensi, cukup pakai PIN"
	case "attendance.fix":
		return "Betulin absen " + who + " tanggal " + e.say("day") + e.because()
	case "attendance.decide":
		what := map[string]string{"leave": "izin", "sick": "sakit", "present": "absen tanpa foto"}[e.say("kind")] + " " + who + " tanggal " + e.say("day")
		if e.on("approved") {
			return "Setujui " + what
		}
		return "Tolak " + what
	case "attendance.pin":
		return "Hapus PIN absen " + who
	case "billing.start":
		return "Bikin tagihan " + e.say("title") + " " + e.money("total")
	case "billing.cancel":
		return "Batalin tagihan " + e.say("number")
	case "billing.review":
		return "Pembayaran " + e.say("number") + " lagi dicek"
	case "billing.paid":
		return "Pembayaran " + e.say("number") + " lunas " + e.money("total")
	case "billing.failed":
		return "Pembayaran " + e.say("number") + " gagal"
	case "billing.expired":
		return "Tagihan " + e.say("number") + " lewat waktunya"
	case "billing.cancelled":
		return "Tagihan " + e.say("number") + " dibatalin"
	case "billing.refunded":
		return "Uang tagihan " + e.say("number") + " dikembaliin " + e.money("total")
	case "billing.disputed":
		return "Pembayaran " + e.say("number") + " lagi diperiksa tim"
	case "billing.extra":
		return "Tagihan " + e.say("number") + " kebayar dua kali " + e.money("total")
	case "billing.refund":
		return "Sebagian uang tagihan " + e.say("number") + " mau dibalikin " + e.money("total")
	case "billing.refund_sent":
		return "Uang balik " + e.say("number") + " udah dikirim " + e.money("total")
	case "billing.refund_process":
		return "Uang balik " + e.say("number") + " harus dikirim ulang " + e.money("total")
	case "billing.refund_cancelled":
		return "Uang balik " + e.say("number") + " nggak jadi " + e.money("total")
	case "billing.back_ask":
		return "Minta uang tagihan " + e.say("number") + " dibalikin"
	case "billing.back_cancel":
		return "Batalin permintaan uang balik " + e.say("number")
	case "billing.back_again":
		return "Minta uang balik " + e.say("number") + " dicek ulang"
	case "billing.back_target":
		return "Ganti tujuan uang balik " + e.say("number")
	case "billing.account":
		return "Ganti rekening uang balik ke " + name
	case "billing.withdraw":
		return "Cairin saldo " + e.money("total")
	case "billing.withdraw_cancel":
		return "Batalin pencairan saldo " + e.money("total")
	case "billing.withdraw_approved":
		return "Pencairan saldo disetujui " + e.money("total")
	case "billing.withdraw_sent":
		return "Pencairan saldo udah dikirim " + e.money("total")
	case "billing.withdraw_refused":
		return "Pencairan saldo ditolak " + e.money("total")
	case "billing.withdraw_failed":
		return "Pencairan saldo gagal, uangnya balik ke saldo " + e.money("total")
	case "billing.custom_start":
		return "Paket Khusus " + name + " mulai jalan"
	case "billing.trial_plan":
		return "Coba paket " + name
	case "billing.remind":
		if e.on("on") {
			return "Nyalain pengingat " + name
		}
		return "Matiin pengingat " + name
	case "billing.team_plan":
		return "Pindah ke paket " + name + " dari " + e.say("was")
	case "billing.team_days":
		if name == "" {
			return "Tambah masa paket " + e.say("days") + " hari"
		}
		return "Tambah masa " + name + " " + e.say("days") + " hari"
	case "billing.team_addon":
		return "Kasih fitur " + name + " gratis"
	case "billing.team_credit":
		return "Betulin kuota " + name + ", " + e.say("count")
	case "billing.team_drop":
		return "Lepas fitur tambahan" + e.because()
	case "team.open":
		return "Tim BantuUMKM buka data usahamu buat bantu"
	case "team.profile":
		return "Tim BantuUMKM betulin data usaha " + name
	case "team.account":
		return "Tim BantuUMKM betulin akun pemilik, " + name
	case "account.help_used":
		return "Kata sandi pemilik diganti pakai kode dari tim BantuUMKM"
	case "account.help_refused":
		return "Nolak bantuan masuk dari tim BantuUMKM"
	case "team.active":
		return "Tim BantuUMKM aktifin lagi " + name
	case "team.suspended":
		return "Tim BantuUMKM hentiin sementara " + name
	case "team.closed":
		return "Tim BantuUMKM tutup " + name
	case "support.agree":
		return "Setuju tawaran Paket Khusus " + name
	case "support.reject":
		return "Nolak tawaran Paket Khusus " + name
	case "hardware.order":
		return "Pesan alat kasir " + e.say("number")
	case "hardware.cancel":
		return "Batalin pesanan alat " + e.say("number")
	case "hardware.receive":
		return "Terima alat kasir " + e.say("number")
	case "hardware.claim_send":
		return "Kirim balik alat dari pesanan " + e.say("number")
	case "hardware.claim_working":
		return "Alat dari pesanan " + e.say("number") + " udah jalan lagi"
	case "hardware.claim_again":
		return "Minta laporan rusak " + e.say("number") + " dicek ulang"
	case "hardware.test_print":
		return "Tes cetak berhasil, garansi " + e.say("number") + " jalan"
	case "offline.permit":
		return "Siapin " + e.say("device") + " buat jualan tanpa internet"
	}
	return "Perubahan lain"
}

func comma(s string) string { return strings.Replace(s, ".", ",", 1) }
