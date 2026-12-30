package sales

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/cash"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

// Batas satu izin jualan tanpa internet. Yang lewat batas tidak dibuang, tapi menunggu dicek pemilik.
const (
	offlineHours = 8
	// Nomor kirim nota biasa cuma diingat 60 hari. Lewat dari itu nota yang sama tidak bisa dikenali lagi.
	offlineOldest   = 45 * 24 * time.Hour
	offlineNotes    = 100
	offlineTotal    = money.Rupiah(5_000_000)
	offlinePerBatch = 20
)

// offline adalah nota yang barangnya sudah keluar dan uangnya sudah diterima waktu internet putus.
type offline struct {
	soldAt   time.Time
	actor    uuid.UUID
	shift    uuid.UUID
	approved bool // pemilik sudah melihat bedanya dan tetap menerima
	lines    []contract.OfflineLine
	charges  money.Charges
}

func (o *offline) drawer(ctx context.Context, p *workspace.Place) (*cash.Drawer, error) {
	if o == nil {
		return cash.Need(ctx, p)
	}
	d, err := cash.Find(ctx, p)
	if err != nil || (d != nil && d.Shift.ID == o.shift) {
		return d, err
	}
	if !o.approved {
		return nil, problem.Rule("SHIFT_CLOSED", "Kasirnya udah ditutup waktu nota ini masuk.")
	}
	return nil, nil
}

func (o *offline) terms(p *workspace.Place) (money.Day, bool) {
	if o == nil {
		return p.Today(), false
	}
	zone, err := time.LoadLocation(p.Outlet.Timezone)
	if err != nil {
		zone = time.UTC
	}
	return money.DayOf(o.soldAt.In(zone)), o.approved
}

// delivery membaca ongkirnya. Yang sudah disetujui pemilik tidak dicek lagi.
func (o *offline) delivery(p *workspace.Place, in *string) (money.Rupiah, error) {
	if o != nil && o.approved {
		return 0, nil
	}
	return p.Delivery(in, 0)
}

// settle membandingkan harga yang ditagih di kasir dengan daftar harga di server, baris demi baris.
func (o *offline) settle(b *bill) error {
	if o == nil {
		return nil
	}
	if o.approved {
		// Yang dibayar pembelinya sudah pasti, jadi jumlah yang ditagih ikut notanya. Promo gratisnya bisa saja sudah diganti.
		for i := range b.lines {
			l := &b.lines[i]
			l.BilledQuantity = nil
			if x := o.lines[i].Billed; x != nil {
				n, err := money.ParseQty(*x)
				if err != nil {
					return err
				}
				l.BilledQuantity = &n
			}
			if err := l.reprice(); err != nil {
				return err
			}
		}
		if err := b.recount(nil); err != nil {
			return err
		}
	}
	for i, l := range b.lines {
		if !l.bargained() {
			b.lines[i].Reason = nil
		} else if !o.approved {
			return problem.Rule("PRICE_CHANGED", "Harga "+l.Name+" beda. Yang ditagih "+l.Price.Text()+", di daftar "+l.ListPrice.Text()+".")
		}
	}
	return nil
}

func (o *offline) stamp(p *workspace.Place, r *dbgen.InsertSaleParams) {
	if o == nil {
		return
	}
	r.SoldAt, r.ActorID, r.ShiftID = &o.soldAt, o.actor, &o.shift
	if me := p.Me(); o.approved && me != o.actor {
		r.ApproverID = &me
	}
}

/* Izin perangkat */

func (s Service) permitKey(key string) []byte { return s.Box.Fingerprint("offline.permit", key) }

// Permit cuma bisa diminta waktu masih tersambung dan kasirnya terbuka. Satu izin untuk satu perangkat, satu orang, dan satu laci.
func (s Service) Permit(ctx context.Context, c workspace.Caller, at workspace.At, in contract.OfflinePermitRequest) (out contract.OfflinePermit, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
		d, err := cash.Need(ctx, p)
		if err != nil {
			return err
		}
		device, err := p.FindDevice(ctx, dbgen.FindDeviceParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: in.DeviceId})
		if errors.Is(err, pgx.ErrNoRows) {
			return problem.Field("device_id", "Perangkat ini belum didaftarin di cabang ini.")
		}
		if err != nil {
			return err
		}
		raw := make([]byte, 32)
		rand.Read(raw)
		key := base64.RawURLEncoding.EncodeToString(raw)
		r, err := p.InsertOfflinePermit(ctx, dbgen.InsertOfflinePermitParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, DeviceID: device.ID, ShiftID: d.Shift.ID, MemberID: p.Me(), KeyHash: s.permitKey(key), Hours: offlineHours})
		if err != nil {
			return err
		}
		out = contract.OfflinePermit{Id: r.ID, Key: key, ShiftId: d.Shift.ID, IssuedAt: r.IssuedAt, ExpiresAt: r.ExpiresAt, MaxSales: offlineNotes, MaxTotal: offlineTotal}
		return p.Log(ctx, "offline.permit", r.ID, nil, map[string]any{"device": device.Name})
	})
	return out, err
}

