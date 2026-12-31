package orders

import (
	"context"
	"errors"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/modules/industry"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/product"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

const (
	needNumber = "Isi pakai angka."
	quota      = "khas.jatah"
	until      = "khas.sampai"
	holdFor    = 15 * time.Minute
	confirm    = "Konfirmasi"
)

// input adalah isian yang sama untuk membuat dan mengubah kerjaan.
type input struct {
	Assignee, Class, Customer *uuid.UUID
	Name, Title               string
	Details                   *map[string]string
	Discount                  *contract.Discount
	Start, End                *time.Time
	Lines                     *[]contract.CartLine
	Reason                    *string
	Terms                     *[]contract.TermInput
	Total                     *string
	// Stranger berarti namanya diketik orang luar, jadi tidak disambungkan ke pelanggan yang namanya kebetulan sama.
	Stranger bool
	// Agreed berarti harganya sudah disepakati di toko online, jadi dipakai apa adanya.
	Agreed bool
}

// appNumber adalah nomor pesanan di aplikasi pesan antar atau marketplace.
const appNumber = "khas.pesanan_app"

var whole = regexp.MustCompile(`^[0-9]{1,3}$`)

// meetings adalah jatah pertemuan paketnya. Yang kosong atau rusak dihitung satu kali.
func meetings(details map[string]string) int {
	n, _ := strconv.Atoi(details[quota])
	return max(n, 1)
}

// asked menjawab apakah satu isian memang ditanya di papan ini, dan jenisnya apa.
func (w *work) asked(key string) (kind string) {
	template, _ := catalog.FindTemplate(w.p.Business.TemplateID)
	if kind = template.Own(key); kind != "" {
		return kind
	}
	if w.way != nil && w.way.Asks[key] != "" {
		return w.way.Asks[key]
	}
	place := "papan"
	if w.o.Module == "dapur" {
		place = "kasir"
	}
	if !w.p.On(key) {
		return ""
	}
	return catalog.Asked(key, place)
}

// readDetails cuma menerima isian milik fitur yang menyala. Yang lain dibuang, bukan disimpan diam-diam.
func (w *work) readDetails(f workspace.Form, in map[string]string) map[string]string {
	out := map[string]string{}
	if len(in) > 40 {
		f.Wrong("details", "Isiannya kebanyakan.")
		return out
	}
	for k, v := range in {
		kind := w.asked(k)
		if kind == "" {
			continue
		}
		if strings.ContainsRune(v, '•') {
			// Nomor yang disamarkan dikirim balik apa adanya oleh layar, jadi yang lama dipakai.
			v = w.details[k]
		}
		if v = f.Text("details."+k, v, 160, ""); v == "" {
			continue
		}
		if kind == "angka" || kind == "uang" {
			if _, err := money.ParseQty(v); err != nil {
				f.Wrong("details."+k, needNumber)
			}
		}
		if k == appNumber {
			// "gf 123" dan "#GF-123" adalah pesanan yang sama. Yang cuma diisi "-" berarti tidak punya nomor.
			v = strings.ToUpper(strings.TrimLeft(strings.Join(strings.Fields(v), ""), "#"))
			if !strings.ContainsFunc(v, func(r rune) bool { return unicode.IsLetter(r) || unicode.IsDigit(r) }) {
				continue
			}
		}
		out[k] = v
	}
	return out
}

// unseen menolak pesanan aplikasi yang sudah tercatat, supaya tidak dimasak atau dikirim dua kali.
func (w *work) unseen(ctx context.Context) error {
	n := w.details[appNumber]
	if n == "" {
		return nil
	}
	if err := w.p.LockAppNumbers(ctx, w.p.Outlet.ID); err != nil {
		return err
	}
	same, err := w.p.FindSameAppNumber(ctx, dbgen.FindSameAppNumberParams{TenantID: w.p.Tenant, OutletID: w.p.Outlet.ID, ID: w.o.ID, AppNumber: n, PriceGroupID: w.o.PriceGroupID})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}
	return problem.Field("details."+appNumber, "Pesanan "+n+" udah dicatat di nomor "+same+".")
}

// frozen berarti barangnya sudah dipotong stoknya atau sudah berpindah tangan, jadi isinya tidak boleh diganti.
func (w *work) frozen() bool {
	return w.o.StockOut || len(w.facts.Returns) > 0 || len(w.facts.Pickups) > 0 || len(w.facts.Shipments) > 0 || (w.o.Module == "sewa" && w.reached("Dipakai"))
}

