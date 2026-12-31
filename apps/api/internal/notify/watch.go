package notify

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/workspace"
)

const (
	every      = 5 * time.Minute // tiap ruang usaha diperiksa sesering ini
	batchSize  = 50
	keepDays   = 60
	summaryAt  = 20 // jam ringkasan di zona cabang
	planWarns  = 3 * 24 * time.Hour
	maxNamed   = 5
	chatWaits  = time.Hour      // chat pembeli yang belum dibalas selama ini diingatkan sekali
	orderWaits = time.Hour      // pesanan toko yang belum dijawab selama ini diingatkan
	orderLast  = 12 * time.Hour // lalu sekali lagi sebelum batasnya habis
	orderEnds  = 24 * time.Hour // sama dengan requestAge di toko online
	timeLayout = "15.04"
)

// Service mengantar notifikasi dan mencari kejadian yang datangnya dari waktu, misalnya kasir yang lupa ditutup.
type Service struct {
	DB   *db.DB
	Box  *secret.Box
	Send Sender // kosong berarti penyedianya belum dipasang, jadi yang ada cuma riwayat
	Now  func() time.Time
	// Months membuat tagihan langganan yang tanggalnya sudah sampai. Kosong berarti tidak ada yang ditagih otomatis.
	Months func(ctx context.Context, tenant uuid.UUID, now time.Time) error
	// Arrivals menganggap sampai pesanan toko online yang sudah lama dikirim. Kosong berarti tidak ada yang dimajukan sendiri.
	Arrivals func(ctx context.Context, tenant uuid.UUID, now time.Time) error
	// Peeks membaca isi kejadian yang tersimpan terkunci, misalnya chat pembeli, tepat sebelum ditampilkan.
	Peeks map[string]Peek
}

func (s Service) now() time.Time {
	if s.Now != nil {
		return s.Now()
	}
	return time.Now()
}

