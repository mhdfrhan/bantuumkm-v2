package api

import (
	"context"
	"errors"
	"maps"
	"net/http"
	"slices"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"

	. "bantuumkm/api/internal/contract"
)

// inBusiness membuka usahanya buat siapa pun yang bekerja di sana. Yang keluar selalu cuma punya orangnya sendiri.
func (s server) inBusiness(r *http.Request, tenant, business uuid.UUID, fn func(context.Context, *workspace.Space, workspace.Business) error) error {
	return workspace.Open(r.Context(), s.db, s.caller(r), tenant, func(ctx context.Context, w *workspace.Space) error {
		b, err := w.Business(ctx, business)
		if err != nil {
			return err
		}
		return fn(ctx, w, b)
	})
}

func (s server) ListNotifications(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId, params ListNotificationsParams) {
	out := NotificationPage{Items: []NotificationItem{}}
	err := s.inBusiness(r, tenantId, businessId, func(ctx context.Context, x *workspace.Space, b workspace.Business) error {
		rows, next, err := notify.List(ctx, x, b, params.Cursor, params.Unread != nil && *params.Unread, nil)
		if err != nil {
			return err
		}
		if err := s.notify.Reveal(ctx, x, rows); err != nil {
			return err
		}
		out.Next = next
		for _, n := range rows {
			item := NotificationItem{Id: n.ID, Kind: n.Kind.Key, Title: n.Title, Summary: n.Summary, CreatedAt: n.CreatedAt, Read: n.ReadAt != nil, Important: n.Kind.Important, Reason: n.Kind.Reason, OutletId: n.OutletID, Outlet: n.Outlet, Module: n.Module, Details: []NotificationDetail{}}
			for _, d := range n.Details {
				item.Details = append(item.Details, NotificationDetail{Label: d.Label, Value: d.Value})
			}
			out.Items = append(out.Items, item)
		}
		waits, err := notify.Unread(ctx, x, b)
		out.Unread = waits.Total
		return err
	})
	respond(w, r, err, out)
}

func waiting(ctx context.Context, x *workspace.Space, b workspace.Business) (UnreadCount, error) {
	n, err := notify.Unread(ctx, x, b)
	out := UnreadCount{Unread: n.Total, Menus: []MenuCount{}, StoreOrders: n.StoreOrders, StoreChats: n.StoreChats, StoreReady: n.StoreReady, StoreChecks: n.StoreChecks}
	for _, m := range slices.Sorted(maps.Keys(n.Menus)) {
		out.Menus = append(out.Menus, MenuCount{Menu: m, Count: n.Menus[m]})
	}
	return out, err
}

func (s server) CountUnreadNotifications(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var out UnreadCount
	err := s.inBusiness(r, tenantId, businessId, func(ctx context.Context, x *workspace.Space, b workspace.Business) (err error) {
		out, err = waiting(ctx, x, b)
		return err
	})
	respond(w, r, err, out)
}

func (s server) ReadNotifications(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in ReadNotificationsRequest
	if !decode(w, r, &in) {
		return
	}
	var out UnreadCount
	err := s.inBusiness(r, tenantId, businessId, func(ctx context.Context, x *workspace.Space, b workspace.Business) (err error) {
		ids := []uuid.UUID{}
		if in.Ids != nil {
			ids = *in.Ids
		}
		if err := x.MarkRead(ctx, dbgen.MarkReadParams{TenantID: x.Tenant, UserID: x.User, BusinessID: &b.ID, Ids: ids, Until: in.Until, Menu: in.Menu}); err != nil {
			return err
		}
		out, err = waiting(ctx, x, b)
		return err
	})
	respond(w, r, err, out)
}

func (s server) DeleteNotifications(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in DeleteNotificationsRequest
	if !decode(w, r, &in) {
		return
	}
	var out UnreadCount
	err := s.inBusiness(r, tenantId, businessId, func(ctx context.Context, x *workspace.Space, b workspace.Business) (err error) {
		ids := []uuid.UUID{}
		if in.Ids != nil {
			ids = *in.Ids
		}
		if _, err := x.DropMyNotifications(ctx, dbgen.DropMyNotificationsParams{BusinessID: b.ID, Ids: ids, Seen: in.Read != nil && *in.Read}); err != nil {
			return err
		}
		out, err = waiting(ctx, x, b)
		return err
	})
	respond(w, r, err, out)
}

