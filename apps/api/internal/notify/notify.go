package notify

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/workspace"
)

// Detail adalah satu baris rincian. Needs diisi kalau isinya butuh izin khusus, misalnya access.Revenue.
type Detail struct {
	Label string `json:"label"`
	Value string `json:"value"`
	Needs string `json:"needs,omitempty"`
}

// Event adalah satu kejadian. Key membuat kejadian yang sama cuma tercatat sekali, walau perintahnya diulang.
type Event struct {
	Kind, Key, Title, Summary string
	Module                    string // menu yang dibuka dari tombolnya, dan yang izinnya dilihat buat menu kerja
	Details                   []Detail
	// Member dan User membatasi ke satu orang. Izinnya tetap diperiksa.
	Member, User *uuid.UUID
	// Again mengabari lagi walau Key-nya sudah pernah. Yang lama diganti dengan nomor yang sama, jadi tidak menumpuk di HP.
	Again bool
}

const maxDetail = 200

// StoreRequestAge adalah batas pesanan toko online menunggu dijawab. Lewat dari itu dianggap batal.
const StoreRequestAge = 24 * time.Hour

func clip(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n-1]) + "…"
	}
	return s
}

// Tell mencatat kejadian dari dalam pekerjaan satu cabang. Kalau gagal, pekerjaannya tetap jalan: jualan tidak pernah batal gara-gara notifikasi.
func Tell(ctx context.Context, p *workspace.Place, e Event) error {
	return TellAt(ctx, p, p.Outlet.ID, e)
}

// TellAt sama dengan Tell, buat pekerjaan yang dibuka dari usahanya, bukan dari satu cabang.
func TellAt(ctx context.Context, p *workspace.Place, outlet uuid.UUID, e Event) error {
	return safely(ctx, p.Tx(), e.Kind, func() error { return tell(ctx, p.Space, p.Business, &outlet, p.User, e) })
}

// safely memakai titik simpan, jadi yang batal cuma notifikasinya. Sambungan yang putus tetap kesalahan.
func safely(ctx context.Context, tx pgx.Tx, kind string, fn func() error) error {
	if tx == nil {
		return fn()
	}
	point, err := tx.Begin(ctx)
	if err != nil {
		return err
	}
	if err := fn(); err != nil {
		if back := point.Rollback(ctx); back != nil {
			return errors.Join(err, back)
		}
		slog.ErrorContext(ctx, "notifikasi tidak tercatat", "jenis", kind, "error", err)
		return nil
	}
	return point.Commit(ctx)
}

func people(ctx context.Context, q *dbgen.Queries, tenant uuid.UUID) ([]access.Actor, error) {
	rows, err := q.ListNotifyPeople(ctx, tenant)
	if err != nil {
		return nil, err
	}
	out := []access.Actor{}
	for _, r := range rows {
		if len(out) == 0 || out[len(out)-1].MembershipID != r.MemberID {
			out = append(out, access.Actor{UserID: r.UserID, TenantID: tenant, MembershipID: r.MemberID})
		}
		a := &out[len(out)-1]
		a.Assignments = append(a.Assignments, access.Assignment{BusinessID: r.BusinessID, OutletID: r.OutletID, Grant: access.ParseGrant(r.IsOwner != nil && *r.IsOwner, r.Modules, r.Specials, r.MaxDiscountPct)})
	}
	return out, nil
}

// tell memilih penerimanya dari izin saat ini, lalu menulis riwayat dan antreannya bersamaan. Pelakunya tidak dikabari.
func tell(ctx context.Context, s *workspace.Space, b workspace.Business, outlet *uuid.UUID, actor uuid.UUID, e Event) error {
	k, ok := find(e.Kind)
	if !ok {
		return errors.New("jenis notifikasi tidak dikenal: " + e.Kind)
	}
	all, err := people(ctx, s.Queries, s.Tenant)
	if err != nil {
		return err
	}
	users := []uuid.UUID{}
	for _, a := range all {
		if a.UserID == actor || (e.Member != nil && a.MembershipID != *e.Member) || (e.User != nil && a.UserID != *e.User) {
			continue
		}
		if g, ok := grantAt(a, b, outlet); ok && k.reaches(g, b.Active, e.Module) {
			users = append(users, a.UserID)
		}
	}
	return write(ctx, s.Queries, s.Tenant, &b.ID, outlet, users, e)
}