func (s Service) Watch(ctx context.Context) {
	t := time.NewTicker(10 * time.Second)
	defer t.Stop()
	for {
		if err := s.Sweep(ctx); err != nil && ctx.Err() == nil {
			slog.ErrorContext(ctx, "kejadian dari waktu belum bisa diperiksa", "error", err)
		}
		if err := s.Deliver(ctx); err != nil && ctx.Err() == nil {
			slog.ErrorContext(ctx, "antrean notifikasi belum bisa dikirim", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}

// Sweep memeriksa ruang usaha yang sudah gilirannya. Satu yang gagal tidak menahan yang lain.
func (s Service) Sweep(ctx context.Context) error {
	for ctx.Err() == nil {
		var due []uuid.UUID
		if err := s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
			due, err = q.ClaimSweeps(ctx, dbgen.ClaimSweepsParams{Seconds: int32(every.Seconds()), Size: batchSize})
			return err
		}); err != nil {
			return err
		}
		for _, t := range due {
			if err := s.SweepTenant(ctx, t, s.now()); err != nil && ctx.Err() == nil {
				slog.ErrorContext(ctx, "ruang usaha ini belum selesai diperiksa", "tenant", t, "error", err)
			}
		}
		if len(due) < batchSize {
			break
		}
	}
	return ctx.Err()
}

// SweepTenant memeriksa satu ruang usaha. Tiap usaha punya transaksinya sendiri supaya tidak memegang database lama-lama.
func (s Service) SweepTenant(ctx context.Context, tenant uuid.UUID, now time.Time) error {
	var ids []uuid.UUID
	if err := workspace.Behind(ctx, s.DB, tenant, func(ctx context.Context, w *workspace.Space) error {
		if err := w.DropOldPhotos(ctx, tenant); err != nil {
			return err
		}
		if w.Plan.Closing != nil {
			// Usaha yang lagi ditutup tidak dikabari apa-apa lagi. Yang 30 harinya lewat datanya dihapus, dan database memeriksanya sekali lagi.
			if w.Plan.Closing.After(time.Now()) {
				return nil
			}
			done, err := w.EraseTenant(ctx, tenant)
			if err == nil && done {
				slog.InfoContext(ctx, "data usaha yang ditutup sudah dihapus", "tenant", tenant)
			}
			return err
		}
		rows, err := w.ListBusinesses(ctx, tenant)
		if err != nil || len(rows) == 0 {
			return err
		}
		for _, r := range rows {
			ids = append(ids, r.ID)
		}
		if _, err := w.ForgetNotifications(ctx, dbgen.ForgetNotificationsParams{TenantID: tenant, Days: keepDays}); err != nil {
			return err
		}
		if err := w.ForgetTold(ctx, tenant); err != nil {
			return err
		}
		if _, err := w.ForgetActivity(ctx, tenant); err != nil {
			return err
		}
		// Data pembeli toko online tidak disimpan lebih lama dari yang dijanjikan di halaman tokonya.
		if err := errors.Join(w.ForgetStoreBuyers(ctx, tenant), w.ForgetStoreChats(ctx, tenant)); err != nil {
			return err
		}
		return errors.Join(helpAsked(ctx, w), planEnding(ctx, w, now), priceRises(ctx, w, now))
	}); err != nil {
		return err
	}
	if s.Months != nil && len(ids) > 0 {
		if err := s.Months(ctx, tenant, now); err != nil {
			return err
		}
	}
	if s.Arrivals != nil && len(ids) > 0 {
		if err := s.Arrivals(ctx, tenant, now); err != nil {
			return err
		}
	}
	for _, id := range ids {
		if err := workspace.Behind(ctx, s.DB, tenant, func(ctx context.Context, w *workspace.Space) error { return business(ctx, w, id, now) }); err != nil {
			return err
		}
	}
	return nil
}

func ownersOf(ctx context.Context, w *workspace.Space) ([]uuid.UUID, error) {
	all, err := people(ctx, w.Queries, w.Tenant)
	users := []uuid.UUID{}
	for _, a := range all {
		if a.Owner() {
			users = append(users, a.UserID)
		}
	}
	return users, err
}

// priceRises mengabari pemilik yang memakai paket atau fitur yang harganya sudah diumumkan naik. Yang tidak memakai tidak diganggu.
func priceRises(ctx context.Context, w *workspace.Space, now time.Time) error {
	notices, err := w.ListPriceNotices(ctx)
	if err != nil || len(notices) == 0 {
		return err
	}
	addons, err := w.ListAddonRows(ctx)
	if err != nil {
		return err
	}
	users, err := ownersOf(ctx, w)
	if err != nil {
		return err
	}
	for _, n := range notices {
		if !n.StartsAt.After(now) {
			continue
		}
		name, details := "", []Detail(nil)
		line := func(label string, was, next money.Rupiah) {
			if was != next {
				details = append(details, Detail{Label: label, Value: was.Text() + " jadi " + next.Text()})
			}
		}
		if n.Kind == "plan" {
			if !slices.ContainsFunc(w.Plan.Periods, func(p plan.Period) bool { return p.Plan == n.Item }) {
				continue
			}
			for _, p := range w.Plan.Plans() {
				if p.Key == n.Item && n.Price6 != nil && n.Price12 != nil {
					name = "Paket " + p.Name
					line("Sebulan", p.Prices[1], n.Price1)
					line("6 bulan", p.Prices[6], *n.Price6)
					line("Setahun", p.Prices[12], *n.Price12)
				}
			}
		} else {
			if !slices.ContainsFunc(w.Plan.Addons, func(a plan.Addon) bool { return a.SKU == n.Item }) {
				continue
			}
			for _, a := range addons {
				if a.Sku == n.Item {
					name = a.Name
					line("Harganya", a.Price, n.Price1)
				}
			}
		}
		if name == "" {
			continue
		}
		day := n.StartsAt.In(jakarta).Format("02/01/2006")
		details = append(details, Detail{Label: "Mulai", Value: day}, Detail{Label: "Yang udah dibayar", Value: "Nggak berubah sampai masanya habis"})
		if err := write(ctx, w.Queries, w.Tenant, nil, nil, users, Event{Kind: PriceRise, Key: n.Kind + ":" + n.Item + ":" + n.AnnouncedAt.UTC().Format(time.RFC3339), Title: "Harga " + name + " berubah mulai " + day, Summary: "Yang udah kamu bayar nggak berubah",
			Module: "paket", Details: details}); err != nil {
			return err
		}
	}
	return nil
}

var jakarta = time.FixedZone("WIB", 7*60*60)

// helpAsked mengabari pemilik kalau tim lagi dimintai bantuan buat masuk ke akunnya, dan sekali lagi waktu kodenya dibuat.
func helpAsked(ctx context.Context, w *workspace.Space) error {
	users, err := ownersOf(ctx, w)
	if err != nil {
		return err
	}
	for _, u := range users {
		if err = w.SetScope(ctx, dbgen.SetScopeParams{UserID: u.String(), TenantID: w.Tenant.String()}); err != nil {
			return err
		}
		x, err := w.MyHelp(ctx, u)
		if errors.Is(err, pgx.ErrNoRows) {
			continue
		}
		if err != nil {
			return err
		}
		e := Event{Kind: HelpAsked, Key: x.ID.String(), Title: "Ada yang minta dibantu masuk ke akunmu", Summary: "Kalau bukan kamu, tolak sekarang", Details: []Detail{{Label: "Dimintain ke", Value: "Tim BantuUMKM"}, {Label: "Kalau bukan kamu", Value: "Tekan Bukan aku, tolak, di kotak paling atas"}}}
		if x.CodeAt != nil {
			e.Key, e.Title = x.ID.String()+":kode", "Kode buat masuk ke akunmu udah dibuat"
		}
		if err = write(ctx, w.Queries, w.Tenant, nil, nil, []uuid.UUID{u}, e); err != nil {
			return err
		}
	}
	return w.SetScope(ctx, dbgen.SetScopeParams{UserID: uuid.Nil.String(), TenantID: w.Tenant.String()})
}

func planEnding(ctx context.Context, w *workspace.Space, now time.Time) error {
	// Yang sudah bayar paket berikutnya tidak ditakut-takuti.
	end := w.Plan.Periods[len(w.Plan.Periods)-1].EndAt
	left := end.Sub(now)
	if (w.Plan.Status != plan.Trial && w.Plan.Status != plan.Active) || left <= 0 || left > planWarns {
		return nil
	}
	users, err := ownersOf(ctx, w)
	if err != nil {
		return err
	}
	days := int((left + 24*time.Hour - 1) / (24 * time.Hour))
	name, after := "Paketmu", fmt.Sprintf("Masih bisa nyatet %d hari, setelah itu cuma bisa dilihat", int(plan.Grace().Hours()/24))
	if w.Plan.Status == plan.Trial {
		name, after = "Masa cobamu", "Datamu tetap ada, tapi cuma bisa dilihat"
	}
	return write(ctx, w.Queries, w.Tenant, nil, nil, users, Event{Kind: PlanEnding, Key: end.UTC().Format(time.RFC3339), Title: fmt.Sprintf("%s habis %d hari lagi", name, days), Summary: "Perpanjang biar bisa tetap nyatet",
		Module: "paket", Details: []Detail{{Label: "Sisa waktu", Value: fmt.Sprintf("%d hari", days)}, {Label: "Kalau lewat", Value: after}}})
}

func business(ctx context.Context, w *workspace.Space, id uuid.UUID, now time.Time) error {
	b, err := w.Alive(ctx, id)
	if errors.Is(err, access.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	answers, err := w.ListTeamAnswers(ctx, dbgen.ListTeamAnswersParams{TenantID: w.Tenant, BusinessID: id})
	if err != nil {
		return err
	}
	for _, a := range answers {
		if err := tell(ctx, w, b, nil, uuid.Nil, Event{Kind: HelpAnswer, Key: a.ID.String(), Title: "Pertanyaanmu udah dijawab", Summary: "Soal " + a.Title, Module: "bantuan", Details: []Detail{{Label: "Soal", Value: a.Title}, {Label: "Dijawab oleh", Value: "Tim BantuUMKM"}}}); err != nil {
			return err
		}
	}
	verdicts, err := w.ListStoreVerdicts(ctx, dbgen.ListStoreVerdictsParams{TenantID: w.Tenant, BusinessID: &id})
	if err != nil {
		return err
	}
	for _, v := range verdicts {
		e := Event{Kind: StoreTeam, Key: v.ID.String(), Module: catalog.OnlineStore}
		switch v.Decision {
		case "setuju":
			e.Title, e.Summary = "Toko online-mu udah tampil", "Tinggal bagiin alamatnya ke pembelimu"
		case "tolak":
			e.Title, e.Summary = "Toko online-mu perlu dibetulin", "Betulin yang ditulis tim kami, terus terbitkan lagi"
		case "tutup":
			e.Title, e.Summary = "Toko online-mu ditutup tim kami", "Buka buat baca alasannya"
		case "buka":
			e.Title, e.Summary = "Toko online-mu udah dibuka lagi", "Pembeli udah bisa lihat tokomu"
		default:
			continue
		}
		if v.Reason != "" {
			e.Details = []Detail{{Label: "Pesan dari tim kami", Value: v.Reason}}
		}
		if err := tell(ctx, w, b, nil, uuid.Nil, e); err != nil {
			return err
		}
	}
	outlets, err := w.ListOutlets(ctx, w.Tenant)
	if err != nil {
		return err
	}
	for _, o := range outlets {
		if o.BusinessID != id {
			continue
		}
		zone, err := time.LoadLocation(o.Timezone)
		if err != nil {
			zone = time.UTC
		}
		x := sweep{w: w, b: b, o: o, now: now.In(zone)}
		// Satu pemeriksaan yang gagal tidak membuang hasil yang lain.
		for _, f := range []struct {
			kind string
			run  func(context.Context) error
		}{{ShiftOpen, x.shifts}, {LowStock, x.stock}, {LateOrder, x.late}, {LatePurchase, x.purchases}, {DebtDue, x.debts}, {DayDone, x.summary}, {StoreChat, x.chats}, {StoreOrder, x.requests}} {
			if err := safely(ctx, w.Tx(), f.kind, func() error { return f.run(ctx) }); err != nil {
				return err
			}
		}
	}
	return nil
}

type sweep struct {
	w   *workspace.Space
	b   workspace.Business
	o   dbgen.ListOutletsRow
	now time.Time
}

func (x sweep) on(module string) bool { return slices.Contains(x.b.Active, module) }

func (x sweep) tell(ctx context.Context, e Event) error {
	return tell(ctx, x.w, x.b, &x.o.ID, uuid.Nil, e)
}

// requests mengingatkan pesanan toko yang belum dijawab dua kali: sesudah sejam, dan sebelum hangus.
func (x sweep) requests(ctx context.Context) error {
	if !x.on(catalog.OnlineStore) || x.now.Hour() < quietUntil || x.now.Hour() >= quietFrom {
		return nil
	}
	rows, err := x.w.ListWaitingRequests(ctx, dbgen.ListWaitingRequestsParams{TenantID: x.w.Tenant, OutletID: x.o.ID, Before: x.now.Add(-orderWaits), After: x.now.Add(-orderEnds)})
	for _, r := range rows {
		e := Event{Kind: StoreOrder, Key: r.ID.String() + ":ingat", Title: "Pesanan online belum dijawab", Summary: "Nomor " + r.Number + ", pembelinya udah nunggu lebih dari sejam", Module: catalog.OnlineStore}
		if age := x.now.Sub(r.CreatedAt); age >= orderLast && r.Pay == "whatsapp" {
			e.Key, e.Title = r.ID.String()+":hampir", "Pesanan online hampir hangus"
			e.Summary = fmt.Sprintf("Nomor %s, tinggal %d jam lagi buat dijawab", r.Number, max(int((orderEnds-age)/time.Hour), 1))
		}
		if err := x.tell(ctx, e); err != nil {
			return err
		}
	}
	return err
}

// chats mengingatkan sekali tiap pesan terakhir pembeli yang belum dibalas, juga yang sudah dibaca. Yang datang malam diingatkan paginya, karena kabar di jam tenang dibuang.
func (x sweep) chats(ctx context.Context) error {
	if !x.on(catalog.OnlineStore) || x.now.Hour() < quietUntil || x.now.Hour() >= quietFrom {
		return nil
	}
	rows, err := x.w.ListWaitingChats(ctx, dbgen.ListWaitingChatsParams{TenantID: x.w.Tenant, OutletID: x.o.ID, Before: x.now.Add(-chatWaits), After: x.now.Add(-48 * time.Hour)})
	for _, r := range rows {
		if err := x.tell(ctx, Event{Kind: StoreChat, Key: fmt.Sprintf("%s:%s:ingat", r.ID, r.MessageID), Title: "Ada chat yang belum dijawab", Summary: "Pembelinya udah nunggu lebih dari sejam", Module: catalog.OnlineStore}); err != nil {
			return err
		}
	}
	return err
}

func (x sweep) shifts(ctx context.Context) error {
	if !x.on("kas") {
		return nil
	}
	rows, err := x.w.ListLongShifts(ctx, dbgen.ListLongShiftsParams{TenantID: x.w.Tenant, OutletID: x.o.ID})
	for _, r := range rows {
		if err := x.tell(ctx, Event{Kind: ShiftOpen, Key: r.ID.String(), Member: &r.OpenedBy, Title: "Kasirmu belum ditutup", Summary: "Udah kebuka lebih dari 12 jam", Module: "kas",
			Details: []Detail{{Label: "Dibuka", Value: r.OpenedAt.In(x.now.Location()).Format("02/01/2006, " + timeLayout)}, {Label: "Yang perlu dilakuin", Value: "Hitung uang di laci, lalu tutup kasir"}}}); err != nil {
			return err
		}
	}
	return err
}

// fresh menyisakan yang belum pernah dikabari dan menandainya.
func (x sweep) fresh(ctx context.Context, kind string, ids []uuid.UUID) (map[uuid.UUID]bool, error) {
	out := map[uuid.UUID]bool{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := x.w.TellOnce(ctx, dbgen.TellOnceParams{TenantID: x.w.Tenant, BusinessID: x.b.ID, OutletID: x.o.ID, Kind: kind, Objects: ids})
	for _, id := range rows {
		out[id] = true
	}
	return out, err
}

func more(names []string) string {
	if n := len(names) - maxNamed; n > 0 {
		return strings.Join(names[:maxNamed], ", ") + fmt.Sprintf(", dan %d lagi", n)
	}
	return strings.Join(names, ", ")
}

func (x sweep) stock(ctx context.Context) error {
	if !x.on("stok") {
		return nil
	}
	if err := x.w.ForgetRestocked(ctx, dbgen.ForgetRestockedParams{TenantID: x.w.Tenant, OutletID: x.o.ID}); err != nil {
		return err
	}
	rows, err := x.w.ListLowAll(ctx, dbgen.ListLowAllParams{TenantID: x.w.Tenant, OutletID: x.o.ID})
	if err != nil {
		return err
	}
	ids := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	fresh, err := x.fresh(ctx, LowStock, ids)
	if err != nil || len(fresh) == 0 {
		return err
	}
	names, least := []string{}, ""
	for _, r := range rows {
		if fresh[r.ID] {
			names = append(names, r.Name)
			if least == "" {
				least = fmt.Sprintf("%s, sisa %s %s", r.Name, r.Quantity.Text(), r.BaseUnit)
			}
		}
	}
	title := fmt.Sprintf("%d barang mau habis", len(names))
	if len(names) == 1 {
		title = names[0] + " mau habis"
	}
	return x.tell(ctx, Event{Kind: LowStock, Key: uuid.NewString(), Title: title, Summary: "Udah di bawah batas yang kamu pasang", Module: "stok",
		Details: []Detail{{Label: "Barangnya", Value: more(names)}, {Label: "Paling sedikit", Value: least}}})
}

func (x sweep) late(ctx context.Context) error {
	boards, _ := x.b.Boards(access.Grant{Owner: true})
	if len(boards) == 0 {
		return nil
	}
	rows, err := x.w.ListOverdue(ctx, dbgen.ListOverdueParams{TenantID: x.w.Tenant, OutletID: x.o.ID, Modules: boards})
	if err != nil {
		return err
	}
	ids := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	fresh, err := x.fresh(ctx, LateOrder, ids)
	if err != nil {
		return err
	}
	for _, m := range boards {
		numbers, oldest := []string{}, time.Time{}
		for _, r := range rows {
			if r.Module == m && fresh[r.ID] {
				if numbers = append(numbers, r.Number); oldest.IsZero() {
					oldest = r.EndsAt
				}
			}
		}
		if len(numbers) == 0 {
			continue
		}
		title := fmt.Sprintf("%d pesanan lewat waktunya", len(numbers))
		if len(numbers) == 1 {
			title = "Pesanan " + numbers[0] + " lewat waktunya"
		}
		if err := x.tell(ctx, Event{Kind: LateOrder, Key: uuid.NewString(), Title: title, Summary: "Paling lama telat " + span(x.now.Sub(oldest)), Module: m,
			Details: []Detail{{Label: "Nomornya", Value: more(numbers)}, {Label: "Paling lama", Value: "Telat " + span(x.now.Sub(oldest))}}}); err != nil {
			return err
		}
	}
	return nil
}

func span(d time.Duration) string {
	switch {
	case d >= 24*time.Hour:
		return fmt.Sprintf("%d hari", int(d.Hours()/24))
	case d >= time.Hour:
		return fmt.Sprintf("%d jam", int(d.Hours()))
	}
	return fmt.Sprintf("%d menit", max(int(d.Minutes()), 1))
}

func (x sweep) purchases(ctx context.Context) error {
	if !x.on("pembelian") {
		return nil
	}
	rows, err := x.w.ListLatePurchases(ctx, dbgen.ListLatePurchasesParams{TenantID: x.w.Tenant, OutletID: x.o.ID, Timezone: x.o.Timezone})
	if err != nil {
		return err
	}
	ids := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	fresh, err := x.fresh(ctx, LatePurchase, ids)
	if err != nil || len(fresh) == 0 {
		return err
	}
	from, day := []string{}, money.Day("")
	for _, r := range rows {
		if fresh[r.ID] {
			if day == "" {
				day = r.ExpectedOn
			}
			if !slices.Contains(from, r.Supplier) {
				from = append(from, r.Supplier)
			}
		}
	}
	title := "Belanjaan belum datang"
	if len(fresh) > 1 {
		title = fmt.Sprintf("%d belanjaan belum datang", len(fresh))
	}
	return x.tell(ctx, Event{Kind: LatePurchase, Key: uuid.NewString(), Title: title, Summary: "Dari " + more(from), Module: "pembelian",
		Details: []Detail{{Label: "Pemasok", Value: more(from)}, {Label: "Perkiraan datang", Value: DayText(day)}, {Label: "Dihitung dari", Value: "Berapa hari sampai di Rencana belanja"}}})
}

// debts mengabari bon di hari harus dibayarnya, sekali tiap bon. Yang belum sempat dikabari, misalnya karena server mati, menyusul sampai seminggu.
func (x sweep) debts(ctx context.Context) error {
	if !x.on("pelanggan") || x.now.Hour() < quietUntil || x.now.Hour() >= quietFrom {
		return nil
	}
	rows, err := x.w.ListDueDebts(ctx, dbgen.ListDueDebtsParams{TenantID: x.w.Tenant, OutletID: x.o.ID, Today: money.DayOf(x.now)})
	if err != nil {
		return err
	}
	ids := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	fresh, err := x.fresh(ctx, DebtDue, ids)
	if err != nil || len(fresh) == 0 {
		return err
	}
	names, day, sum := []string{}, money.Day(""), money.Rupiah(0)
	for _, r := range rows {
		if !fresh[r.ID] {
			continue
		}
		if day == "" {
			day = r.DueOn
		}
		if sum += r.Debt; !slices.Contains(names, r.Customer) {
			names = append(names, r.Customer)
		}
	}
	title := fmt.Sprintf("Bon %d pelanggan waktunya dibayar", len(names))
	if len(names) == 1 {
		title = "Bon " + names[0] + " waktunya dibayar"
	}
	return x.tell(ctx, Event{Kind: DebtDue, Key: uuid.NewString(), Title: title, Summary: "Sisanya " + sum.Text(), Module: "pelanggan",
		Details: []Detail{{Label: "Pelanggan", Value: more(names)}, {Label: "Belum dibayar", Value: sum.Text()}, {Label: "Janji bayarnya", Value: DayText(day)}}})
}

func (x sweep) summary(ctx context.Context) error {
	if x.now.Hour() < summaryAt || !x.on("laporan") {
		return nil
	}
	key := x.o.ID.String() + ":" + x.now.Format(time.DateOnly)
	told, err := x.w.ToldToday(ctx, dbgen.ToldTodayParams{TenantID: x.w.Tenant, EventKey: DayDone + ":" + key})
	if err != nil || told {
		return err
	}
	d, err := x.w.DaySummary(ctx, dbgen.DaySummaryParams{TenantID: x.w.Tenant, OutletID: x.o.ID, Timezone: x.o.Timezone})
	if err != nil || d.Notes == 0 {
		return err // Yang tidak jualan hari ini tidak perlu diganggu.
	}
	diff := "Sama dengan kemarin"
	switch n := d.Notes - d.Before; {
	case n > 0:
		diff = fmt.Sprintf("Naik %d nota", n)
	case n < 0:
		diff = fmt.Sprintf("Turun %d nota", -n)
	}
	return x.tell(ctx, Event{Kind: DayDone, Key: key, Title: "Ringkasan jualan hari ini", Summary: fmt.Sprintf("%d nota sampai jam %s", d.Notes, x.now.Format(timeLayout)), Module: "laporan", Details: []Detail{
		{Label: "Jumlah nota", Value: fmt.Sprint(d.Notes)}, {Label: "Dibanding kemarin", Value: diff}, {Label: "Paling ramai", Value: fmt.Sprintf("Jam %d sampai %d", d.Busiest, d.Busiest+1)},
		{Label: "Uang masuk", Value: d.Income.Text(), Needs: access.Revenue}}})
}
