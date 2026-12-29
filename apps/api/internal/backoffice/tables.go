package backoffice

import (
	"bantuumkm/api/internal/ai"
	"cmp"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
)

// shelves adalah semua koleksi di admin. Yang keep-nya kosong cuma bisa diubah lewat tombolnya sendiri, karena menyangkut uang.
var shelves map[string]shelf

func init() {
	byID := func(id uuid.UUID) string { return id.String() }
	readOnly := func(s shelf) shelf { s.keep = nil; return s }
	shelves = map[string]shelf{
		"usaha": shelfOf(func(d *Desk) ([]Tenant, error) {
			rows, err := d.tenants(nil)
			out := make([]Tenant, 0, len(rows))
			for _, r := range rows {
				out = append(out, r.Tenant)
			}
			return out, err
		}, func(x *Tenant) string { return byID(x.ID) }, checkLimits, (*Desk).keepTenant),
		"profil": shelfOf(func(d *Desk) ([]Profile, error) {
			rows, err := d.tenants(nil)
			out := make([]Profile, 0, len(rows))
			for _, r := range rows {
				out = append(out, r.Profile)
			}
			return out, err
		}, func(x *Profile) string { return byID(x.ID) }, checkProfile, (*Desk).keepProfile),
		"tiket":       shelfOf(func(d *Desk) ([]Ticket, error) { return d.tickets(nil) }, func(x *Ticket) string { return byID(x.ID) }, checkTicket, (*Desk).keepTicket),
		"pengajuan":   shelfOf((*Desk).requests, func(x *Request) string { return byID(x.ID) }, checkRequest, (*Desk).keepRequest),
		"khusus":      shelfOf((*Desk).offers, func(x *Offer) string { return byID(x.ID) }, checkOffer, (*Desk).keepOffer),
		"paket":       shelfOf((*Desk).plans, func(x *Plan) string { return x.ID }, checkPlan, (*Desk).keepPlan),
		"tambahan":    shelfOf((*Desk).addons, func(x *Addon) string { return x.ID }, checkAddon, (*Desk).keepAddon),
		"pengumuman":  shelfOf((*Desk).announcements, func(x *Announcement) string { return byID(x.ID) }, checkAnnouncement, (*Desk).keepAnnouncement),
		"anggota":     shelfOf((*Desk).members, func(x *Member) string { return byID(x.ID) }, checkMember, (*Desk).keepMember),
		"punya":       readOnly(shelfOf(func(d *Desk) ([]Owned, error) { return d.owned(nil) }, func(x *Owned) string { return byID(x.ID) }, nil, nil)),
		"kuota":       readOnly(shelfOf((*Desk).credits, func(x *CreditLine) string { return x.ID }, nil, nil)),
		"pesanan":     readOnly(shelfOf(func(d *Desk) ([]Order, error) { return d.orders(nil) }, func(x *Order) string { return byID(x.ID) }, nil, nil)),
		"tagihan":     readOnly(shelfOf(func(d *Desk) ([]Invoice, error) { return d.invoices(nil) }, func(x *Invoice) string { return x.ID }, nil, nil)),
		"kategori":    document("kategori", func(x *Category) string { return x.ID }, checkCategory),
		"jenis":       document("jenis", func(x *Kind) string { return x.ID }, checkKind),
		"pola":        document("pola", func(x *Pattern) string { return x.ID }, checkPattern),
		"modul":       document("modul", func(x *Module) string { return x.ID }, checkModule),
		"perangkat":   document("perangkat", func(x *Device) string { return x.ID }, checkDevice),
		"set":         document("set", func(x *Bundle) string { return x.ID }, checkBundle),
		"promo":       document("promo", func(x *Promo) string { return x.ID }, checkPromo),
		"tulisan":     document("tulisan", func(x *Text) string { return x.ID }, checkText),
		"poster":      document("poster", func(x *settings.Poster) string { return x.ID }, checkPoster),
		"tanya":       document("tanya", func(x *Faq) string { return x.ID }, checkFaq),
		"bahan":       document("bahan", func(x *GuideText) string { return x.ID }, checkGuideText),
		"pesan":       document("pesan", func(x *AutoMessage) string { return x.ID }, checkAuto),
		"sistem":      document("sistem", func(x *Setting) string { return x.ID }, checkSetting),
		"sambungan":   document("sambungan", func(x *Connection) string { return x.ID }, checkConnection),
		"insiden":     document("insiden", func(x *Incident) string { return x.ID }, checkIncident),
		"peran":       document("peran", func(x *Role) string { return x.ID }, checkRole),
		"fitur_paket": document("fitur_paket", func(x *PlanFeature) string { return x.ID }, checkPlanFeature),
	}
	// Memindahkan fitur ke paket lain langsung mengubah isi paket yang dijual.
	s := shelves["fitur_paket"]
	keep := s.keep
	s.keep = func(d *Desk, id string, was, now any) error {
		if err := keep(d, id, was, now); err != nil {
			return err
		}
		return d.refillPlans()
	}
	shelves["fitur_paket"] = s
}

func within(n, least, most int) bool { return n >= least && n <= most }

/* Usaha */

func checkLimits(_ *Desk, _, x *Tenant, f faults) error {
	if x.Limits != nil && (!within(x.Limits.Outlets, 1, 500) || !within(x.Limits.Staff, 0, 5000)) {
		f["batas"] = "Jatahnya belum benar."
	}
	return nil
}

func (d *Desk) keepTenant(_ string, _, x *Tenant) error {
	p := dbgen.SaveTenantNoteParams{TenantID: x.ID, Note: x.Note}
	if x.Limits != nil {
		o, s := int32(x.Limits.Outlets), int32(x.Limits.Staff)
		p.OutletLimit, p.StaffLimit = &o, &s
	}
	return d.SaveTenantNote(d.ctx, p)
}

func checkProfile(d *Desk, was, x *Profile, f faults) error {
	f.must("nama", x.Name)
	f.must("pemilik", x.Owner)
	if len([]rune(x.Owner)) > 60 {
		f["pemilik"] = "Paling panjang 60 huruf."
	}
	phone, err := identity.NormalizePhone(x.Phone)
	if err != nil {
		f["nomor_wa"] = "Nomornya belum benar."
	}
	x.Phone = phone
	if x.Email != "" {
		if x.Email, err = identity.NormalizeEmail(x.Email); err != nil {
			f["email"] = "Emailnya belum benar."
		}
	}
	if len(f) > 0 {
		return nil
	}
	owner := uuid.Nil
	if was != nil {
		row, err := d.TeamTenants(d.ctx, &was.ID)
		if err != nil {
			return err
		}
		if len(row) == 1 {
			owner = row[0].OwnerID
		}
	}
	busy, err := d.PhoneTaken(d.ctx, dbgen.PhoneTakenParams{PhoneE164: x.Phone, ID: owner})
	if err == nil && busy {
		f["nomor_wa"] = "Nomor ini udah dipakai usaha lain."
	}
	if err != nil || x.Email == "" {
		return err
	}
	if busy, err = d.EmailTaken(d.ctx, dbgen.EmailTakenParams{ID: owner, Email: x.Email}); err == nil && busy {
		f["email"] = "Email ini udah dipakai akun lain."
	}
	return err
}