func write(ctx context.Context, q *dbgen.Queries, tenant uuid.UUID, business, outlet *uuid.UUID, users []uuid.UUID, e Event) error {
	if len(users) == 0 {
		return nil
	}
	details := make([]Detail, 0, len(e.Details))
	for _, d := range e.Details {
		if d.Value != "" {
			details = append(details, Detail{d.Label, clip(d.Value, maxDetail), d.Needs})
		}
	}
	raw, err := json.Marshal(details)
	if err != nil {
		return err
	}
	var module *string
	if e.Module != "" {
		module = &e.Module
	}
	var id *uuid.UUID
	if e.Again {
		old, err := q.TakeBackNotification(ctx, dbgen.TakeBackNotificationParams{TenantID: tenant, EventKey: e.Kind + ":" + e.Key})
		if err != nil {
			return err
		}
		if len(old) == 1 {
			id = &old[0]
		}
	}
	n, err := q.InsertNotification(ctx, dbgen.InsertNotificationParams{ID: id, TenantID: tenant, BusinessID: business, OutletID: outlet, Kind: e.Kind, EventKey: e.Kind + ":" + e.Key, Title: clip(e.Title, 160), Summary: clip(e.Summary, 300), Details: raw, Module: module})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil // Sudah pernah dicatat.
	}
	if err != nil {
		return err
	}
	if err := q.InsertRecipients(ctx, dbgen.InsertRecipientsParams{TenantID: tenant, NotificationID: n.ID, CreatedAt: n.CreatedAt, Users: users}); err != nil {
		return err
	}
	return q.QueuePush(ctx, dbgen.QueuePushParams{TenantID: tenant, NotificationID: n.ID, Kind: e.Kind, BusinessID: business, Users: users})
}

// Account mengabari orangnya sendiri di semua ruang usahanya. q harus dari db.AsUser, dan sesudahnya kembali ke keadaan itu.
func Account(ctx context.Context, q *dbgen.Queries, user uuid.UUID, e Event) error {
	rows, err := q.ListMyMemberships(ctx, &user)
	if err != nil || len(rows) == 0 {
		return err
	}
	for _, r := range rows {
		if err := q.SetScope(ctx, dbgen.SetScopeParams{UserID: user.String(), TenantID: r.TenantID.String()}); err != nil {
			return err
		}
		if err := write(ctx, q, r.TenantID, nil, nil, []uuid.UUID{user}, e); err != nil {
			return err
		}
	}
	return q.SetScope(ctx, dbgen.SetScopeParams{UserID: user.String()})
}

// DayText menulis tanggal seperti yang dibaca orang, contoh 27/12/2026.
func DayText(d money.Day) string {
	t, err := time.Parse(time.DateOnly, string(d))
	if err != nil {
		return string(d)
	}
	return t.Format("02/01/2006")
}

/* Membaca */

type Item struct {
	dbgen.ListNotificationsRow
	Kind    Kind
	Details []Detail
}

const pageSize = 30

// visible memeriksa izinnya lagi waktu dibaca, jadi yang izinnya baru dicabut langsung berhenti melihat riwayat lamanya.
func visible(s *workspace.Space, b workspace.Business, kind string, outlet *uuid.UUID, module *string) (Kind, access.Grant, bool) {
	k, ok := find(kind)
	if !ok {
		return k, access.Grant{}, false
	}
	g, ok := grantAt(s.Actor, b, outlet)
	if k.Menu == "" && k.Who == anyone {
		return k, g, true
	}
	return k, g, ok && k.reaches(g, b.Active, workspace.Str(module))
}

func List(ctx context.Context, s *workspace.Space, b workspace.Business, cursor *string, unread bool, only *uuid.UUID) (out []Item, next *string, err error) {
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return nil, nil, err
	}
	out = []Item{}
	// Yang disembunyikan izin dilewati, tapi halamannya tetap diisi selama masih ada.
	for range 5 {
		rows, err := s.ListNotifications(ctx, dbgen.ListNotificationsParams{TenantID: s.Tenant, UserID: s.User, BusinessID: &b.ID, ID: only, Unread: unread, Before: page.Before, BeforeID: page.ID, Size: pageSize})
		if err != nil {
			return nil, nil, err
		}
		for _, r := range rows {
			page = workspace.Page{Before: r.CreatedAt, ID: r.ID}
			k, g, ok := visible(s, b, r.Kind, r.OutletID, r.Module)
			if !ok {
				continue
			}
			x := Item{ListNotificationsRow: r, Kind: k}
			if err := json.Unmarshal(r.Details, &x.Details); err != nil {
				return nil, nil, err
			}
			x.Details = slices.DeleteFunc(x.Details, func(d Detail) bool { return d.Needs != "" && !g.Owner && !slices.Contains(g.Specials, d.Needs) })
			out = append(out, x)
		}
		next = workspace.Next(len(rows) == pageSize, page.Before, page.ID)
		if next == nil || len(out) >= pageSize/2 {
			break
		}
	}
	return out, next, nil
}