// pushDevice adalah sidik perangkat yang mengirim permintaan ini. Di HP dari sesinya, di browser dari cookie yang memang pernah dipakai orang ini masuk.
func (s server) pushDevice(r *http.Request) (hash []byte, platform string, err error) {
	u := currentUser(r)
	if fromApp(r) {
		err = s.db.Identity(r.Context(), func(q *dbgen.Queries) (err error) {
			hash, err = q.AppDevice(r.Context(), dbgen.AppDeviceParams{ID: u.App, UserID: u.ID})
			return err
		})
		return hash, r.Header.Get(appHeader), err
	}
	d := token(r, deviceCookie)
	if d == "" {
		return nil, "", problem.Forbidden
	}
	err = s.db.Identity(r.Context(), func(q *dbgen.Queries) error {
		x, err := q.KnowsDevice(r.Context(), dbgen.KnowsDeviceParams{UserID: u.ID, TokenHash: d.Hash()})
		if err == nil && !x.ThisDevice {
			err = problem.Forbidden
		}
		return err
	})
	return d.Hash(), "web", err
}

// gadget adalah perangkat yang sedang dipakai. Kosong kalau tidak dikenal.
type gadget struct {
	hash     []byte
	platform string
}

// thisDevice sama dengan pushDevice, tapi perangkat yang tidak dikenal bukan kesalahan.
func (s server) thisDevice(w http.ResponseWriter, r *http.Request) (gadget, bool) {
	hash, platform, err := s.pushDevice(r)
	var p *problem.Problem
	if err != nil && !errors.As(err, &p) {
		respond(w, r, err, nil)
		return gadget{}, false
	}
	if err != nil {
		return gadget{}, true
	}
	return gadget{hash, platform}, true
}

// settingsOf menerima sidik perangkatnya dari luar, supaya tidak membuka koneksi database kedua dari dalam transaksi.
func (s server) settingsOf(ctx context.Context, x *workspace.Space, b workspace.Business, device gadget) (out NotificationSettings, err error) {
	kinds, muted, err := notify.Choices(ctx, x, b)
	if err != nil {
		return out, err
	}
	out = NotificationSettings{Items: []NotificationChoice{}, Delivery: s.notify.Reaches(device.platform)}
	for _, k := range kinds {
		out.Items = append(out.Items, NotificationChoice{Kind: k.Key, Name: k.Name, On: !slices.Contains(muted, k.Key)})
	}
	if device.hash != nil {
		if out.ThisDevice, err = x.HasPushDevice(ctx, dbgen.HasPushDeviceParams{UserID: x.User, DeviceHash: device.hash}); err != nil {
			return out, err
		}
	}
	if x.Actor.Owner() {
		n, err := x.FindBigExpense(ctx, dbgen.FindBigExpenseParams{TenantID: x.Tenant, BusinessID: b.ID})
		if err != nil {
			return out, err
		}
		out.BigExpense = &n
	}
	return out, nil
}

func (s server) GetNotificationSettings(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	device, ok := s.thisDevice(w, r)
	if !ok {
		return
	}
	var out NotificationSettings
	err := s.inBusiness(r, tenantId, businessId, func(ctx context.Context, x *workspace.Space, b workspace.Business) (err error) {
		out, err = s.settingsOf(ctx, x, b, device)
		return err
	})
	respond(w, r, err, out)
}

func (s server) SetNotificationSettings(w http.ResponseWriter, r *http.Request, tenantId TenantId, businessId BusinessId) {
	var in NotificationSettingsRequest
	if !decode(w, r, &in) {
		return
	}
	device, ok := s.thisDevice(w, r)
	if !ok {
		return
	}
	var out NotificationSettings
	err := s.inBusiness(r, tenantId, businessId, func(ctx context.Context, x *workspace.Space, b workspace.Business) error {
		kinds, _, err := notify.Choices(ctx, x, b)
		if err != nil {
			return err
		}
		slices.Sort(in.Muted)
		for _, m := range slices.Compact(in.Muted) {
			if !slices.ContainsFunc(kinds, func(k notify.Kind) bool { return k.Key == m }) {
				return problem.Field("muted", "Pilih dari daftarnya, ya.")
			}
		}
		if in.BigExpense != nil {
			if !x.Actor.Owner() {
				return problem.Forbidden
			}
			f := workspace.Form{}
			n := f.Price("big_expense", *in.BigExpense, "Isi jumlahnya pakai angka.")
			if err := f.Err(); err != nil {
				return err
			}
			if err := s.saveBigExpense(ctx, x, b, n); err != nil {
				return err
			}
		}
		key := dbgen.UnmuteKindsParams{TenantID: x.Tenant, BusinessID: b.ID, UserID: x.User}
		if err := x.UnmuteKinds(ctx, key); err != nil {
			return err
		}
		if err := x.MuteKinds(ctx, dbgen.MuteKindsParams{TenantID: x.Tenant, BusinessID: b.ID, UserID: x.User, Kinds: slices.Compact(in.Muted)}); err != nil {
			return err
		}
		out, err = s.settingsOf(ctx, x, b, device)
		return err
	})
	respond(w, r, err, out)
}