/* Penerima nota */

// note adalah satu kiriman yang bentuknya sudah diperiksa. raw disimpan apa adanya sebagai bukti.
type note struct {
	contract.OfflineSale
	raw, hash []byte
	total     money.Rupiah
	added     money.Charges
}

func readNote(x contract.OfflineSale) (n note, err error) {
	x.SoldAt = x.SoldAt.UTC().Truncate(time.Millisecond)
	f := workspace.Form{}
	if x.Id == uuid.Nil || x.Sequence < 1 || len(x.Lines) == 0 || len(x.Lines) > 200 || x.SoldAt.Year() < 2000 || x.SoldAt.Year() > 9999 {
		f.Wrong("items", "Ada nota yang isinya nggak lengkap.")
	}
	n.total = f.Money("items", x.Total, "Ada nota yang totalnya nggak kebaca.")
	if got := f.Money("items", x.Received, "Ada nota yang uangnya nggak kebaca."); got < n.total {
		f.Wrong("items", "Ada nota yang uangnya kurang.")
	}
	n.added = readAdded(f, x.Charges)
	for i := range x.Lines {
		l := &x.Lines[i]
		if l.Billed != nil {
			f.Qty("items", *l.Billed, "Ada nota yang jumlahnya nggak kebaca.")
		}
		f.Qty("items", l.Quantity, "Ada nota yang jumlahnya nggak kebaca.")
		f.Price("items", l.Price, "Ada nota yang harganya nggak kebaca.")
		l.Name, l.Unit = f.Text("items", l.Name, 92, "Ada nota yang nama barangnya kosong."), f.Text("items", l.Unit, 30, "Ada nota yang satuannya kosong.")
	}
	if err := f.Err(); err != nil {
		return n, err
	}
	n.OfflineSale = x
	n.raw, err = json.Marshal(x)
	sum := sha256.Sum256(n.raw)
	n.hash = sum[:]
	return n, err
}

// readAdded membaca layanan, ongkir, pajak, dan pembulatan yang tercetak di nota pembelinya.
func readAdded(f workspace.Form, in *[]contract.OfflineCharge) money.Charges {
	out := money.Charges{}
	if in == nil {
		return out
	}
	const odd = "Ada nota yang tambahannya nggak kebaca."
	seen := map[string]bool{}
	for i := range *in {
		x := &(*in)[i]
		text, minus := x.Amount, false
		if x.Kind == money.Rounding {
			text, minus = strings.CutPrefix(text, "-")
		}
		c := money.Charge{Kind: string(x.Kind), Name: f.Text("items", x.Name, 30, odd), Rate: x.Rate, Amount: f.Money("items", text, odd)}
		if minus {
			c.Amount = -c.Amount
		}
		if x.Name = c.Name; !x.Kind.Valid() || seen[c.Kind] || c.Rate < 0 || c.Rate > 2000 || len(*in) > 4 {
			f.Wrong("items", odd)
		}
		seen[c.Kind], out = true, append(out, c)
	}
	return out
}

func (n note) summary() string {
	s := make([]string, len(n.Lines))
	for i, l := range n.Lines {
		s[i] = l.Name + " " + strings.Replace(l.Quantity, ".", ",", 1) + " " + l.Unit
	}
	return workspace.Cut(strings.Join(s, ", "), 2000)
}

// request memakai harga yang ditagih. Kalau beda dari daftar, baru bisa masuk setelah pemilik setuju.
func (n note) request() contract.SellRequest {
	cash := contract.SellRequestMethod("cash")
	in := contract.SellRequest{Method: cash, Received: n.Received, Billed: &n.Total}
	if d := n.added.Sum(money.Delivery); d > 0 {
		text := d.String()
		in.Cart.Delivery = &text
	}
	reason := "Dijual waktu internet putus"
	for _, l := range n.Lines {
		in.Cart.Lines = append(in.Cart.Lines, contract.CartLine{ProductId: l.ProductId, UnitId: l.UnitId, Quantity: l.Quantity, Price: &l.Price, Reason: &reason})
	}
	return in
}