func sensible(t *time.Time) bool { return t == nil || (t.Year() >= 2020 && t.Year() <= 2100) }

// fill memeriksa seluruh isian lalu menaruhnya di kerjaan. Belum ada yang ditulis ke database di sini.
func (w *work) fill(ctx context.Context, in input, fresh bool) error {
	o, f := &w.o, workspace.Form{}
	old, oldCut, oldDetails := *o, cutOf(w.bill), w.details
	module := o.Module

	var class *industry.Class
	var setup industry.Setup
	if module == "jadwal" {
		var err error
		if setup, err = w.setup(ctx); err != nil {
			return err
		}
		id := in.Class
		if id == nil {
			id = w.facts.Class
		}
		if id != nil {
			if class = setup.Class(*id); class == nil {
				return problem.Field("class_id", "Kelasnya udah nggak ada.")
			}
		}
	} else if in.Class != nil {
		return problem.Field("class_id", "Kelasnya udah nggak ada.")
	}
	o.StartsAt, o.EndsAt = in.Start, in.End
	if class != nil {
		// Peserta kelas ikut jadwal kelasnya, jadi jamnya tidak diisi sendiri.
		o.StartsAt, o.EndsAt = class.Start, class.End
		if w.facts.Class != nil && *w.facts.Class == class.ID && old.StartsAt != nil {
			o.StartsAt, o.EndsAt = old.StartsAt, old.EndsAt
		}
	}
	o.InClass = class != nil
	if !sensible(o.StartsAt) || !sensible(o.EndsAt) {
		return problem.Field("starts_at", "Cek lagi tanggalnya.")
	}

	if err := w.customer(ctx, f, in); err != nil {
		return err
	}
	lines := []contract.CartLine{}
	if in.Lines != nil {
		lines = *in.Lines
	}
	kept, err := w.keeps(ctx, in, lines, old, fresh)
	if err != nil {
		return err
	}
	if !kept {
		if w.bill, err = w.price(ctx, lines, setup.Peaks, class != nil || w.pack(), in.Agreed); err != nil {
			return err
		}
		w.units, w.replaced = nil, !fresh
	}
	rows := w.lines()

	o.Title = f.Text("title", in.Title, 120, "")
	if o.Title == "" && class != nil {
		o.Title = class.Name
	} else if o.Title == "" && len(rows) > 0 {
		o.Title = w.bill.Summary()
	}
	if o.Title == "" {
		f.Wrong("title", "Tulis dulu apa yang dikerjain.")
	}
	if len(rows) == 0 {
		switch module {
		case "produksi":
			f.Wrong("lines", "Pilih dulu yang mau dibikin.")
		case "sewa":
			f.Wrong("lines", "Pilih dulu yang disewa.")
		}
	}
	if ((module == "jadwal" && !w.pack()) || module == "sewa") && o.StartsAt == nil {
		f.Wrong("starts_at", "Pilih tanggal dan jamnya.")
	}
	if module == "sewa" && o.EndsAt == nil {
		f.Wrong("ends_at", "Kapan baliknya?")
	}
	if o.StartsAt != nil && o.EndsAt != nil && !o.EndsAt.After(*o.StartsAt) {
		f.Wrong("ends_at", "Harus setelah mulainya.")
	}
	if in.Details != nil || fresh {
		given := map[string]string{}
		if in.Details != nil {
			given = *in.Details
		}
		w.details = w.readDetails(f, given)
	}
	if class != nil || w.pack() {
		w.quota(f, oldDetails, old.Paid > 0)
	}

	if err := w.count(f, in, module, len(rows) > 0, old, fresh); err != nil {
		return err
	}
	if in.Terms != nil {
		w.facts.Terms = nil
		var sum money.Rupiah
		if len(*in.Terms) > 50 {
			return problem.Field("terms", "Tahap bayarnya kebanyakan.")
		}
		for _, t := range *in.Terms {
			name := f.Text("terms", t.Name, 60, "")
			n := f.Money("terms", t.Amount, needNumber)
			if name != "" && n > 0 {
				w.facts.Terms = append(w.facts.Terms, industry.Term{Name: name, Amount: n})
				if sum += n; sum > money.Max {
					return money.ErrTooLarge
				}
			}
		}
	}
	if len(w.facts.Terms) > 0 && industry.Rupiahs(w.facts.Terms) != o.Total {
		f.Wrong("terms", "Jumlah semua tahapnya harus sama dengan biayanya.")
	}
	if class != nil {
		if err := w.member(ctx, f, class); err != nil {
			return err
		}
		o.AssigneeID = class.Teacher
	} else if err := w.assign(ctx, f, in.Assignee, old.AssigneeID); err != nil {
		return err
	}
	w.demand(f)
	if err := f.Err(); err != nil {
		return err
	}
	w.facts.Class = nil
	if class != nil {
		w.facts.Class = &class.ID
	}
	w.skip = !fresh && industry.Same(o.StartsAt, old.StartsAt) && industry.Same(o.EndsAt, old.EndsAt) && kept && (o.AssigneeID == nil) == (old.AssigneeID == nil) && (o.AssigneeID == nil || *o.AssigneeID == *old.AssigneeID) &&
		strings.EqualFold(w.details["ruangan"], oldDetails["ruangan"]) && !w.lapsed()
	if module == "jadwal" && class == nil && !w.skip {
		if err := w.clash(ctx, setup); err != nil {
			return err
		}
	}
	if !w.skip {
		if err := w.driver(ctx); err != nil {
			return err
		}
	}
	if module == "produksi" || len(rows) == 0 {
		o.Approval, o.ApprovalReason, o.ApprovalBy, o.DecidedBy = nil, nil, nil, nil
		return nil
	}
	if in.Agreed {
		// Harganya sudah disepakati pembeli waktu memesan di toko, jadi yang menerima tidak sedang memberi potongan.
		o.Approval, o.ApprovalReason, o.ApprovalBy, o.DecidedBy = nil, nil, nil, nil
		return nil
	}
	return w.permit(in.Reason, oldCut)
}