// keepProfile mengganti nama usaha dan data pemiliknya. Nomor dan email dipakai buat masuk, jadi kalau diganti semua perangkat lama dikeluarkan.
func (d *Desk) keepProfile(_ string, was, x *Profile) error {
	rows, err := d.TeamTenants(d.ctx, &x.ID)
	if err != nil {
		return err
	}
	if len(rows) != 1 || rows[0].OwnerID == uuid.Nil {
		return forbid("Pemilik usahanya belum ada.")
	}
	r := rows[0]
	if r.Name != x.Name {
		if err = d.RenameTenantBusiness(d.ctx, dbgen.RenameTenantBusinessParams{TenantID: x.ID, ID: r.BusinessID, Name: x.Name}); err != nil {
			return err
		}
	}
	if err = errors.Join(d.UpdateOwner(d.ctx, dbgen.UpdateOwnerParams{ID: r.OwnerID, DisplayName: x.Owner, PhoneE164: x.Phone, Email: pointer(x.Email)}),
		d.UpdateOwnerMembership(d.ctx, dbgen.UpdateOwnerMembershipParams{TenantID: x.ID, DisplayName: x.Owner, PhoneE164: &x.Phone, UserID: r.OwnerID})); err != nil {
		return err
	}
	if was != nil && (was.Phone != x.Phone || was.Email != x.Email) {
		if err = d.cutOwner(x.ID, r.OwnerID); err != nil {
			return err
		}
	}
	return d.audit(x.ID, r.BusinessID, "team.profile", r.BusinessID, map[string]any{"name": x.Name})
}

/* Tiket */

var (
	ticketStatus  = map[string]string{"new": "baru", "working": "proses", "waiting": "tunggu", "done": "selesai"}
	requestStatus = map[string]string{"new": "baru", "accepted": "dibuat", "declined": "ditolak"}
	offerStatus   = map[string]string{"draft": "baru", "offered": "ditawarkan", "awaiting": "menunggu", "building": "dibuat", "trying": "dicoba", "ready": "siap", "running": "jalan", "rejected": "ditolak", "failed": "gagal"}
)

func reversed(m map[string]string, want string) string {
	for k, v := range m {
		if v == want {
			return k
		}
	}
	return ""
}