var badPermit = problem.New(http.StatusForbidden, "PERMIT_INVALID", "Izin jualan tanpa internetnya nggak dikenal.")

// permit membuktikan kiriman ini datang dari perangkat yang memegang izinnya.
func (s Service) permit(ctx context.Context, p *workspace.Place, id uuid.UUID, key string) (r dbgen.FindOfflinePermitRow, err error) {
	r, err = p.FindOfflinePermit(ctx, dbgen.FindOfflinePermitParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && !hmac.Equal(r.KeyHash, s.permitKey(key))) {
		return r, badPermit
	}
	return r, err
}

// SendOffline menjawab tiap nota sendiri-sendiri. Satu yang bermasalah tidak menahan yang lain, dan tidak ada yang hilang diam-diam.
func (s Service) SendOffline(ctx context.Context, c workspace.Caller, at workspace.At, in contract.OfflineSalesRequest) (out contract.OfflineResultList, err error) {
	out.Items = []contract.OfflineResult{}
	if len(in.Items) == 0 || len(in.Items) > offlinePerBatch {
		return out, problem.Field("items", "Kirim 1 sampai 20 nota sekali jalan.")
	}
	notes := make([]note, len(in.Items))
	for i, x := range in.Items {
		if notes[i], err = readNote(x); err != nil {
			return out, err
		}
	}
	for _, n := range notes {
		r, err := s.receive(ctx, c, at, in.PermitId, in.Key, n)
		if err != nil {
			return out, err
		}
		out.Items = append(out.Items, r)
		c.Admit = nil // jatahnya dihitung sekali untuk satu kiriman
	}
	return out, nil
}

func (s Service) receive(ctx context.Context, c workspace.Caller, at workspace.At, permit uuid.UUID, key string, n note) (out contract.OfflineResult, err error) {
	// once menjalankan fn kalau notanya benar-benar baru.
	once := func(fn func(context.Context, *workspace.Place, dbgen.FindOfflinePermitRow) error) error {
		return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.SalesCreate), func(ctx context.Context, p *workspace.Place) error {
			o, err := s.permit(ctx, p, permit, key)
			if err != nil {
				return err
			}
			var known bool
			if out, known, err = replayed(ctx, p, o.ID, n); err != nil || known {
				return err
			}
			return fn(ctx, p, o)
		})
	}
	err = once(func(ctx context.Context, p *workspace.Place, o dbgen.FindOfflinePermitRow) error {
		if same, err := n.claim(ctx, p, o); err != nil || same != nil {
			if err == nil {
				err = n.save(ctx, p, o.ID, "posted", same, nil)
			}
			if err != nil {
				return err
			}
			out, _, err = replayed(ctx, p, o.ID, n)
			return err
		}
		if err := suspicious(ctx, p, o, n); err != nil {
			return err
		}
		done, err := s.sell(ctx, p, n.request(), &offline{soldAt: n.SoldAt, actor: o.MemberID, shift: o.ShiftID})
		if err != nil {
			return err
		}
		if err := n.save(ctx, p, o.ID, "posted", &done.ID, nil); err != nil {
			return err
		}
		out, _, err = replayed(ctx, p, o.ID, n)
		return err
	})
	why := held(err)
	if why == nil {
		return out, err
	}
	// Yang ditolak aturan sudah dibatalkan utuh. Barangnya telanjur keluar, jadi buktinya disimpan dan ditunggu keputusan pemilik.
	err = once(func(ctx context.Context, p *workspace.Place, o dbgen.FindOfflinePermitRow) error {
		// Nomornya tetap dikunci, supaya nota biasa yang datang belakangan tidak masuk selagi ini menunggu.
		if _, err := n.claim(ctx, p, o); err != nil && held(err) == nil {
			return err
		}
		if err := n.save(ctx, p, o.ID, "review", nil, why); err != nil {
			return err
		}
		out, _, err = replayed(ctx, p, o.ID, n)
		return err
	})
	return out, err
}

var soldAlready = problem.Rule("ALREADY_SOLD", "Nomor notanya udah kepakai buat nota lain. Cocokin dulu sama riwayatnya.")