func (w *work) lapsed() bool { return w.o.HoldUntil != nil && w.o.HoldUntil.Before(time.Now()) }

func (w *work) setup(ctx context.Context) (out industry.Setup, err error) {
	err = w.Rooms.Inside(ctx, w.p, func(ctx context.Context, d industry.Desk, r industry.Room) error {
		out, err = d.Setup(ctx, r)
		return err
	})
	now := time.Now()
	for i := range out.Classes {
		c := &out.Classes[i]
		c.Start, c.End = industry.NextSession(c.Days, c.From, c.To, now, w.p.Zone())
	}
	return out, err
}

// customer mencocokkan ke daftar pelanggan kalau orangnya cuma satu. Kalau tidak ketemu, namanya tetap disimpan di kerjaannya.
func (w *work) customer(ctx context.Context, f workspace.Form, in input) error {
	p, o := w.p, &w.o
	if in.Customer != nil {
		c, err := p.FindCustomerGroup(ctx, dbgen.FindCustomerGroupParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: *in.Customer})
		if errors.Is(err, pgx.ErrNoRows) {
			return problem.Field("customer", "Pelanggannya udah nggak ada.")
		}
		if err != nil {
			return err
		}
		o.CustomerID, o.CustomerName, o.Customer = in.Customer, &c.Name, c.Name
		return nil
	}
	name := f.Text("customer", in.Name, 80, "")
	if name == "" && o.Module != "produksi" {
		f.Wrong("customer", "Punya siapa?")
	}
	if name != "" && strings.EqualFold(name, o.Customer) && o.CustomerID != nil {
		return nil
	}
	if o.CustomerID, o.CustomerName, o.Customer = nil, nil, name; name == "" {
		return nil
	}
	if o.CustomerName = &name; in.Stranger {
		return nil
	}
	ids, err := p.FindCustomersByName(ctx, dbgen.FindCustomersByNameParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Name: name})
	if err == nil && len(ids) == 1 {
		o.CustomerID = &ids[0]
	}
	return err
}