func (d *Desk) tickets(id *uuid.UUID) ([]Ticket, error) {
	rows, err := d.TeamTickets(d.ctx, id)
	if err != nil {
		return nil, err
	}
	out := make([]Ticket, 0, len(rows))
	for _, r := range rows {
		t := Ticket{ID: r.ID, Number: r.Number, Tenant: &r.TenantID, Title: r.Title, Group: r.Category, Level: "biasa", Status: ticketStatus[r.Status], Assignee: r.Assignee, Created: r.CreatedAt}
		if r.Important {
			t.Level = "penting"
		}
		if err = json.Unmarshal(r.Messages, &t.Messages); err != nil {
			return nil, err
		}
		if t.Setups, err = setupsOf(r.Setups); err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, nil
}

func checkTicket(d *Desk, was, x *Ticket, f faults) error {
	f.must("judul", x.Title)
	f.must("kelompok", x.Group)
	if len([]rune(x.Title)) > 80 {
		f["judul"] = "Paling panjang 80 huruf."
	}
	if reversed(ticketStatus, x.Status) == "" {
		f["status"] = "Pilih statusnya."
	}
	if x.Status == "selesai" && was != nil && was.Status != "selesai" && slices.ContainsFunc(was.Setups, func(s Setup) bool { return s.Status != "selesai" && s.Status != "batal" }) {
		f["status"] = "Sesi bantuannya belum selesai."
	}
	if x.Level != "biasa" && x.Level != "penting" {
		f["tingkat"] = "Pilih tingkatnya."
	}
	switch {
	case x.Tenant == nil:
		f["usaha_id"] = "Pilih usahanya."
	case was != nil && was.Tenant != nil && *was.Tenant != *x.Tenant:
		f["usaha_id"] = "Usahanya nggak bisa diganti."
	}
	if x.Assignee != nil {
		people, err := d.members()
		if err != nil {
			return err
		}
		if !slices.ContainsFunc(people, func(m Member) bool { return m.ID == *x.Assignee && m.Active }) {
			f["petugas"] = "Orangnya udah nggak aktif."
		}
	}
	return nil
}

func (d *Desk) business(tenant uuid.UUID) (dbgen.TeamTenantsRow, error) {
	rows, err := d.TeamTenants(d.ctx, &tenant)
	if err != nil {
		return dbgen.TeamTenantsRow{}, err
	}
	if len(rows) != 1 {
		return dbgen.TeamTenantsRow{}, noThing
	}
	return rows[0], nil
}

func (d *Desk) newTicket(tenant uuid.UUID, id uuid.UUID, category, title string) error {
	b, err := d.business(tenant)
	if err != nil {
		return err
	}
	n, err := d.CountTickets(d.ctx, tenant)
	if err != nil {
		return err
	}
	return d.InsertTicket(d.ctx, dbgen.InsertTicketParams{TenantID: tenant, ID: id, BusinessID: b.BusinessID, Number: fmt.Sprintf("T-%04d", n+1), Title: cut(title, 80), Category: category})
}

func (d *Desk) keepTicket(_ string, was, x *Ticket) error {
	known := 0
	if was == nil {
		if err := d.newTicket(*x.Tenant, x.ID, x.Group, x.Title); err != nil {
			return err
		}
	} else {
		known = len(was.Messages)
	}
	status := reversed(ticketStatus, x.Status)
	for _, m := range x.Messages[known:] {
		if !m.Internal && status == "new" {
			status = "working"
		}
		if err := d.InsertTeamMessage(d.ctx, dbgen.InsertTeamMessageParams{TenantID: *x.Tenant, TicketID: x.ID, AuthorName: d.me.Name, Body: m.Body, Internal: m.Internal}); err != nil {
			return err
		}
	}
	return d.UpdateTicket(d.ctx, dbgen.UpdateTicketParams{TenantID: *x.Tenant, ID: x.ID, Title: x.Title, Category: x.Group, Status: status, Important: x.Level == "penting", Assignee: x.Assignee})
}

/* Pengajuan jenis usaha */

func (d *Desk) requests() ([]Request, error) {
	rows, err := d.TeamRequests(d.ctx)
	if err != nil {
		return nil, err
	}
	out := make([]Request, 0, len(rows))
	for _, r := range rows {
		out = append(out, Request{ID: r.ID, At: r.CreatedAt, Business: r.Name, Story: r.SuggestedName + ". " + r.Story, Template: r.TemplateID, Status: requestStatus[r.Status], Answer: r.Answer})
	}
	return out, nil
}

func checkRequest(_ *Desk, _, x *Request, f faults) error {
	if reversed(requestStatus, x.Status) == "" {
		f["status"] = "Pilih statusnya."
	}
	return nil
}

// keepRequest menjawab pengajuan. Pemiliknya membaca jawabannya di menu Bantuan.
func (d *Desk) keepRequest(_ string, was, x *Request) error {
	if err := d.AnswerRequest(d.ctx, dbgen.AnswerRequestParams{ID: x.ID, Status: reversed(requestStatus, x.Status), Answer: x.Answer}); err != nil {
		return err
	}
	if was == nil || x.Answer == "" || was.Answer == x.Answer {
		return nil
	}
	rows, err := d.TeamRequests(d.ctx)
	if err != nil {
		return err
	}
	for _, r := range rows {
		if r.ID == x.ID {
			id := uuid.New()
			return errors.Join(d.newTicket(r.TenantID, id, "Usul fitur", "Soal usul jenis usaha "+r.SuggestedName),
				d.InsertTeamMessage(d.ctx, dbgen.InsertTeamMessageParams{TenantID: r.TenantID, TicketID: id, AuthorName: d.me.Name, Body: x.Answer}),
				d.UpdateTicket(d.ctx, dbgen.UpdateTicketParams{TenantID: r.TenantID, ID: id, Title: cut("Soal usul jenis usaha "+r.SuggestedName, 80), Category: "Usul fitur", Status: "waiting"}))
		}
	}
	return nil
}

/* Modul khusus */

const customTopic = "Modul khusus"

// offers juga memuat obrolan modul khusus yang belum ditawar, jadi permintaan baru langsung kelihatan.
func (d *Desk) offers() ([]Offer, error) {
	rows, err := d.TeamOffers(d.ctx)
	if err != nil {
		return nil, err
	}
	out := make([]Offer, 0, len(rows))
	for _, row := range rows {
		r := row.CustomOffer
		out = append(out, Offer{ID: r.TicketID, Tenant: r.TenantID, Ticket: &r.TicketID, Name: r.Name, Items: r.Items, Rent: r.Rent, Outlets: int(r.OutletLimit), Staff: int(r.StaffLimit), Status: offerStatus[r.Status], Created: r.CreatedAt, Note: r.Note,
			Flow: r.Flow, Excludes: append([]string{}, r.Excludes...), Due: r.DueOn, Expires: r.ExpiresAt, Late: (r.Status == "offered" || r.Status == "awaiting") && r.ExpiresAt != nil && !r.ExpiresAt.After(d.now), Least: int(r.MinMonths), Prepaid: r.Prepaid,
			Built: append([]int32{}, r.Built...), News: r.News, NewsAt: r.NewsAt, Trial: r.TrialUntil, Deposit: r.DepositInvoice, Months: int(row.Months)})
	}
	tickets, err := d.tickets(nil)
	if err != nil {
		return nil, err
	}
	for _, t := range tickets {
		if t.Group == customTopic && t.Status != "selesai" && !slices.ContainsFunc(out, func(o Offer) bool { return o.ID == t.ID }) {
			out = append(out, Offer{ID: t.ID, Tenant: *t.Tenant, Ticket: &t.ID, Name: t.Title, Items: []string{}, Excludes: []string{}, Built: []int32{}, Outlets: 1, Staff: 5, Status: "baru", Created: t.Created})
		}
	}
	slices.SortStableFunc(out, func(a, b Offer) int { return b.Created.Compare(a.Created) })
	return out, nil
}

func checkOffer(d *Desk, was, x *Offer, f faults) error {
	f.must("nama", x.Name)
	x.Items, x.Excludes = tidyLines(x.Items), tidyLines(x.Excludes)
	if len(x.Items) == 0 {
		f["isi"] = "Tulis minimal satu isinya."
	}
	for k, list := range map[string][]string{"isi": x.Items, "tidak_termasuk": x.Excludes} {
		if len(list) > 20 || slices.ContainsFunc(list, func(t string) bool { return len([]rune(t)) > 200 }) {
			f[k] = "Paling banyak 20 baris, tiap baris 200 huruf."
		}
	}
	if len([]rune(x.Flow)) > 2000 {
		f["alur"] = "Paling panjang 2000 huruf."
	}
	if x.Due != nil && *x.Due == "" {
		x.Due = nil
	}
	if x.Due != nil && (was == nil || was.Due == nil || *was.Due != *x.Due) {
		if _, m := d.ahead(string(*x.Due)); m != "" {
			f["tanggal_jadi"] = m
		}
	}
	if !within(x.Outlets, 1, 500) {
		f["cabang"] = "Isi 1 sampai 500."
	}
	if !within(x.Staff, 1, 5000) {
		f["karyawan"] = "Isi 1 sampai 5000."
	}
	if x.Rent < 0 {
		f["sewa"] = "Isi pakai angka."
	}
	if _, err := d.business(x.Tenant); errors.Is(err, noThing) {
		f["usaha_id"] = "Pilih usahanya."
	} else if err != nil {
		return err
	}
	if was != nil && was.Tenant != x.Tenant {
		f["usaha_id"] = "Usahanya nggak bisa diganti."
	}
	if was != nil && !was.open() && (was.Name != x.Name || was.Rent != x.Rent || was.Outlets != x.Outlets || was.Staff != x.Staff || !slices.Equal(was.Items, x.Items) || was.Flow != x.Flow || !slices.Equal(was.Excludes, x.Excludes) || orDay(was.Due) != orDay(x.Due)) {
		f["umum"] = "Tawarannya udah dikirim, jadi isinya dikunci. Bikin tawaran baru kalau ada yang berubah."
	}
	if was == nil && x.Ticket != nil {
		all, err := d.offers()
		if err != nil {
			return err
		}
		if slices.ContainsFunc(all, func(o Offer) bool { return o.ID == *x.Ticket && len(o.Items) > 0 }) {
			f["tiket"] = "Obrolan ini udah punya tawaran."
		}
	}
	return nil
}

// open berarti isinya masih boleh diganti: belum dikirim, ditolak, atau tawarannya sudah lewat tanpa dibayar.
func (o Offer) open() bool { return o.Status == "baru" || o.Status == "ditolak" || o.Late }

func orDay(d *money.Day) string {
	if d == nil {
		return ""
	}
	return string(*d)
}

func (d *Desk) keepOffer(_ string, _, x *Offer) error {
	if x.Ticket == nil {
		if err := d.newTicket(x.Tenant, x.ID, customTopic, "Modul khusus: "+x.Name); err != nil {
			return err
		}
		x.Ticket = &x.ID
	}
	x.ID = *x.Ticket
	return d.SaveOffer(d.ctx, dbgen.SaveOfferParams{TenantID: x.Tenant, TicketID: x.ID, Name: x.Name, Items: x.Items, Rent: x.Rent, OutletLimit: int32(x.Outlets), StaffLimit: int32(x.Staff), Note: x.Note, Flow: x.Flow, Excludes: x.Excludes, DueOn: x.Due})
}

/* Paket */

func (d *Desk) plans() ([]Plan, error) {
	rows, err := d.ListPlanVersions(d.ctx)
	if err != nil {
		return nil, err
	}
	out := []Plan{}
	for _, r := range rows {
		if r.Plan == plan.Custom || r.Price1 == nil {
			continue // Paket Khusus tidak punya harga tetap. Isinya dari tawarannya.
		}
		out = append(out, Plan{ID: r.Plan, Name: r.Name, Prices: Prices{*r.Price1, *r.Price6, *r.Price12}, Outlets: int(r.OutletLimit), Staff: int(r.StaffLimit), OnSale: r.OnSale})
	}
	return out, nil
}

func planKey(p *Plan) (string, string)   { return p.ID, p.Name }
func addonKey(a *Addon) (string, string) { return a.ID, a.Name }

func checkPlan(d *Desk, was, x *Plan, f faults) error {
	rows, err := d.plans()
	if err != nil {
		return err
	}
	f.must("nama", x.Name)
	if sameName(rows, planKey, x.ID, x.Name) || strings.EqualFold(x.Name, "Khusus") {
		f["nama"] = taken
	}
	for k, v := range map[string]money.Rupiah{"harga_1": x.Prices.One, "harga_6": x.Prices.Six, "harga_12": x.Prices.Twelve} {
		if v < 1000 || v > 100_000_000 {
			f[k] = "Isi Rp1.000 sampai Rp100.000.000."
		}
	}
	// Yang lebih lama tidak boleh lebih murah totalnya. Hampir pasti salah ketik, dan yang rugi BantuUMKM.
	if len(f) == 0 && x.Prices.Six < x.Prices.One {
		f["harga_6"] = "Lebih murah dari harga sebulan. Cek lagi angkanya."
	}
	if len(f) == 0 && x.Prices.Twelve < x.Prices.Six {
		f["harga_12"] = "Lebih murah dari harga 6 bulan. Cek lagi angkanya."
	}
	if !within(x.Outlets, 1, 500) {
		f["cabang"] = "Isi 1 sampai 500."
	}
	if !within(x.Staff, 0, 5000) {
		f["karyawan"] = "Isi 0 sampai 5000."
	}
	if !x.OnSale && !slices.ContainsFunc(rows, func(p Plan) bool { return p.ID != x.ID && p.OnSale }) {
		f["dijual"] = "Sisain minimal satu paket yang dijual."
	}
	return nil
}

func (d *Desk) keepPlan(id string, was, x *Plan) error {
	rows, err := d.ListPlanVersions(d.ctx)
	if err != nil {
		return err
	}
	if x == nil {
		_, err = d.RetirePlan(d.ctx, id)
		raw, bad := json.Marshal(was)
		return errors.Join(err, bad, d.bury("paket", id, raw))
	}
	p := dbgen.InsertPlanVersionParams{Plan: id, Name: x.Name, OutletLimit: int32(x.Outlets), StaffLimit: int32(x.Staff), Features: []string{}, OnSale: x.OnSale, Price1: &x.Prices.One, Price6: &x.Prices.Six, Price12: &x.Prices.Twelve}
	if i := slices.IndexFunc(rows, func(r dbgen.PlanVersion) bool { return r.Plan == id }); i >= 0 {
		p.Rank, p.Features = rows[i].Rank, rows[i].Features
		if _, err = d.RetirePlan(d.ctx, id); err != nil {
			return err
		}
	} else {
		p.Rank = between(rows, x.Prices.One)
	}
	return d.InsertPlanVersion(d.ctx, p)
}

// between menaruh paket baru di antara yang lebih murah dan yang lebih mahal. Urutannya menentukan fitur mana yang ikut terbuka.
func between(rows []dbgen.PlanVersion, price money.Rupiah) int32 {
	low, high := int32(0), int32(0)
	for _, r := range rows {
		if r.Price1 != nil && *r.Price1 <= price {
			low = max(low, r.Rank)
		} else if high == 0 || r.Rank < high {
			high = r.Rank
		}
	}
	return low + (high-low)/2
}

func checkPlanFeature(d *Desk, was, x *PlanFeature, f faults) error {
	f.must("nama", x.Name)
	f.must("guna", x.Use)
	rows, err := d.plans()
	if x.Plan != "" && !has(rows, func(p *Plan) string { return p.ID }, x.Plan) {
		f["paket"] = "Pilih paketnya."
	}
	return err
}

// refillPlans menulis versi baru buat paket yang isi fiturnya berubah. Yang sudah bayar tetap memegang fitur dari versi lamanya.
func (d *Desk) refillPlans() error {
	rows, err := d.ListPlanVersions(d.ctx)
	if err != nil {
		return err
	}
	features := settings.Items[PlanFeature](d.set, "fitur_paket")
	for _, r := range rows {
		want := []string{}
		for _, x := range features {
			if x.Plan == r.Plan {
				want = append(want, x.ID)
			}
		}
		have := slices.Sorted(slices.Values(r.Features))
		if slices.Sort(want); r.Plan == plan.Custom || slices.Equal(want, have) {
			continue
		}
		if _, err = d.RetirePlan(d.ctx, r.Plan); err != nil {
			return err
		}
		if err = d.InsertPlanVersion(d.ctx, dbgen.InsertPlanVersionParams{Plan: r.Plan, Name: r.Name, Rank: r.Rank, OutletLimit: r.OutletLimit, StaffLimit: r.StaffLimit, Features: want, OnSale: r.OnSale, Price1: r.Price1, Price6: r.Price6, Price12: r.Price12}); err != nil {
			return err
		}
	}
	return nil
}

/* Fitur tambahan */

var (
	addonBilling = map[string]string{"month": "bulan", "once": "sekali", "credit": "kredit", "service": "jasa"}
	addonScope   = map[string]string{"business": "usaha", "outlet": "cabang", "tenant": "ruang"}
	addonStatus  = map[string]string{"draft": "draf", "test": "uji", "public": "umum", "stopped": "henti"}
	// built adalah fitur tambahan yang cara kerjanya sudah jadi di aplikasi. Jasa dikerjakan orang, jadi tidak perlu ada di sini.
	built      = []string{"brand_receipt", "storefront"}
	addonQuota = map[string]string{"staff": "karyawan", "outlet": "cabang"}
)

// addons menggabungkan harga dan aturan jualnya dari database dengan penjelasannya dari katalog.
func (d *Desk) addons() ([]Addon, error) {
	rows, err := d.ListAddonRows(d.ctx)
	if err != nil {
		return nil, err
	}
	texts := settings.Items[Addon](d.set, "tambahan")
	out := []Addon{}
	for _, r := range rows {
		x := Addon{ID: r.Sku}
		if i := slices.IndexFunc(texts, func(t Addon) bool { return t.ID == r.Sku }); i >= 0 {
			x = texts[i]
		}
		x.Name, x.Billing, x.Price, x.Unit, x.Pack = r.Name, addonBilling[r.Billing], r.Price, r.Unit, int(r.Pack)
		x.Release, x.OnSale, x.Testers, x.Scope = addonStatus[r.Status], r.OnSale && (r.Status == "public" || r.Status == "test"), r.Participants, addonScope[r.Scope]
		x.Needs, x.Plans, x.Templates = strings.Split(r.Needs, ","), r.Plans, r.Templates
		x.Quota, x.Most, x.Refund = nil, int(r.Most), nil
		if r.Quota != nil {
			q := addonQuota[*r.Quota]
			x.Quota = &q
		}
		if r.RefundDays != nil {
			n := int(*r.RefundDays)
			x.Refund = &n
		}
		out = append(out, x)
	}
	return out, nil
}

// checkLoss menolak harga yang tidak menutup modal dan potongan QRIS. Yang modalnya belum diketahui dilewati, dan kelihatan di halaman Untung.
func (d *Desk) checkLoss(x *Addon, f faults) error {
	book, err := d.costs()
	if err != nil {
		return err
	}
	cost := book.when("tambahan", x.ID, d.now)
	if book.guessed("tambahan", x.ID) {
		guess := floors[x.ID].guess(x.Pack)
		cost = &guess
	}
	if cost != nil && x.Price < *cost+saleCost(x.Price) {
		f["harga"] = "Rugi. Modalnya " + cost.Text() + ", belum termasuk biaya QRIS " + saleCost(x.Price).Text() + "."
	}
	return nil
}

func checkAddon(d *Desk, was, x *Addon, f faults) error {
	all, err := d.addons()
	if err != nil {
		return err
	}
	plans, err := d.plans()
	if err != nil {
		return err
	}
	f.must("nama", x.Name)
	f.must("guna", x.Use)
	f.must("per", x.Unit)
	if sameName(all, addonKey, x.ID, x.Name) {
		f["nama"] = taken
	}
	if x.Price < 1000 || x.Price > 100_000_000 {
		f["harga"] = "Isi Rp1.000 sampai Rp100.000.000."
	} else if x.OnSale {
		if err := d.checkLoss(x, f); err != nil {
			return err
		}
	}
	if !within(x.Pack, 1, 1_000_000) {
		f["isi"] = "Isi minimal 1."
	}
	for k, ok := range map[string]bool{"tagihan": reversed(addonBilling, x.Billing) != "", "lingkup": reversed(addonScope, x.Scope) != "", "rilis": reversed(addonStatus, x.Release) != ""} {
		if !ok {
			f[k] = "Pilih salah satu."
		}
	}
	if !within(x.Most, 1, 100) {
		f["maks"] = "Isi 1 sampai 100."
	}
	if x.Refund != nil && !within(*x.Refund, 0, 60) {
		f["balik_hari"] = "Isi 0 sampai 60 hari, atau kosongin."
	}
	if x.Quota != nil {
		switch {
		case reversed(addonQuota, *x.Quota) == "":
			f["jatah"] = "Pilih karyawan atau cabang."
		case x.Billing != "bulan" || x.Scope != "ruang":
			f["jatah"] = "Tambahan jatah dibayar tiap bulan dan berlaku buat semua usaha pemiliknya."
		case x.Pack > 1000:
			f["isi"] = "Isi 1 sampai 1.000."
		}
	}
	// Menambah jatah sudah dikerjakan server buat semua fitur, jadi tim bisa bikin yang baru sendiri.
	ready := x.Billing == "jasa" || x.Quota != nil || slices.Contains(built, x.ID)
	switch {
	case was == nil && x.Billing != "jasa" && x.Quota == nil:
		f["tagihan"] = "Yang bisa ditambah dari sini cuma jasa dan tambahan jatah. Fitur lain perlu dibuat dulu di aplikasinya."
	case !ready && (x.Release == "uji" || x.Release == "umum"):
		f["rilis"] = "Cara kerjanya belum jadi di aplikasi, jadi belum bisa dibuka."
	case x.OnSale && x.Release == "draf":
		f["dijual"] = "Masih draf, jadi belum bisa dijual."
	case x.OnSale && x.Release == "henti":
		f["dijual"] = "Udah berhenti, jadi nggak bisa dijual."
	}
	if x.Release == "uji" && len(x.Testers) == 0 {
		f["peserta"] = "Pilih minimal satu usaha peserta."
	}
	if (x.Billing == "kredit" || x.Billing == "jasa") && x.Scope == "cabang" {
		f["lingkup"] = "Kredit dan jasa dipakai satu usaha, bukan per cabang."
	}
	if was != nil && !sameText(was.Quota, x.Quota) {
		f["jatah"] = "Jatahnya cuma bisa dipilih waktu bikin baru."
	}
	switch {
	case len(x.Needs) != 1:
		f["butuh"] = "Pilih satu syarat."
	case !catalog.IsAbility(x.Needs[0]) && (x.Needs[0] == x.ID || !slices.ContainsFunc(all, func(a Addon) bool { return a.ID == x.Needs[0] })):
		f["butuh"] = "Ada syarat yang nggak ada."
	case circular(all, *x):
		f["butuh"] = "Syaratnya muter: fitur itu juga butuh fitur ini."
	}
	for _, p := range x.Plans {
		if !has(plans, func(y *Plan) string { return y.ID }, p) {
			f["paket"] = "Ada paket yang udah dihapus."
		}
	}
	for _, t := range x.Templates {
		if _, ok := catalog.FindTemplate(t); !ok {
			f["jenis"] = "Ada jenis usaha yang udah dihapus."
		}
	}
	if was == nil {
		return nil
	}
	n, err := d.AddonUsed(d.ctx, x.ID)
	if err != nil {
		return err
	}
	if n.Used > 0 && x.Release == "draf" && was.Release != "draf" {
		f["rilis"] = fmt.Sprintf("Masih dipakai %d usaha. Pilih Berhenti aja.", n.Used)
	}
	if n.Used > 0 || n.Invoices > 0 || slices.Contains(built, x.ID) {
		if was.Billing != x.Billing {
			f["tagihan"] = "Udah ada yang pakai, jadi cara bayarnya nggak bisa diganti."
		}
		if was.Scope != x.Scope {
			f["lingkup"] = "Udah ada yang pakai, jadi berlakunya nggak bisa diganti."
		}
	}
	return nil
}

func sameText(a, b *string) bool { return (a == nil) == (b == nil) && (a == nil || *a == *b) }

func circular(all []Addon, x Addon) bool {
	var walk func(id string, seen []string) bool
	walk = func(id string, seen []string) bool {
		if slices.Contains(seen, id) {
			return true
		}
		needs := []string{}
		if id == x.ID {
			needs = x.Needs
		} else if i := slices.IndexFunc(all, func(a Addon) bool { return a.ID == id }); i >= 0 {
			needs = all[i].Needs
		}
		return slices.ContainsFunc(needs, func(n string) bool { return !catalog.IsAbility(n) && walk(n, append(slices.Clone(seen), id)) })
	}
	return walk(x.ID, nil)
}

// keepAddon menulis versi harga baru. Yang sudah dibeli tetap memakai harga dari tagihannya.
func (d *Desk) keepAddon(id string, was, x *Addon) error {
	if x == nil {
		_, err := d.RetireAddon(d.ctx, id)
		raw, bad := json.Marshal(was)
		return errors.Join(err, bad, d.bury("tambahan", id, raw))
	}
	if was == nil && !strings.HasPrefix(id, "jasa_") && !strings.HasPrefix(id, "jatah_") {
		kind := "jasa_"
		if x.Quota != nil {
			kind = "jatah_"
		}
		id = kind + strings.ReplaceAll(id, "-", "")[:12]
		x.ID = id
	}
	var quota *string
	if x.Quota != nil {
		q := reversed(addonQuota, *x.Quota)
		quota = &q
	}
	var refund *int32
	if x.Refund != nil {
		n := int32(*x.Refund)
		refund = &n
	}
	if _, err := d.RetireAddon(d.ctx, id); err != nil {
		return err
	}
	if err := d.InsertAddonVersion(d.ctx, dbgen.InsertAddonVersionParams{Sku: id, Name: x.Name, Billing: reversed(addonBilling, x.Billing), Price: x.Price, Scope: reversed(addonScope, x.Scope), Unit: x.Unit, Pack: int32(x.Pack), Needs: x.Needs[0],
		Status: reversed(addonStatus, x.Release), OnSale: x.OnSale, Participants: x.Testers, Plans: x.Plans, Templates: x.Templates, Most: int32(x.Most), Quota: quota, RefundDays: refund}); err != nil {
		return err
	}
	return d.store("tambahan", id, x)
}

/* Pengumuman */

var jakarta = settings.Jakarta

// today adalah tanggal di kantor BantuUMKM. Jatuh tempo dan promo memakai tanggal ini.
func (d *Desk) today() string { return d.now.In(jakarta).Format(time.DateOnly) }

func (d *Desk) announcements() ([]Announcement, error) {
	rows, err := d.TeamAnnouncements(d.ctx)
	if err != nil {
		return nil, err
	}
	out := make([]Announcement, 0, len(rows))
	for _, r := range rows {
		x := Announcement{ID: r.ID, Title: r.Title, Body: r.Body, Tone: "biasa", For: r.Groups, From: r.StartsAt.In(jakarta).Format(time.DateOnly), Until: r.EndsAt.Add(-time.Second).In(jakarta).Format(time.DateOnly), On: r.IsOn}
		if r.Important {
			x.Tone = "penting"
		}
		out = append(out, x)
	}
	return out, nil
}

func checkDates(from, until string, f faults) {
	a, bad := time.Parse(time.DateOnly, from)
	if bad != nil {
		f["mulai"] = "Pilih tanggalnya."
	}
	b, err := time.Parse(time.DateOnly, until)
	if err != nil {
		f["selesai"] = "Pilih tanggalnya."
	} else if bad == nil && b.Before(a) {
		f["selesai"] = "Harus setelah tanggal mulai."
	}
}

func checkAnnouncement(d *Desk, _, x *Announcement, f faults) error {
	f.must("judul", x.Title)
	f.must("isi", x.Body)
	if len([]rune(x.Title)) > 80 {
		f["judul"] = "Paling panjang 80 huruf."
	}
	if len([]rune(x.Body)) > 500 {
		f["isi"] = "Paling panjang 500 huruf."
	}
	checkDates(x.From, x.Until, f)
	groups := settings.Items[Category](d.set, "kategori")
	for _, g := range x.For {
		if !has(groups, func(c *Category) string { return c.ID }, g) {
			f["untuk"] = "Ada kelompok yang nggak dikenal."
		}
	}
	return nil
}

func (d *Desk) keepAnnouncement(id string, was, x *Announcement) error {
	if x == nil {
		raw, err := json.Marshal(was)
		return errors.Join(err, d.DropAnnouncement(d.ctx, was.ID), d.bury("pengumuman", id, raw))
	}
	from, _ := time.ParseInLocation(time.DateOnly, x.From, jakarta)
	until, _ := time.ParseInLocation(time.DateOnly, x.Until, jakarta)
	return d.SaveAnnouncement(d.ctx, dbgen.SaveAnnouncementParams{ID: x.ID, Title: x.Title, Body: x.Body, Important: x.Tone == "penting", Groups: x.For, StartsAt: from, EndsAt: until.AddDate(0, 0, 1), IsOn: x.On})
}

/* Tim */

func (d *Desk) members() ([]Member, error) {
	rows, err := d.ListMembers(d.ctx)
	if err != nil {
		return nil, err
	}
	out := make([]Member, 0, len(rows))
	for _, m := range rows {
		out = append(out, member(m))
	}
	return out, nil
}

// lastMain menjaga selalu ada Admin Utama aktif yang akunnya sudah siap.
func (d *Desk) lastMain(except uuid.UUID) (bool, error) {
	rows, err := d.ListMembers(d.ctx)
	return !slices.ContainsFunc(rows, func(m dbgen.BackofficeMember) bool {
		return m.ID != except && m.Active && m.RoleID == Main && m.ReadyAt != nil
	}), err
}

const oneMain = "Harus ada minimal satu Admin Utama yang aktif."

func checkMember(d *Desk, was, x *Member, f faults) error {
	f.must("nama", x.Name)
	if len([]rune(x.Name)) > 60 {
		f["nama"] = "Paling panjang 60 huruf."
	}
	email, err := identity.NormalizeEmail(x.Email)
	if err != nil || strings.HasPrefix(email, "dihapus-") {
		f["email"] = "Emailnya belum benar."
	} else {
		x.Email = email
	}
	all, err := d.members()
	if err != nil {
		return err
	}
	if slices.ContainsFunc(all, func(m Member) bool { return m.ID != x.ID && m.Email == x.Email }) {
		f["email"] = "Email ini udah dipakai."
	}
	role, ok := d.findRole(x.Role)
	var old Role
	if was != nil {
		old, _ = d.findRole(was.Role)
	}
	switch {
	case !ok:
		f["peran"] = "Pilih perannya."
	case x.ID == d.me.ID && (was == nil || was.Role != x.Role || !x.Active):
		f["peran"] = "Kamu nggak bisa mengubah peran atau mematikan akunmu sendiri."
	case !mayGive(d.role, role) || (old.ID != "" && !mayGive(d.role, old)):
		f["peran"] = "Peran ini lebih tinggi dari punyamu."
	case old.ID == Main && (x.Role != Main || !x.Active):
		last, err := d.lastMain(x.ID)
		if err != nil {
			return err
		}
		if last {
			f["peran"] = oneMain
		}
	}
	return nil
}

func (d *Desk) keepMember(_ string, was, x *Member) error {
	if x == nil {
		return errors.Join(d.UpdateMember(d.ctx, dbgen.UpdateMemberParams{ID: was.ID, Name: was.Name, Email: was.Email, RoleID: was.Role, DeletedAt: &d.now}), d.EndMemberSessions(d.ctx, was.ID), d.DropInvites(d.ctx, was.ID))
	}
	if was == nil {
		// Yang dipulihkan dari Sampah barisnya masih ada.
		if m, err := d.FindMember(d.ctx, x.ID); err != nil || m.DeletedAt == nil {
			return d.InsertMember(d.ctx, dbgen.InsertMemberParams{ID: x.ID, Name: x.Name, Email: x.Email, RoleID: x.Role, Active: x.Active})
		}
	}
	err := d.UpdateMember(d.ctx, dbgen.UpdateMemberParams{ID: x.ID, Name: x.Name, Email: x.Email, RoleID: x.Role, Active: x.Active})
	if was != nil && (was.Active != x.Active || was.Email != x.Email || was.Role != x.Role) && x.ID != d.me.ID {
		err = errors.Join(err, d.EndMemberSessions(d.ctx, x.ID))
	}
	return err
}

func checkRole(d *Desk, was, x *Role, f faults) error {
	f.must("nama", x.Name)
	if sameName(settings.Items[Role](d.set, "peran"), func(r *Role) (string, string) { return r.ID, r.Name }, x.ID, x.Name) {
		f["nama"] = taken
	}
	for m, h := range x.Rights {
		if !slices.Contains(settings.Menus(), m) || levels[h] == 0 || (m == "catatan" && h != "lihat") {
			f["hak"] = "Ada izin yang nggak dikenal."
		}
	}
	for _, k := range x.Specials {
		if k != "data_usaha" && k != "unduh" {
			f["hak"] = "Ada izin yang nggak dikenal."
		}
	}
	switch {
	case x.ID == Main:
		f["nama"] = "Admin Utama nggak bisa diubah."
	case x.ID == d.role.ID:
		f["nama"] = "Kamu nggak bisa mengubah peranmu sendiri."
	case !mayGive(d.role, *x) || (was != nil && !mayGive(d.role, *was)):
		f["hak"] = "Nggak bisa memberi akses yang lebih tinggi dari punyamu."
	}
	return nil
}

/* Katalog */

func checkCategory(d *Desk, _, x *Category, f faults) error {
	f.must("nama", x.Name)
	f.must("keterangan", x.About)
	if sameName(settings.Items[Category](d.set, "kategori"), func(c *Category) (string, string) { return c.ID, c.Name }, x.ID, x.Name) {
		f["nama"] = taken
	}
	return nil
}

func checkKind(d *Desk, _, x *Kind, f faults) error {
	f.must("nama", x.Name)
	f.must("harga_per", x.PriceBy)
	if sameName(settings.Items[Kind](d.set, "jenis"), func(k *Kind) (string, string) { return k.ID, k.Name }, x.ID, x.Name) {
		f["nama"] = taken
	}
	if len(x.Suggested) > 3 {
		f["disarankan"] = "Paling banyak tiga, biar pelanggan nggak bingung."
		return nil
	}
	addons, err := d.addons()
	for _, s := range x.Suggested {
		if !has(addons, func(a *Addon) string { return a.ID }, s) {
			f["disarankan"] = "Ada fitur tambahan yang udah dihapus."
		}
	}
	return err
}

func checkPattern(d *Desk, _, x *Pattern, f faults) error {
	f.must("nama", x.Name)
	if sameName(settings.Items[Pattern](d.set, "pola"), func(p *Pattern) (string, string) { return p.ID, p.Name }, x.ID, x.Name) {
		f["nama"] = taken
	}
	if !within(len(x.Menu), 1, 8) {
		f["menu_utama"] = "Isi 1 sampai 8 menu."
	}
	for _, m := range x.Menu {
		if mod, ok := catalog.FindModule(m.Module); m.Label == "" || len([]rune(m.Label)) > 24 || !ok || !mod.Page {
			f["menu_utama"] = "Tiap menu perlu nama dan halaman."
		} else if slices.ContainsFunc(m.Stages, func(s string) bool { return !slices.Contains(x.Steps, s) }) {
			f["menu_utama"] = "Ada menu yang memakai langkah yang nggak ada."
		}
	}
	if len(x.Asks) > 5 {
		f["tanya"] = "Paling banyak lima pertanyaan."
	}
	for _, q := range x.Asks {
		if _, ok := catalog.FindModule(q.Module); !ok || q.Text == "" || len([]rune(q.Text)) > 60 {
			f["tanya"] = "Tiap pertanyaan perlu tulisan dan fitur."
		}
	}
	for _, j := range x.Jobs {
		if j.Name == "" || len([]rune(j.Name)) > 40 || !slices.Contains([]string{"manajer", "kasir", "pemesan", "stok", "keuangan", "pelaksana"}, j.Role) {
			f["jabatan"] = "Tiap jabatan perlu nama dan akses."
		}
	}
	return nil
}

func checkModule(d *Desk, _, x *Module, f faults) error {
	f.must("nama", x.Name)
	f.must("guna", x.Use)
	if sameName(settings.Items[Module](d.set, "modul"), func(m *Module) (string, string) { return m.ID, m.Name }, x.ID, x.Name) {
		f["nama"] = taken
	}
	if !x.On && slices.Contains([]string{"ringkasan", "pengaturan", "fitur"}, x.ID) {
		f["nyala"] = "Yang ini wajib nyala."
	}
	for _, id := range x.Only {
		if _, err := uuid.Parse(id); err != nil {
			f["hanya"] = "Ada usaha yang nggak dikenal."
		}
	}
	return nil
}

/* Tulisan dan aturan umum */

func checkText(_ *Desk, _, x *Text, f faults) error {
	f.must("nilai", x.Value)
	if len([]rune(x.Value)) > x.Max {
		f["nilai"] = fmt.Sprintf("Kepanjangan, maksimal %d huruf.", x.Max)
	}
	return nil
}

func checkPoster(d *Desk, _, x *settings.Poster, f faults) error {
	f.must("nama", x.Name)
	f.must("teks", x.Alt)
	if x.Place != "situs" && x.Place != "dashboard" && x.Place != "dua" {
		f["tampil"] = "Pilih salah satu."
	}
	if x.Link != "" {
		if u, err := url.Parse(x.Link); err != nil || u.Scheme != "https" || u.Host == "" || u.User != nil || len(x.Link) > 500 {
			f["tautan"] = "Alamatnya harus diawali https://, atau kosongin aja."
		} else {
			x.Link = u.String()
		}
	}
	from, bad := time.Parse(time.DateOnly, x.From)
	if bad != nil {
		f["mulai"] = "Pilih tanggalnya."
	}
	if x.Until != "" {
		if until, err := time.Parse(time.DateOnly, x.Until); err != nil {
			f["selesai"] = "Pilih tanggalnya, atau kosongin aja."
		} else if bad == nil && until.Before(from) {
			f["selesai"] = "Harus setelah tanggal mulai."
		}
	}
	id, err := uuid.Parse(x.Image)
	if err == nil {
		_, err = d.FindImage(d.ctx, id)
		x.Image = id.String()
	} else {
		err = pgx.ErrNoRows
	}
	if errors.Is(err, pgx.ErrNoRows) {
		f["gambar"], err = "Pilih gambarnya dulu.", nil
	}
	return err
}

func checkFaq(_ *Desk, _, x *Faq, f faults) error {
	for k, v := range map[string]string{"halaman": x.Page, "kelompok": x.Group, "tanya": x.Question, "jawab": x.Answer} {
		f.must(k, v)
	}
	return nil
}

func checkGuideText(_ *Desk, _, x *GuideText, f faults) error {
	for _, v := range []struct {
		field, text string
		most        int
	}{{"kelompok", x.Group, 40}, {"judul", x.Title, 80}, {"kata", x.Ask, 400}, {"isi", x.Text, 600}} {
		if v.field != "kata" {
			f.must(v.field, v.text)
		}
		if utf8.RuneCountInString(v.text) > v.most {
			f[v.field] = fmt.Sprintf("Kepanjangan, maksimal %d huruf.", v.most)
		}
	}
	if bad := ai.UnknownSlot(x.Text); bad != "" {
		f["isi"] = "Tanda {" + bad + "} nggak dikenal, jadi angkanya nggak bisa diisi."
	}
	return nil
}

func checkAuto(_ *Desk, _, x *AutoMessage, f faults) error {
	f.must("isi", x.Body)
	if x.Via == "email" {
		f.must("subjek", x.Subject)
	}
	if strings.ContainsAny(x.Subject, "\r\n") {
		f["subjek"] = "Tulis dalam satu baris."
	}
	missing := []string{}
	for _, w := range x.Must {
		if !strings.Contains(x.Body, w) {
			missing = append(missing, w)
		}
	}
	if len(missing) > 0 {
		f["isi"] = "Harus tetap ada " + strings.Join(missing, " dan ") + "."
	}
	if !x.On && x.ID == "kode_sandi" {
		f["nyala"] = "Yang ini wajib nyala, supaya orang bisa ganti sandinya."
	}
	return nil
}

var version = regexp.MustCompile(`^\d{1,4}\.\d{1,4}\.\d{1,4}$`)

func checkSetting(d *Desk, _, x *Setting, f faults) error {
	switch x.Kind {
	case "angka":
		n, err := strconv.Atoi(x.Value)
		least, most := 0, 1_000_000_000
		if x.Min != nil {
			least = *x.Min
		}
		if x.Max != nil {
			most = *x.Max
		}
		if err != nil || !within(n, least, most) {
			f["nilai"] = fmt.Sprintf("Isi %d sampai %d.", least, most)
		}
	case "saklar":
		if x.Value != "ya" && x.Value != "tidak" {
			f["nilai"] = "Pilih nyala atau mati."
		}
	case "pilih":
		if !slices.ContainsFunc(x.Choices, func(c Choice) bool { return c.Value == x.Value }) {
			f["nilai"] = "Pilih salah satu."
		} else if x.ID == "bayar_lewat" && len(d.svc.Pay) > 0 && d.svc.Pay.For(x.Value) == nil {
			f["nilai"] = "Kunci " + gatewayNames[x.Value] + " belum dipasang di server."
		}
	case "teks":
		most := 200
		if x.Max != nil {
			most = *x.Max
		}
		if len([]rune(x.Value)) > most {
			f["nilai"] = fmt.Sprintf("Maksimal %d huruf.", most)
		}
	}
	if _, err := time.Parse(time.DateOnly, x.Value); x.ID == "syarat_versi" && err != nil {
		f["nilai"] = "Tulis seperti 2026-12-27."
	}
	if x.ID == "aplikasi_min" && !version.MatchString(x.Value) {
		f["nilai"] = "Tulis seperti 1.0.0."
	}
	return nil
}

// wired adalah layanan luar yang kuncinya memang dipakai server. Yang lain disambungkan nanti lewat pembaruan aplikasi.
var wired = []string{"ai"}

func checkConnection(_ *Desk, was, x *Connection, f faults) error {
	if !slices.Contains([]string{"mati", "uji", "nyala"}, x.Status) {
		f["status"] = "Pilih salah satu."
	}
	if !slices.Contains(wired, x.ID) && (x.Status != "mati" || (was != nil && x.KeyAt != was.KeyAt)) {
		f["status"] = "Yang ini disambungin lewat pengaturan server, bukan dari sini."
		return nil
	}
	if x.Status != "mati" && x.Provider == "" {
		f["penyedia"] = "Pilih penyedianya dulu."
	}
	if x.Status != "mati" && x.KeyAt == nil {
		f["status"] = "Pasang kuncinya dulu."
	}
	return nil
}

func checkIncident(_ *Desk, _, x *Incident, f faults) error {
	f.must("judul", x.Title)
	if !slices.Contains([]string{"ringan", "sedang", "berat"}, x.Level) {
		f["tingkat"] = "Pilih tingkatnya."
	}
	if !slices.Contains([]string{"dicek", "diperbaiki", "selesai"}, x.Status) {
		f["status"] = "Pilih statusnya."
	}
	return nil
}

var promoCode = regexp.MustCompile(`^[A-Z0-9]{3,20}$`)

func checkPromo(d *Desk, was, x *Promo, f faults) error {
	if !promoCode.MatchString(x.ID) {
		f["id"] = "Pakai 3 sampai 20 huruf besar atau angka."
	} else if was == nil && has(settings.Items[Promo](d.set, "promo"), func(p *Promo) string { return p.ID }, x.ID) {
		f["id"] = "Kode ini udah ada."
	}
	f.must("nama", x.Name)
	switch {
	case x.Kind != "persen" && x.Kind != "rupiah":
		f["jenis"] = "Pilih salah satu."
	case x.Kind == "persen" && (x.Value < 1 || x.Value > 100):
		f["nilai"] = "Isi 1 sampai 100."
	case x.Value < 1:
		f["nilai"] = "Isi pakai angka."
	}
	if x.Quota != nil && !within(*x.Quota, 1, 1_000_000) {
		f["jatah"] = "Isi pakai angka."
	}
	checkDates(x.From, x.Until, f)
	plans, err := d.plans()
	for _, p := range x.Plans {
		if !has(plans, func(y *Plan) string { return y.ID }, p) {
			f["paket"] = "Ada paket yang udah dihapus."
		}
	}
	return err
}

/* Perangkat */

func deviceKey(x *Device) (string, string) { return x.ID, x.Name }

func tidyLines(list []string) []string {
	out := []string{}
	for _, t := range list {
		if t = strings.Join(strings.Fields(t), " "); t != "" {
			out = append(out, t)
		}
	}
	return out
}

func checkDevice(d *Desk, _, x *Device, f faults) error {
	all := settings.Items[Device](d.set, "perangkat")
	f.must("nama", x.Name)
	f.must("guna", x.Use)
	if sameName(all, deviceKey, x.ID, x.Name) {
		f["nama"] = taken
	}
	if x.Price != nil && (*x.Price < 0 || *x.Price > 1_000_000_000) {
		f["harga"] = "Isi pakai angka."
	}
	if x.OnSale && (x.Price == nil || *x.Price == 0) {
		f["harga"] = "Isi harganya dulu sebelum dijual."
	}
	if x.Stock != nil && !within(*x.Stock, 0, 1_000_000) {
		f["stok"] = "Isi pakai angka."
	}
	if !within(x.Warranty, 0, 120) {
		f["garansi_bulan"] = "Isi 0 sampai 120 bulan."
	}
	if len([]rune(x.Supplier)) > 80 {
		f["pemasok"] = "Paling panjang 80 huruf."
	}
	if len([]rune(x.Permit)) > 60 {
		f["sertifikat"] = "Paling panjang 60 huruf."
	}
	for k, list := range map[string]*[]string{"uji": &x.Tests, "panduan": &x.Guide, "macet": &x.Fixes} {
		if *list = tidyLines(*list); len(*list) > 15 || slices.ContainsFunc(*list, func(t string) bool { return len([]rune(t)) > 200 }) {
			f[k] = "Paling banyak 15 baris, tiap baris 200 huruf."
		}
	}
	for _, c := range x.Fits {
		if c == x.ID || !has(all, func(y *Device) string { return y.ID }, c) {
			f["cocok"] = "Ada pasangan yang nggak ada."
		}
	}
	if (x.Price == nil || *x.Price == 0) && slices.ContainsFunc(settings.Items[Bundle](d.set, "set"), func(b Bundle) bool { return b.OnSale && b.Price == nil && b.Items[x.ID] > 0 }) {
		f["harga"] = "Masih dipakai set yang lagi dijual, jadi harganya nggak boleh kosong."
	}
	return nil
}

func checkBundle(d *Desk, _, x *Bundle, f faults) error {
	devices := settings.Items[Device](d.set, "perangkat")
	f.must("nama", x.Name)
	f.must("untuk", x.For)
	if sameName(settings.Items[Bundle](d.set, "set"), func(b *Bundle) (string, string) { return b.ID, b.Name }, x.ID, x.Name) {
		f["nama"] = taken
	}
	if len(x.Items) == 0 {
		f["isi"] = "Pilih isinya, minimal satu barang."
	}
	unpriced := false
	for id, n := range x.Items {
		i := slices.IndexFunc(devices, func(p Device) bool { return p.ID == id })
		if i < 0 || !within(n, 1, 1000) {
			f["isi"] = "Pilih isinya, minimal satu barang."
		} else if devices[i].Price == nil || *devices[i].Price == 0 {
			unpriced = true
		}
	}
	switch {
	case x.Price != nil && (*x.Price < 0 || *x.Price > 1_000_000_000):
		f["harga"] = "Isi pakai angka."
	case x.OnSale && x.Price == nil && unpriced:
		f["harga"] = "Isi harga setnya, atau lengkapi dulu harga tiap barangnya."
	case x.OnSale && x.Price != nil && *x.Price == 0:
		f["harga"] = "Isi harganya dulu sebelum dijual."
	}
	return nil
}

/* Yang tidak boleh dihapus */

func countOf[T any](rows []T, is func(T) bool) (n int64) {
	for _, r := range rows {
		if is(r) {
			n++
		}
	}
	return n
}

// fixed menjawab kenapa satu isi belum boleh dihapus. Kosong berarti boleh.
func (d *Desk) fixed(collection, id string, was any) (string, error) {
	kinds := settings.Items[Kind](d.set, "jenis")
	devices, bundles := settings.Items[Device](d.set, "perangkat"), settings.Items[Bundle](d.set, "set")
	switch collection {
	case "tiket", "pengajuan", "khusus":
		return "Yang ini nggak bisa dihapus.", nil
	case "paket":
		used, err := d.TeamPlanUse(d.ctx)
		if err != nil {
			return "", err
		}
		for _, u := range used {
			if u.Plan == id && u.Used > 0 {
				return plural(u.Used, "usaha, jadi cuma bisa berhenti dijual"), nil
			}
		}
		addons, err := d.addons()
		if err != nil {
			return "", err
		}
		plans, err := d.plans()
		if err != nil {
			return "", err
		}
		return cmp.Or(plural(countOf(addons, func(a Addon) bool { return slices.Contains(a.Plans, id) }), "fitur tambahan sebagai syarat"),
			plural(countOf(settings.Items[PlanFeature](d.set, "fitur_paket"), func(x PlanFeature) bool { return x.Plan == id }), "fitur di Isi paket"),
			map[bool]string{true: "Sisain minimal satu paket yang dijual."}[countOf(plans, func(p Plan) bool { return p.OnSale && p.ID != id }) == 0]), nil
	case "tambahan":
		n, err := d.AddonUsed(d.ctx, id)
		if err != nil {
			return "", err
		}
		addons, err := d.addons()
		if settings.Default("tambahan", id) != nil {
			return "Fitur bawaan nggak bisa dihapus. Ganti rilisnya jadi Berhenti.", err
		}
		return cmp.Or(plural(int64(n.Used), "usaha. Ganti rilisnya jadi Berhenti"), plural(n.Invoices, "tagihan. Ganti rilisnya jadi Berhenti"),
			plural(countOf(addons, func(a Addon) bool { return slices.Contains(a.Needs, id) }), "fitur lain sebagai syarat"),
			plural(countOf(kinds, func(k Kind) bool { return slices.Contains(k.Suggested, id) }), "jenis usaha sebagai tawaran. Kosongin dulu di rincian fiturnya")), err
	case "perangkat":
		n, err := d.DeviceOrdered(d.ctx, id)
		return cmp.Or(plural(countOf(bundles, func(b Bundle) bool { return b.Items[id] > 0 }), "set komplit"), plural(n, "pesanan, jadi cuma bisa berhenti dijual"),
			plural(countOf(devices, func(x Device) bool { return slices.Contains(x.Fits, id) }), "barang lain sebagai pasangannya")), err
	case "promo":
		n, err := d.PromoUsed(d.ctx, id)
		return plural(n, "tagihan, jadi cuma bisa dimatiin"), err
	case "peran":
		people, err := d.members()
		if was.(*Role).BuiltIn {
			return "Peran bawaan nggak bisa dihapus.", err
		}
		return plural(countOf(people, func(m Member) bool { return m.Role == id }), "orang"), err
	case "anggota":
		m := was.(*Member)
		if m.ID == d.me.ID {
			return "Kamu nggak bisa menghapus akunmu sendiri.", nil
		}
		if r, ok := d.findRole(m.Role); ok && !mayGive(d.role, r) {
			return "Perannya lebih tinggi dari punyamu.", nil
		}
		if m.Role == Main {
			if last, err := d.lastMain(m.ID); err != nil || last {
				return oneMain, err
			}
		}
	}
	return "", nil
}