// claim merebut nomor kirimnya. Kalau nota biasanya ternyata sudah masuk dan jawabannya cuma hilang di jalan, yang dikembalikan nota itu.
// Yang datang bersamaan antre di sini sampai yang pertama selesai.
func (n note) claim(ctx context.Context, p *workspace.Place, o dbgen.FindOfflinePermitRow) (*uuid.UUID, error) {
	got, err := p.ClaimIdempotencyKey(ctx, dbgen.ClaimIdempotencyKeyParams{TenantID: p.Tenant, Operation: sellKey, Key: n.Id, RequestHash: n.hash})
	if err != nil {
		return nil, err
	}
	if got == 1 {
		_, err := p.SaveIdempotencyResult(ctx, dbgen.SaveIdempotencyResultParams{TenantID: p.Tenant, Operation: sellKey, Key: n.Id, Result: []byte(`{"offline":true}`)})
		return nil, err
	}
	x, err := p.FindSoldTwice(ctx, dbgen.FindSoldTwiceParams{TenantID: p.Tenant, Key: n.Id})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, soldAlready
	}
	if err != nil {
		return nil, err
	}
	if x.OutletID != p.Outlet.ID || x.ActorID != o.MemberID || x.Total != n.total {
		return nil, soldAlready
	}
	return &x.ID, nil
}

// soldOffline menjawab nota biasa yang ternyata sudah masuk sebagai nota tanpa internet.
func soldOffline(ctx context.Context, p *workspace.Place, key uuid.UUID, otherwise error) (out sold, err error) {
	r, err := p.FindOfflineSale(ctx, dbgen.FindOfflineSaleParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: key})
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && r.MemberID != p.Me()) {
		return out, otherwise
	}
	if err != nil {
		return out, err
	}
	if r.SaleID == nil {
		return out, problem.New(http.StatusConflict, "OFFLINE_WAITING", "Nota ini udah kami terima, tinggal dicek pemilik. Jangan dicatat lagi, ya.")
	}
	var n contract.OfflineSale
	if err := json.Unmarshal(r.Content, &n); err != nil {
		return out, err
	}
	got, err := money.ParseRupiah(n.Received)
	return sold{ID: *r.SaleID, Change: got - r.Total}, err
}

// held memilih kegagalan karena isi notanya. Yang karena izin, server sibuk, atau bentrok tetap gagal, supaya perangkatnya mengirim ulang.
func held(err error) *problem.Problem {
	if errors.Is(err, money.ErrTooLarge) {
		return problem.Rule("TOO_LARGE", "Angkanya kegedean.")
	}
	p := new(problem.Problem)
	if !errors.As(err, &p) || (p.Status != http.StatusUnprocessableEntity && p.Status != http.StatusBadRequest) || p.Code == "OUTLET_RESTING" {
		return nil
	}
	out := *p
	for _, m := range p.Fields {
		if p.Code == "INVALID_INPUT" {
			out.Message = m
		}
	}
	out.Message = workspace.Cut(out.Message, 300)
	return &out
}

// suspicious menahan yang tidak bisa langsung dipercaya, walau barang dan harganya cocok.
func suspicious(ctx context.Context, p *workspace.Place, o dbgen.FindOfflinePermitRow, n note) error {
	sum, err := p.SumOfflinePermit(ctx, dbgen.SumOfflinePermitParams{TenantID: p.Tenant, PermitID: o.ID, Sequence: n.Sequence})
	if err != nil {
		return err
	}
	switch {
	case o.MemberID != p.Me():
		return problem.Rule("SENT_BY_OTHER", "Dikirim dari akun orang lain, bukan kasir yang jual.")
	case o.DeviceRemoved:
		return problem.Rule("DEVICE_REMOVED", "Perangkatnya udah dihapus dari cabang ini.")
	case n.SoldAt.Before(o.IssuedAt.Add(-time.Second)) || n.SoldAt.After(o.ExpiresAt) || n.SoldAt.After(time.Now().Add(time.Minute)):
		return problem.Rule("TIME_ODD", "Jam di perangkatnya nggak cocok.")
	case time.Since(n.SoldAt) > offlineOldest:
		return problem.Rule("TOO_OLD", "Notanya udah lebih dari 45 hari. Cocokin dulu sama riwayatnya, siapa tahu udah kecatat.")
	case sum.Previous != n.Sequence-1:
		return problem.Rule("SEQUENCE_GAP", "Ada nota sebelum ini yang belum masuk. Tanya kasirnya, ya.")
	case sum.Notes >= offlineNotes || sum.Total+n.total > offlineTotal:
		return problem.Rule("OVER_LIMIT", "Lewat batas jualan tanpa internet.")
	}
	return nil
}