// keeps menjawab apakah barang dan harganya tetap yang lama. Harga yang sudah disepakati tidak ikut berubah cuma karena daftar harganya diganti.
func (w *work) keeps(ctx context.Context, in input, lines []contract.CartLine, old dbgen.ListOrdersRow, fresh bool) (bool, error) {
	if fresh {
		return false, nil
	}
	if in.Lines == nil || w.frozen() {
		return true, nil
	}
	rows := w.lines()
	if len(rows) != len(lines) {
		return false, nil
	}
	if (w.o.CustomerID == nil) != (old.CustomerID == nil) || (w.o.CustomerID != nil && *w.o.CustomerID != *old.CustomerID) {
		return false, nil
	}
	if err := w.stockOf(ctx); err != nil {
		return false, err
	}
	for i, l := range lines {
		r := rows[i]
		_, unit, ok := w.units.Unit(l.ProductId, l.UnitId)
		n, err := money.ParseQty(l.Quantity)
		if !ok || l.ProductId != r.ProductID || unit.Name != r.Unit || (l.Amount == nil && (err != nil || n != r.Quantity)) || workspace.Str(l.Note) != workspace.Str(r.Note) {
			return false, nil
		}
		if (l.Amount == nil) != (r.Amount == nil) || (l.Amount != nil && *l.Amount != r.Amount.String()) {
			return false, nil
		}
		if l.Price != nil && *l.Price != r.Price.String() || (l.Price == nil && r.ListPrice != nil) {
			return false, nil
		}
		d, err := sales.Normalize(l.Discount)
		if err != nil {
			return false, err
		}
		if (d == nil) != (r.DiscountKind == nil) || (d != nil && (string(d.Kind) != *r.DiscountKind || d.Value != *r.DiscountValue)) {
			return false, nil
		}
	}
	same := industry.Same(w.o.StartsAt, old.StartsAt) && industry.Same(w.o.EndsAt, old.EndsAt)
	return w.o.Module != "jadwal" || same || w.pack() || (in.Total != nil && *in.Total == agreedPrice(old).String()), nil
}

// agreedPrice adalah harga yang disepakati, sebelum layanan, ongkir, dan pajak.
func agreedPrice(o dbgen.ListOrdersRow) money.Rupiah { return o.Total - o.Charges.Sum("") }

// starting adalah tambahan buat kerjaan baru. Biaya layanan cuma buat pesanan makan, dan produksi tidak pernah ditagih.
func starting(p *workspace.Place, module string, delivery *string) (money.Charges, error) {
	n, err := p.Delivery(delivery, 0)
	if err != nil || module == "produksi" {
		return money.Charges{}, err
	}
	r := p.Business.Charges()
	if module != kitchen {
		r.Service = 0
	}
	return r.Apply(0, n)
}

// dueOf adalah harga yang benar-benar dibayar pembeli, sudah dengan layanan dan pajaknya.
func dueOf(p *workspace.Place, module string, price money.Rupiah) (money.Rupiah, error) {
	c, err := starting(p, module, nil)
	if err == nil {
		c, err = c.Again(price)
	}
	return price + c.Sum(""), err
}

// settle menambahkan layanan, ongkir, dan pajak ke harga yang disepakati. Persennya ikut waktu kerjaannya dicatat.
func (w *work) settle(price money.Rupiah) (err error) {
	o := &w.o
	if o.Charges, err = o.Charges.Again(price); err != nil {
		return err
	}
	if o.Total = price + o.Charges.Sum(""); o.Total > money.Max {
		return money.ErrTooLarge
	}
	return nil
}

// price menghitung harga baru. Slot di jam ramai kena tarif tambahannya.
func (w *work) price(ctx context.Context, lines []contract.CartLine, peaks []industry.Peak, class, agreed bool) (*sales.Bill, error) {
	if len(lines) == 0 {
		return sales.Stored(nil, nil)
	}
	terms := product.Terms{Today: w.p.Today(), Agreed: agreed}
	if start, end, zone := w.o.StartsAt, w.o.EndsAt, w.p.Zone(); len(peaks) > 0 && !class && start != nil && end != nil {
		terms.Surcharge = func(price money.Rupiah) money.Rupiah { return industry.Surcharge(price, peaks, *start, *end, zone) }
	}
	return sales.Price(ctx, w.p, contract.Cart{Lines: lines, CustomerId: w.o.CustomerID}, terms)
}