// Waits adalah yang belum diurus orang ini. Menus berisi angka tiap menu yang memang boleh dia buka.
type Waits struct {
	Total, StoreOrders, StoreChats, StoreReady, StoreChecks int64
	Menus                                                   map[string]int64
}

func Unread(ctx context.Context, s *workspace.Space, b workspace.Business) (Waits, error) {
	n := Waits{Menus: map[string]int64{}}
	rows, err := s.CountUnread(ctx, dbgen.CountUnreadParams{TenantID: s.Tenant, UserID: s.User, BusinessID: &b.ID})
	if err != nil {
		return n, err
	}
	for _, r := range rows {
		if _, _, ok := visible(s, b, r.Kind, r.OutletID, r.Module); ok {
			n.Total += r.Total
			if m := workspace.Str(r.Module); m != "" {
				n.Menus[m] += r.Total
			}
		}
	}
	if !slices.Contains(b.Active, catalog.OnlineStore) {
		return n, nil
	}
	// Toko online dihitung dari yang benar-benar menunggu, jadi angkanya tidak hilang cuma karena loncengnya sudah dibuka.
	delete(n.Menus, catalog.OnlineStore)
	first := ""
	if x := b.Template.Stages(catalog.OnlineBoard); len(x) > 0 {
		first = x[0]
	}
	stores, err := s.CountStoreWaits(ctx, dbgen.CountStoreWaitsParams{TenantID: s.Tenant, BusinessID: b.ID, After: time.Now().Add(-StoreRequestAge), FirstStage: first})
	if err != nil {
		return n, err
	}
	menu, work := catalog.OnlineStore, catalog.OnlineBoard
	for _, r := range stores {
		if _, _, ok := visible(s, b, StoreChat, &r.OutletID, &menu); ok {
			n.StoreOrders += r.Orders
			n.StoreChats += r.Chats
			n.StoreChecks += r.Checks
		}
		if _, _, ok := visible(s, b, NewOrder, &r.OutletID, &work); ok {
			n.StoreReady += r.Ready
		}
	}
	// Kabar pesanan baru bisa soal pesanan yang sama, jadi diambil yang terbesar supaya tidak dihitung dua kali.
	if n.StoreReady > n.Menus[work] {
		n.Menus[work] = n.StoreReady
	}
	if t := n.StoreOrders + n.StoreChats + n.StoreChecks; t > 0 {
		n.Menus[catalog.OnlineStore] = t
	}
	return n, nil
}

// Choices adalah jenis yang mungkin sampai ke orang ini di salah satu cabangnya.
func Choices(ctx context.Context, s *workspace.Space, b workspace.Business) (out []Kind, muted []string, err error) {
	outlets, err := s.ListOutlets(ctx, s.Tenant)
	if err != nil {
		return nil, nil, err
	}
	at := []*uuid.UUID{nil}
	for _, o := range outlets {
		if o.BusinessID == b.ID {
			at = append(at, &o.ID)
		}
	}
	boards, _ := b.Boards(access.Grant{Owner: true})
	for _, k := range Kinds {
		modules := []string{""}
		if k.Menu == board {
			modules = boards
		}
		// Kabar masuk dari perangkat baru tidak bisa dimatikan, jadi tidak ditawarkan.
		if k.Key != NewDevice && slices.ContainsFunc(at, func(o *uuid.UUID) bool {
			return slices.ContainsFunc(modules, func(m string) bool { _, _, ok := visible(s, b, k.Key, o, &m); return ok })
		}) {
			out = append(out, k)
		}
	}
	muted, err = s.ListMutedKinds(ctx, dbgen.ListMutedKindsParams{TenantID: s.Tenant, BusinessID: b.ID, UserID: s.User})
	return out, muted, err
}

// zoneOf adalah zona cabang kejadiannya, atau cabang pertama kalau kejadiannya bukan di satu cabang.
func zoneOf(outlets []dbgen.ListOutletsRow, business, outlet *uuid.UUID) *time.Location {
	name := "Asia/Jakarta"
	for _, o := range slices.Backward(outlets) {
		if business != nil && o.BusinessID != *business {
			continue
		}
		name = o.Timezone
		if outlet != nil && o.ID == *outlet {
			break
		}
	}
	zone, err := time.LoadLocation(name)
	if err != nil {
		return time.UTC
	}
	return zone
}