func (s server) saveBigExpense(ctx context.Context, x *workspace.Space, b workspace.Business, n money.Rupiah) error {
	was, err := x.FindBigExpense(ctx, dbgen.FindBigExpenseParams{TenantID: x.Tenant, BusinessID: b.ID})
	if err != nil || was == n {
		return err
	}
	if err := x.SaveBigExpense(ctx, dbgen.SaveBigExpenseParams{TenantID: x.Tenant, BusinessID: b.ID, BigExpense: n}); err != nil {
		return err
	}
	return x.Audit(ctx, workspace.Change{Action: "notify.big_expense", Object: b.ID, Business: &b.ID, Before: map[string]any{"amount": was}, After: map[string]any{"amount": n}})
}

func (s server) RegisterPushDevice(w http.ResponseWriter, r *http.Request) {
	var in PushDeviceRequest
	if !decode(w, r, &in) {
		return
	}
	hash, platform, err := s.pushDevice(r)
	if err == nil && (len(in.Token) < 8 || len(in.Token) > 4096) {
		err = problem.Field("token", "Tokennya nggak kebaca.")
	}
	key := ""
	if in.Key != nil {
		key = *in.Key
	}
	if err == nil {
		err = s.notify.Register(r.Context(), currentUser(r).ID, hash, platform, in.Token, key)
	}
	s.done(w, r, err)
}

func (s server) RemovePushDevice(w http.ResponseWriter, r *http.Request) {
	hash, _, err := s.pushDevice(r)
	if err == nil {
		err = s.notify.Unregister(r.Context(), currentUser(r).ID, hash)
	}
	s.done(w, r, err)
}

// FindMyNotification cuma mencari di ruang usaha tempat orang ini masih bekerja.
// subjectOf nomor chat atau pesanan toko dari kunci kejadiannya, supaya yang ditekan langsung kebuka di situ.
func subjectOf(kind, key string) *uuid.UUID {
	if kind != notify.StoreChat && kind != notify.StoreOrder {
		return nil
	}
	parts := strings.Split(key, ":")
	if len(parts) < 2 {
		return nil
	}
	id, err := uuid.Parse(parts[1])
	if err != nil {
		return nil
	}
	return &id
}

func (s server) FindMyNotification(w http.ResponseWriter, r *http.Request, notificationId uuid.UUID) {
	u := currentUser(r)
	var spaces []dbgen.ListMyMembershipsRow
	err := s.db.AsUser(r.Context(), u.ID, func(q *dbgen.Queries) (err error) {
		spaces, err = q.ListMyMemberships(r.Context(), &u.ID)
		return err
	})
	for _, x := range spaces {
		if err != nil {
			break
		}
		var row dbgen.FindMyNotificationRow
		found := true
		err = s.db.InTenantTx(r.Context(), u.ID, x.TenantID, func(_ pgx.Tx, q *dbgen.Queries) (err error) {
			row, err = q.FindMyNotification(r.Context(), dbgen.FindMyNotificationParams{TenantID: x.TenantID, UserID: u.ID, ID: notificationId})
			if workspace.None(err) {
				found, err = false, nil
			}
			return err
		})
		if err == nil && found {
			respond(w, r, nil, NotificationPlace{TenantId: x.TenantID, BusinessId: row.BusinessID, OutletId: row.OutletID, Module: row.Module, Kind: &row.Kind, SubjectId: subjectOf(row.Kind, row.EventKey)})
			return
		}
	}
	if err == nil {
		err = access.ErrNotFound
	}
	respond(w, r, err, nil)
}