// count menentukan totalnya. Kalau ada barangnya, total mengikuti barangnya: lebihnya jadi biaya lain, kurangnya dihitung sebagai diskon.
func (w *work) count(f workspace.Form, in input, module string, lines bool, old dbgen.ListOrdersRow, fresh bool) error {
	o := &w.o
	o.Extra, o.PriceGroupID = 0, nil
	if module == "produksi" {
		o.Total, o.Charges, o.DiscountKind, o.DiscountValue = 0, money.Charges{}, nil, nil
		return nil
	}
	// Tidak dikirim berarti tetap. Dikirim kosong berarti biaya lainnya memang dibuang.
	typed, stays := in.Total, in.Total == nil && !fresh
	if typed != nil && *typed == "" {
		typed = nil
	}
	var total money.Rupiah
	if typed != nil {
		total = f.Money("total", *typed, "Isi angka aja.")
	}
	if !lines {
		o.DiscountKind, o.DiscountValue = nil, nil
		if stays && in.Lines == nil {
			total = agreedPrice(old)
		}
		return w.settle(total)
	}
	if err := w.bill.SetDiscount(nil); err != nil {
		return err
	}
	full := w.bill.Total()
	want := discountOf(old)
	if in.Discount != nil {
		var err error
		if want, err = sales.Normalize(in.Discount); err != nil {
			return err
		}
	}
	if typed != nil && !(in.Discount == nil && total == full) {
		now := full
		if w.bill.SetDiscount(want) == nil {
			now = w.bill.Total()
		}
		if total > now {
			o.Extra = total - now
		} else if total < now {
			want = &contract.Discount{Kind: contract.DiscountKindAmount, Value: (full - total).String()}
		}
	} else if stays {
		o.Extra = old.Extra
	}
	if err := w.bill.SetDiscount(want); err != nil {
		return err
	}
	return w.recount()
}

// recount menyamakan total kerjaan dengan barisnya.
func (w *work) recount() error {
	o := &w.o
	if err := w.settle(w.bill.Total() + o.Extra); err != nil {
		return err
	}
	o.DiscountKind, o.DiscountValue = w.bill.Discount()
	if g := w.bill.Group(); g != nil {
		o.PriceGroupID = g
	}
	w.repaid = true
	return nil
}

// cut adalah potongan sebelum diubah, dipakai untuk tahu apakah persetujuan lamanya masih berlaku.
type cut struct {
	bp  int
	sum money.Rupiah
}

func cutOf(b *sales.Bill) cut {
	if b == nil {
		return cut{}
	}
	return cut{b.Bp(), b.Cut()}
}

// permit menahan uangnya sampai atasannya setuju kalau potongannya lewat batas. Kerjaannya tetap bisa dicatat.
func (w *work) permit(reason *string, old cut) error {
	o := &w.o
	err := w.bill.Check(w.p)
	if err == nil {
		o.Approval, o.ApprovalReason, o.ApprovalBy, o.DecidedBy = nil, nil, nil, nil
		return nil
	}
	if !errors.Is(err, sales.ApprovalNeeded) {
		return err
	}
	// Yang sudah disetujui tidak perlu ditanya lagi selama potongannya tidak bertambah.
	if o.Approval != nil && *o.Approval != "rejected" && w.bill.Bp() <= old.bp && w.bill.Cut() <= old.sum {
		return nil
	}
	f := workspace.Form{}
	why := f.Maybe("reason", reason, 200)
	if e := f.Err(); e != nil {
		return e
	}
	if why == nil {
		return err
	}
	pending, me := "pending", w.p.Me()
	o.Approval, o.ApprovalReason, o.ApprovalBy, o.DecidedBy = &pending, why, &me, nil
	return nil
}

// quota memeriksa jatah dan masa berlakunya. Sesudah dibayar cuma atasan yang boleh mengganti, soalnya nambah jatah sama dengan ngasih gratis.
func (w *work) quota(f workspace.Form, old map[string]string, paid bool) {
	text, last := w.details[quota], w.details[until]
	if (text != "" || w.pack()) && (!whole.MatchString(text) || text[0] == '0') {
		f.Wrong("details."+quota, "Isi jumlah pertemuannya, misalnya 8.")
	} else if done := len(w.facts.Attended); meetings(w.details) < done {
		f.Wrong("details."+quota, "Udah hadir "+strconv.Itoa(done)+" kali.")
	}
	if w.pack() && last != old[until] {
		if day, err := money.ParseDay(last); err != nil || day < w.p.Today() {
			f.Wrong("details."+until, "Pilih tanggal yang belum lewat.")
		}
	}
	if !paid || w.p.Level(w.o.Module) >= access.Manage {
		return
	}
	if text != old[quota] {
		f.Wrong("details."+quota, "Udah dibayar. Minta manajer atau pemilik yang ganti.")
	}
	if last != old[until] {
		f.Wrong("details."+until, "Udah dibayar. Minta manajer atau pemilik yang ganti.")
	}
}