// replayed menjawab kiriman ulang dengan hasil yang sudah tersimpan. Nomor yang sama dengan isi lain tidak pernah menimpa.
func replayed(ctx context.Context, p *workspace.Place, permit uuid.UUID, n note) (out contract.OfflineResult, known bool, err error) {
	out.Id = n.Id
	r, err := p.FindOfflineSale(ctx, dbgen.FindOfflineSaleParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: n.Id})
	if err == nil && r.PermitID == permit && bytes.Equal(r.ContentHash, n.hash) {
		out.Status, out.Number, out.Code, out.Message = contract.OfflineResultStatus(r.Status), r.Number, r.HeldCode, r.HeldReason
		if r.DecisionNote != nil {
			out.Message = r.DecisionNote
		}
		return out, true, nil
	}
	taken := err == nil
	if errors.Is(err, pgx.ErrNoRows) {
		taken, err = p.OfflineSequenceTaken(ctx, dbgen.OfflineSequenceTakenParams{TenantID: p.Tenant, ID: n.Id, PermitID: permit, Sequence: n.Sequence})
	}
	if err != nil || !taken {
		return out, false, err
	}
	code, message := "OFFLINE_CONFLICT", "Nomor nota ini udah dipakai untuk isi lain. Jangan dihapus dulu, hubungi bantuan."
	out.Status, out.Code, out.Message = "conflict", &code, &message
	return out, true, nil
}

func (n note) save(ctx context.Context, p *workspace.Place, permit uuid.UUID, status string, sale *uuid.UUID, why *problem.Problem) error {
	r := dbgen.InsertOfflineSaleParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: n.Id, PermitID: permit, Sequence: n.Sequence, SoldAt: n.SoldAt, SentBy: p.Me(),
		Content: n.raw, ContentHash: n.hash, Summary: n.summary(), Total: n.total, Status: status, SaleID: sale}
	if why != nil {
		r.HeldCode, r.HeldReason = &why.Code, &why.Message
	}
	return p.InsertOfflineSale(ctx, r)
}

/* Keputusan pemilik */

func offlineRequests(ctx context.Context, p *workspace.Place) (out []request, err error) {
	rows, err := p.ListOfflineReview(ctx, dbgen.ListOfflineReviewParams{TenantID: p.Tenant, OutletID: p.Outlet.ID})
	for _, r := range rows {
		if p.IsOwner() || r.MemberID == p.Me() {
			out = append(out, request{offline: true, Approval: contract.Approval{Id: r.ID, Kind: "offline", At: r.SoldAt, Actor: r.Actor, Title: r.Summary, Reason: workspace.Str(r.HeldReason), Gross: r.Total, Total: r.Total, CanDecide: p.IsOwner()}})
		}
	}
	return out, err
}

// decideOffline mencatat notanya dengan harga yang benar-benar ditagih, atau menutupnya dengan alasan. Buktinya tetap tersimpan.
func (s Service) decideOffline(ctx context.Context, p *workspace.Place, id uuid.UUID, approve bool, why *string) error {
	r, err := p.FindOfflineSale(ctx, dbgen.FindOfflineSaleParams{TenantID: p.Tenant, OutletID: p.Outlet.ID, ID: id})
	if err != nil {
		return err
	}
	me := p.Me()
	row := dbgen.DecideOfflineSaleParams{TenantID: p.Tenant, ID: id, Status: "voided", DecidedBy: &me, DecisionNote: why}
	if approve {
		var n note
		if err := json.Unmarshal(r.Content, &n.OfflineSale); err != nil {
			return err
		}
		o := &offline{soldAt: r.SoldAt, actor: r.MemberID, shift: r.ShiftID, approved: true, lines: n.Lines, charges: readAdded(workspace.Form{}, n.Charges).Solid()}
		// Jam yang tidak masuk akal diganti jam notanya diterima, supaya tidak masuk ke laporan hari yang salah.
		if o.soldAt.Before(r.IssuedAt.Add(-time.Second)) || o.soldAt.After(r.ExpiresAt) || o.soldAt.After(r.ReceivedAt) {
			o.soldAt = r.ReceivedAt
		}
		done, err := s.sell(ctx, p, n.request(), o)
		if err != nil {
			return err
		}
		row.Status, row.SaleID = "posted", &done.ID
	}
	return workspace.Changed(p.DecideOfflineSale(ctx, row))
}