// member memeriksa peserta kelas. Kursinya dihitung ulang di sini, jadi dua orang yang berebut kursi terakhir cuma satu yang dapat.
func (w *work) member(ctx context.Context, f workspace.Form, class *industry.Class) error {
	others := slices.DeleteFunc(slices.Clone(class.Members), func(id uuid.UUID) bool { return id == w.o.ID })
	same, err := w.p.CountSameCustomer(ctx, dbgen.CountSameCustomerParams{TenantID: w.p.Tenant, Ids: others, ID: w.o.ID, CustomerID: w.o.CustomerID, Name: w.o.Customer})
	if err != nil {
		return err
	}
	if same > 0 {
		f.Wrong("customer", w.o.Customer+" udah ada di kelas ini.")
	} else if len(others) >= class.Capacity {
		f.Wrong("class_id", class.Name+" udah penuh, "+strconv.Itoa(len(others))+" dari "+strconv.Itoa(class.Capacity)+" kursi.")
	}
	return nil
}

// assign cuma menerima karyawan yang masih aktif di cabang ini. Petugas lama boleh tetap walau sudah tidak aktif.
func (w *work) assign(ctx context.Context, f workspace.Form, id, old *uuid.UUID) error {
	w.o.AssigneeID = id
	if id == nil || (old != nil && *old == *id) {
		return nil
	}
	_, err := w.staff(ctx, *id)
	if errors.Is(err, pgx.ErrNoRows) {
		f.Wrong("assignee_id", "Pilih dari daftar karyawan.")
		return nil
	}
	return err
}

func (w *work) staff(ctx context.Context, id uuid.UUID) (dbgen.FindAssigneeRow, error) {
	return w.p.FindAssignee(ctx, dbgen.FindAssigneeParams{TenantID: w.p.Tenant, ID: id, BusinessID: w.p.Business.ID, OutletID: w.p.Outlet.ID})
}

// clash menolak orang yang sama di jam yang sama, di luar jam kerjanya, atau sedang mengajar. Ruangannya dicek di kamarnya.
func (w *work) clash(ctx context.Context, setup industry.Setup) error {
	o := w.o
	if o.AssigneeID == nil || o.StartsAt == nil || o.EndsAt == nil || o.InClass {
		return nil
	}
	who, err := w.staff(ctx, *o.AssigneeID)
	if errors.Is(err, pgx.ErrNoRows) {
		return problem.Field("assignee_id", "Pilih dari daftar karyawan.")
	}
	if err != nil {
		return err
	}
	refuse := func(why string) error { return problem.Field("assignee_id", who.DisplayName+" "+why) }
	zone := w.p.Zone()
	start, end := o.StartsAt.In(zone), o.EndsAt.In(zone)
	same := money.DayOf(start) == money.DayOf(end)
	day, from, to := int16(start.Weekday()), industry.Minutes(start), industry.Minutes(end)
	if who.WorkStart.Valid && who.WorkEnd.Valid {
		opens, closes := int16(who.WorkStart.Microseconds/60_000_000), int16(who.WorkEnd.Microseconds/60_000_000)
		if !slices.Contains(who.WorkDays, day) {
			return refuse("libur di hari itu.")
		}
		if !same || from < opens || to > closes {
			return refuse("kerjanya jam " + industry.ClockOf(opens) + " sampai " + industry.ClockOf(closes) + ".")
		}
	}
	gap := time.Duration(setup.GapMinutes) * time.Minute
	n, err := w.p.FindStaffClash(ctx, dbgen.FindStaffClashParams{TenantID: w.p.Tenant, OutletID: w.p.Outlet.ID, AssigneeID: *o.AssigneeID, ID: o.ID, Until: o.EndsAt.Add(gap), Since: o.StartsAt.Add(-gap)})
	if err != nil {
		return err
	}
	if n > 0 {
		return refuse("udah ada jadwal di jam itu.")
	}
	for _, c := range setup.Classes {
		if same && c.Teacher != nil && *c.Teacher == *o.AssigneeID && slices.Contains(c.Days, day) && c.From < to && from < c.To {
			return refuse("ngajar " + c.Name + " jam " + industry.ClockOf(c.From) + " sampai " + industry.ClockOf(c.To) + ".")
		}
	}
	return nil
}

// may memeriksa akses di papan kerjaannya, bukan cuma izin umumnya.
func (w *work) may(least access.Level) error {
	if w.p.Level(w.o.Module) < least {
		return problem.Forbidden
	}
	return nil
}
