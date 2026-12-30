package backoffice

import (
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/tenant"
)

const day = 24 * time.Hour

// standing adalah keadaan satu usaha sekarang: paketnya, masanya, dan fitur tambahan yang jalan.
type standing struct {
	erased bool
	TenantRow
	cur      plan.Current
	template catalog.Template
	business uuid.UUID
	owner    uuid.UUID
	// monthly adalah harga paketnya dibagi per bulan.
	monthly money.Rupiah
}

var statusName = map[plan.Status]string{plan.Trial: "coba", plan.Active: "aktif", plan.InGrace: "tenggang", plan.ReadOnly: "baca_saja"}

func (s standing) running() bool {
	return slices.Contains([]string{"coba", "aktif", "tenggang"}, s.Status)
}

func (d *Desk) standings(id *uuid.UUID) ([]standing, error) {
	rows, err := d.TeamTenants(d.ctx, id)
	if err != nil {
		return nil, err
	}
	periods, err := d.TeamPeriods(d.ctx)
	if err != nil {
		return nil, err
	}
	addons, err := d.TeamActiveAddons(d.ctx)
	if err != nil {
		return nil, err
	}
	plans, err := d.plans()
	if err != nil {
		return nil, err
	}
	first := d.firstPlan(plans)
	kinds := map[string]string{}
	for _, k := range settings.Items[Kind](d.set, "jenis") {
		kinds[k.ID] = k.Name
	}
	spans, bought := map[uuid.UUID][]dbgen.TeamPeriodsRow{}, map[uuid.UUID][]plan.Addon{}
	for _, p := range periods {
		spans[p.TenantID] = append(spans[p.TenantID], p)
	}
	for _, a := range addons {
		bought[a.TenantID] = append(bought[a.TenantID], plan.Addon{SKU: a.Sku, Needs: a.Needs, Business: a.BusinessID, Outlet: a.OutletID, Quota: a.Quota, Pack: a.Pack})
	}
	out := make([]standing, 0, len(rows))
	for _, r := range rows {
		p := spans[r.ID]
		if len(p) == 0 {
			continue
		}
		now, end := p[0], p[0].EndAt
		// Perpanjangan paket yang sama dibaca sebagai satu masa yang panjang.
		for _, x := range p[1:] {
			if x.Plan != now.Plan {
				break
			}
			end = x.EndAt
		}
		s := standing{business: r.BusinessID, owner: r.OwnerID}
		s.template, _ = catalog.FindTemplate(r.TemplateID)
		s.cur = plan.Current{Status: plan.StatusAt(now.Kind, end, d.now), EndAt: end, Addons: bought[r.ID]}
		s.ID, s.Plan, s.Trial, s.EndAt, s.Created, s.Note, s.Removed, s.SignedOf = r.ID, now.Plan, now.Kind == "trial", end, r.CreatedAt, r.Note, r.RemovedAt, r.SessionsCutAt
		s.Closing, s.erased = r.ClosingAt, r.ErasedAt != nil
		s.Cycle, s.Price, s.monthly = cycle(now)
		if r.StoppedAt != nil {
			s.Stopped = &Mark{*r.StoppedAt, r.StopReason}
		}
		s.Quota = Limits{int(now.OutletLimit), int(now.StaffLimit)}
		if r.OutletLimit != nil && r.StaffLimit != nil {
			s.Limits = &Limits{int(*r.OutletLimit), int(*r.StaffLimit)}
			s.Quota = Limits{max(s.Quota.Outlets, s.Limits.Outlets), max(s.Quota.Staff, s.Limits.Staff)}
		}
		more := s.cur.Extra()
		s.Quota.Outlets, s.Quota.Staff = s.Quota.Outlets+int(more.Outlets), s.Quota.Staff+int(more.Staff)
		s.Profile = Profile{r.ID, r.Name, r.Owner, r.Phone, r.Email, r.TemplateID}
		s.Status = statusName[s.cur.Status]
		if s.Stopped != nil {
			s.Status = "berhenti"
		}
		if s.Removed != nil {
			s.Status = "terhapus"
		}
		s.Outlets, s.Staff, s.TemplateName, s.PlanName, s.Unpaid = r.Outlets, r.Staff, kinds[r.TemplateID], now.Name, money.Rupiah(r.Unpaid)
		s.First, s.Addons = now.Plan == plan.Custom || (first >= 0 && slices.IndexFunc(plans, func(x Plan) bool { return x.ID == now.Plan }) >= first), []string{}
		for _, a := range s.cur.Addons {
			if !slices.Contains(s.Addons, a.SKU) && s.cur.Owns(a.SKU, s.business, a.Outlet, s.template) {
				s.Addons = append(s.Addons, a.SKU)
			}
		}
		if err = json.Unmarshal(r.Branches, &s.Branches); err != nil {
			return nil, err
		}
		out = append(out, s)
	}
	return out, nil
}

// cycle membaca lama bayarnya dari masanya. Masa yang diubah tim dihitung rata per hari.
func cycle(p dbgen.TeamPeriodsRow) (string, money.Rupiah, money.Rupiah) {
	if p.Kind == "trial" || p.Price == nil || p.PaidFrom == nil {
		return "1", 0, 0
	}
	days := int64(p.EndAt.Sub(*p.PaidFrom).Hours()+12) / 24
	for _, c := range []struct{ months, from, to int64 }{{1, 27, 32}, {6, 180, 185}, {12, 364, 367}} {
		if days >= c.from && days <= c.to {
			return fmt.Sprint(c.months), *p.Price, *p.Price / money.Rupiah(c.months)
		}
	}
	name := "12"
	if days < 92 {
		name = "1"
	} else if days < 274 {
		name = "6"
	}
	if days < 3 {
		return name, *p.Price, 0
	}
	// Rata-rata sebulan 30,44 hari. Hitungannya bilangan bulat, dibulatkan ke bawah.
	return name, *p.Price, *p.Price * 3044 / money.Rupiah(days*100)
}

// firstPlan adalah paket pertama yang bantuannya didahulukan. -1 berarti tidak ada.
func (d *Desk) firstPlan(plans []Plan) int {
	for _, f := range settings.Items[PlanFeature](d.set, "fitur_paket") {
		if f.ID == "dukungan" && f.Plan != "" {
			return slices.IndexFunc(plans, func(p Plan) bool { return p.ID == f.Plan })
		}
	}
	return -1
}

func (d *Desk) tenants(id *uuid.UUID) ([]TenantRow, error) {
	rows, err := d.standings(id)
	out := make([]TenantRow, 0, len(rows))
	for _, r := range rows {
		out = append(out, r.TenantRow)
	}
	return out, err
}

func (d *Desk) standing(id uuid.UUID) (standing, error) {
	rows, err := d.standings(&id)
	if err != nil {
		return standing{}, err
	}
	if len(rows) != 1 {
		return standing{}, noThing
	}
	return rows[0], nil
}

func needReason(why string) error {
	if cut(why, 200) == "" {
		return wrong("alasan", "Tulis alasannya.")
	}
	return nil
}

// changeTenant menjalankan satu tombol di halaman usaha, lalu mencatatnya. why nil berarti tidak perlu alasan.
func (d *Desk) changeTenant(id uuid.UUID, why *string, text func(name string) string, fn func(standing) error) (any, error) {
	s, err := d.standing(id)
	if err != nil {
		return nil, err
	}
	l := line{menu: "usaha", item: id.String(), action: "ubah", text: text(s.Profile.Name), before: s.Tenant}
	if why != nil {
		if err = needReason(*why); err != nil {
			return nil, err
		}
		l.reason = *why
	}
	if err = fn(s); err != nil {
		return nil, err
	}
	now, err := d.standing(id)
	if err != nil {
		return nil, err
	}
	l.after = now.Tenant
	_, err = d.log(l)
	return now.TenantRow, err
}

func (d *Desk) movePlan(id uuid.UUID, key, why string) (any, error) {
	return d.changeTenant(id, &why, func(n string) string { return "Pindahin paket " + n }, func(standing) error { return d.money().MovePlan(d.ctx, id, key, cut(why, 200)) })
}

func (d *Desk) extend(id uuid.UUID, days int, why string) (any, error) {
	return d.changeTenant(id, &why, func(n string) string { return fmt.Sprintf("Tambah %d hari buat %s", days, n) }, func(standing) error { return d.money().AddDays(d.ctx, id, days, cut(why, 200)) })
}

// mark menghentikan, menghapus, atau menjalankan lagi satu usaha. Datanya tidak pernah ikut terhapus.
func (d *Desk) mark(s standing, stopped *Mark, removed *time.Time) error {
	p := dbgen.MarkTenantParams{TenantID: s.ID, RemovedAt: removed}
	status := "active"
	if stopped != nil {
		p.StoppedAt, p.StopReason, status = &stopped.At, stopped.Reason, "suspended"
	}
	if removed != nil {
		status = "closed"
	}
	return errors.Join(d.MarkTenant(d.ctx, p), d.SetTenantStatus(d.ctx, dbgen.SetTenantStatusParams{ID: s.ID, Status: status}),
		d.audit(s.ID, s.business, "team."+status, s.business, map[string]any{"name": s.Profile.Name}))
}

func (d *Desk) stop(id uuid.UUID, why string) (any, error) {
	return d.changeTenant(id, &why, func(n string) string { return "Hentikan sementara " + n }, func(s standing) error {
		if s.Stopped != nil {
			return forbid("Usahanya memang lagi dihentikan.")
		}
		return d.mark(s, &Mark{d.now, cut(why, 200)}, s.Removed)
	})
}

func (d *Desk) resume(id uuid.UUID) (any, error) {
	return d.changeTenant(id, nil, func(n string) string { return "Aktifin lagi " + n }, func(s standing) error {
		if s.Stopped == nil {
			return forbid("Usahanya nggak lagi dihentikan.")
		}
		return d.mark(s, nil, s.Removed)
	})
}

func (d *Desk) removeTenant(id uuid.UUID, why string) (any, error) {
	return d.changeTenant(id, &why, func(n string) string { return "Hapus usaha " + n }, func(s standing) error {
		if s.Removed != nil {
			return forbid("Usahanya udah di Sampah.")
		}
		if owed, err := d.MoneyOwed(d.ctx, id); err != nil {
			return err
		} else if owed {
			return forbid("Masih ada uang usaha ini di kami: saldo, pencairan, atau uang balik yang jalan. Beresin dulu.")
		}
		return d.mark(s, s.Stopped, &d.now)
	})
}

func (d *Desk) restoreTenant(id uuid.UUID) (any, error) {
	return d.changeTenant(id, nil, func(n string) string { return "Pulihin usaha " + n }, func(s standing) error {
		if s.Removed == nil {
			return forbid("Usahanya nggak ada di Sampah.")
		}
		if s.erased {
			return forbid("Datanya udah dihapus atas permintaan pemiliknya, jadi nggak bisa dipulihin.")
		}
		return d.mark(s, s.Stopped, nil)
	})
}

func (d *Desk) cutOwner(tenant, owner uuid.UUID) error {
	return errors.Join(d.RevokeUserSessions(d.ctx, owner), d.EndUserKeys(d.ctx, owner), d.TenantSessionsCut(d.ctx, tenant))
}

// helpAccount mengeluarkan pemilik dari semua perangkat, misalnya waktu HP-nya hilang.
func (d *Desk) helpAccount(id uuid.UUID, what string) (any, error) {
	if what != "keluarkan" {
		return nil, badArgs
	}
	s, err := d.standing(id)
	if err != nil {
		return nil, err
	}
	if s.owner == uuid.Nil {
		return nil, forbid("Pemilik usahanya belum ada.")
	}
	if _, x, err := d.rescue(id); err != nil {
		return nil, err
	} else if d.rescueRunning(x) {
		return nil, forbid("Lagi ada permintaan bantuan masuk. Perangkatnya jangan dikeluarin dulu, biar pemiliknya bisa nolak.")
	}
	const text = "keluarin pemilik dari semua perangkat"
	if err = errors.Join(d.cutOwner(id, s.owner), d.audit(id, s.business, "team.account", s.business, map[string]any{"name": text})); err != nil {
		return nil, err
	}
	_, err = d.log(line{menu: "usaha", item: id.String(), action: "ubah", text: s.Profile.Name + ": " + text})
	return nil, err
}

type newTenant struct {
	Name     string `json:"nama"`
	Owner    string `json:"pemilik"`
	Phone    string `json:"nomor_wa"`
	Email    string `json:"email"`
	Template string `json:"jenis"`
	Plan     string `json:"paket"`
}

// create mendaftarkan usaha buat orang yang dibantu tim. Sandinya acak dan tidak diketahui siapa pun, jadi pemiliknya membuat sendiri lewat lupa kata sandi.
func (d *Desk) create(in newTenant) (any, error) {
	x := Profile{Name: cut(in.Name, 200), Owner: cut(in.Owner, 200), Phone: in.Phone, Email: in.Email, Template: in.Template}
	f := faults{}
	measure(&x, f)
	if err := checkProfile(d, nil, &x, f); err != nil {
		return nil, err
	}
	if x.Email == "" {
		f["email"] = "Isi emailnya. Pemiliknya bikin kata sandi pertamanya lewat email itu."
	}
	plans, err := d.plans()
	if err != nil {
		return nil, err
	}
	if !slices.ContainsFunc(plans, func(p Plan) bool { return p.ID == in.Plan && p.OnSale }) {
		f["paket"] = "Pilih paketnya."
	}
	var ready tenant.Signup
	var template catalog.Template
	if len(f) == 0 {
		if ready, template, err = (tenant.Service{DB: d.svc.App}).Check(d.ctx, tenant.Signup{Name: x.Name, TemplateID: x.Template, Outlets: 1}); err != nil {
			f["jenis"] = "Pilih jenis usahanya."
		}
	}
	if err = wrongs(f); err != nil {
		return nil, err
	}
	hash, err := identity.HashPassword(d.ctx, string(identity.NewToken()))
	if err != nil {
		return nil, err
	}
	id, user := uuid.New(), uuid.New()
	if _, err = d.log(line{menu: "usaha", item: id.String(), action: "tambah", text: "Daftarin usaha " + x.Name}); err != nil {
		return nil, err
	}
	// Dibuat lewat jalur yang sama dengan pendaftaran biasa, jadi peran, cabang, dan masa cobanya persis sama.
	err = d.svc.App.InTenant(d.ctx, user, id, func(q *dbgen.Queries) error {
		n, err := q.InsertUser(d.ctx, dbgen.InsertUserParams{ID: user, PhoneE164: x.Phone, DisplayName: x.Owner, PasswordHash: hash, Email: &x.Email})
		if err != nil {
			return err
		}
		if n == 0 {
			return wrong("nomor_wa", "Nomor ini udah dipakai usaha lain.")
		}
		if n, err = q.InsertSignup(d.ctx, dbgen.InsertSignupParams{UserID: user, TenantID: id}); err != nil || n == 0 {
			return errors.Join(err, noThing)
		}
		return (tenant.Service{DB: d.svc.App}).Create(d.ctx, q, user, id, ready, template, d.request)
	})
	if err != nil {
		return nil, err
	}
	s, err := d.standing(id)
	if err == nil && s.Plan != in.Plan {
		if err = d.money().MovePlan(d.ctx, id, in.Plan, "Didaftarin tim"); err == nil {
			s, err = d.standing(id)
		}
	}
	return s.TenantRow, err
}

/* Beranda */

type Todo struct {
	ID        string `json:"id"`
	Text      string `json:"teks"`
	Note      string `json:"ket"`
	Important bool   `json:"penting"`
	Link      string `json:"tautan"`
}

type Home struct {
	Counts map[string]int `json:"hitung"`
	Month  money.Rupiah   `json:"langganan_bulan_ini"`
	Unpaid money.Rupiah   `json:"belum_dibayar"`
	Todos  []Todo         `json:"perlu"`
	Latest []Entry        `json:"terbaru"`
}

// home cuma memuat yang boleh dilihat perannya.
func (d *Desk) home() (any, error) {
	out := Home{Counts: map[string]int{"coba": 0, "aktif": 0, "tenggang": 0, "baca_saja": 0, "berhenti": 0, "terhapus": 0}, Todos: []Todo{}, Latest: []Entry{}}
	all, err := d.standings(nil)
	if err != nil {
		return nil, err
	}
	names := map[uuid.UUID]string{}
	for _, s := range all {
		names[s.ID] = s.Profile.Name
	}
	see := func(menu string) bool { return d.can(menu, "lihat") }
	add := func(id, text, note string, important bool, link string) {
		out.Todos = append(out.Todos, Todo{id, text, note, important, link})
	}
	if see("kesehatan") {
		for _, x := range settings.Items[Incident](d.set, "insiden") {
			if x.Status != "selesai" {
				add(x.ID, x.Title, "Gangguan belum selesai", true, "/kesehatan")
			}
		}
		text, note, err := d.backupTodo()
		if err != nil {
			return nil, err
		}
		if text != "" {
			add("cadangan", text, note, true, "/kesehatan?bagian=cadangan")
		}
		open, err := d.OpenAlerts(d.ctx, d.now.Add(-alertAfter))
		if err != nil {
			return nil, err
		}
		for _, x := range open {
			// Tiga ini punya baris sendiri dengan tautan yang lebih pas.
			if x.ID != "cadangan" && x.ID != "wa" && x.ID != "obrolan" {
				add("server-"+x.ID, x.Title, x.Note, true, "/kesehatan")
			}
		}
	}
	if see("sistem") {
		note, err := d.waTodo()
		if err != nil {
			return nil, err
		}
		if note != "" {
			add("wa", "Kode lewat WA nggak jalan", note, true, "/sistem?bagian=wa")
		}
		if note, err = d.chatTodo(); err != nil {
			return nil, err
		}
		if note != "" {
			add("obrolan", "Jawaban AI di WA berhenti", note, true, "/sistem?bagian=obrolan")
		}
	}
	if see("tiket") {
		n, err := d.CountQuestions(d.ctx)
		if err != nil {
			return nil, err
		}
		if n.Waiting > 0 {
			add("tanya-wa", "Ada yang nunggu dibalas di WA", fmt.Sprintf("%d orang minta dibalas tim", n.Waiting), true, "/tiket?bagian=wa")
		}
	}
	if see("usaha") && d.special("data_usaha") {
		rows, err := d.OpenHelps(d.ctx)
		if err != nil {
			return nil, err
		}
		for _, x := range rows {
			note := "Nunggu disetujui orang kedua"
			switch {
			case x.ReadyAt == nil && x.AskedBy == d.me.ID, x.ReadyAt != nil && x.ReadyAt.After(d.now):
				continue
			case x.ReadyAt != nil:
				note = "Kodenya udah boleh dibuat"
			}
			add(x.ID.String(), "Bantuan masuk "+names[x.AskedTenant], note, true, "/usaha/"+x.AskedTenant.String()+"?bagian=pemilik")
		}
	}
	if see("tiket") {
		tickets, err := d.tickets(nil)
		if err != nil {
			return nil, err
		}
		for _, t := range tickets {
			if t.Status == "baru" || t.Status == "proses" {
				add(t.ID.String(), t.Title, names[*t.Tenant]+", "+map[string]string{"baru": "belum dibalas", "proses": "lagi ditangani"}[t.Status], t.Level == "penting", "/tiket?buka="+t.ID.String())
			}
		}
	}
	if see("tagihan") {
		invoices, err := d.invoices(nil)
		if err != nil {
			return nil, err
		}
		month := d.now.In(jakarta).Format("2006-01")
		for _, t := range invoices {
			if t.Paid != nil && t.earned.In(jakarta).Format("2006-01") == month {
				out.Month += t.Income
			}
			id, link := t.ID, "/tagihan?buka="+t.ID
			if t.Held != nil {
				add("h"+id, "Uang "+names[t.Tenant]+" masuk tapi belum kepasang", t.Number+". "+*t.Held, true, link)
			}
			if t.Return != nil && t.Return.Status == "proses" {
				add("b"+id, "Uang balik "+names[t.Tenant]+" belum dikirim", t.Number+", "+(-t.Total).Text(), true, link)
			}
			if t.Extra > 0 {
				add("d"+id, names[t.Tenant]+" bayar dua kali", t.Number+", balikin "+t.Extra.Text(), true, link)
			}
			if t.Status != "belum" {
				continue
			}
			out.Unpaid += t.Total
			if t.Provider != nil && t.Provider.Status == "ditinjau" {
				add("m"+id, "Pembayaran "+names[t.Tenant]+" ditahan "+t.Provider.Name, t.Number, true, link)
			} else if t.Due < d.today() {
				add(id, "Tagihan "+names[t.Tenant]+" lewat jatuh tempo", t.Number, false, link)
			}
		}
	}
	if see("tagihan") {
		backs, err := d.backs(nil)
		if err != nil {
			return nil, err
		}
		for _, x := range backs {
			if note, ok := map[string]string{"diajukan": "belum dicek", "dicek": "lagi dicek", "kedua": "nunggu orang kedua"}[x.Status]; ok {
				if x.Late {
					note += ", lewat dari janji"
				}
				add("u"+x.ID.String(), x.TenantName+" minta uang balik", x.Number+", "+note, x.Late || x.Status != "dicek", "/tagihan?bagian=balik&buka="+x.ID.String())
			}
		}
		pays, err := d.payouts()
		if err != nil {
			return nil, err
		}
		for _, x := range pays.Rows {
			if note, ok := map[string]string{"diminta": "belum disetujui", "disetujui": "belum dikirim"}[x.Status]; ok {
				add("c"+x.ID.String(), x.TenantName+" mau cairin Saldo", x.Amount.Text()+", "+note, true, "/tagihan?bagian=pencairan&buka="+x.ID.String())
			}
		}
		if pays.Held > 0 && pays.Held >= pays.Warn {
			add("saldo", "Total Saldo pelanggan udah "+pays.Held.Text(), "Tanyain dulu izinnya ke orang hukum sebelum nambah", true, "/tagihan?bagian=pencairan")
		}
	}
	if see("paket") {
		offers, err := d.offers()
		if err != nil {
			return nil, err
		}
		for _, x := range offers {
			link := "/paket?bagian=khusus&buka=" + x.ID.String()
			if x.Status == "baru" {
				add("k"+x.ID.String(), names[x.Tenant]+" minta modul khusus", "Nunggu tawaran", true, link)
			} else if x.Status == "dibuat" {
				late := x.Due != nil && string(*x.Due) < d.today()
				add("k"+x.ID.String(), "Modul "+x.Name+map[bool]string{true: " lewat tanggal jadi", false: " lagi dibikin"}[late], names[x.Tenant], late, link)
			}
		}
		queue, err := d.ListQueue(d.ctx)
		if err != nil {
			return nil, err
		}
		if slices.ContainsFunc(queue, func(q dbgen.BackofficeQueue) bool { return q.Waits == "setuju" && q.MemberID != d.me.ID }) {
			add("antre", "Ada perubahan harga nunggu kamu setujui", "Persetujuan", true, "/catatan?bagian=menunggu")
		}
	}
	if see("jenis") {
		rows, err := d.requests()
		if err != nil {
			return nil, err
		}
		for _, x := range rows {
			if x.Status == "baru" {
				add(x.ID.String(), x.Business+" minta jenis usaha baru", "Pengajuan", false, "/jenis?bagian=pengajuan")
			}
		}
	}
	if see("usaha") {
		rows, err := d.shops(nil)
		if err != nil {
			return nil, err
		}
		for _, x := range rows {
			if x.Status == "menunggu" {
				add("toko-"+x.ID.String(), "Toko online "+x.Business+" nunggu dicek", "Belum tampil ke pembeli", true, "/usaha?bagian=toko&buka="+x.ID.String())
			} else if string(x.Reports) != "[]" {
				add("lapor-"+x.ID.String(), "Toko online "+x.Business+" dilaporin", "Laporan pembeli", true, "/usaha?bagian=toko&buka="+x.ID.String())
			}
		}
	}
	if see("perangkat") {
		orders, err := d.orders(nil)
		if err != nil {
			return nil, err
		}
		for _, x := range orders {
			id, link := x.ID.String(), "/perangkat?buka="+x.ID.String()
			switch x.Status {
			case "diminta":
				add(id, names[x.Tenant]+" pesan perangkat", "Nunggu harga dan ongkir", true, link)
			case "dibayar":
				add(id, "Pesanan "+x.Number+" nunggu dibeli atau disiapin", names[x.Tenant], true, link)
			case "dibeli":
				if x.Arrives != nil && string(*x.Arrives) < d.today() {
					add(id, "Barang pesanan "+x.Number+" harusnya udah datang", names[x.Tenant]+", dari "+x.Supplier, true, link)
				}
			case "disiapkan":
				add(id, "Pesanan "+x.Number+" nunggu dikirim", names[x.Tenant], false, link)
			}
			for _, k := range x.Claims {
				switch {
				case k.Status == "dicek":
					add(k.ID.String(), "Laporan rusak "+x.Number, k.Problem, true, link)
				case k.Status == "kirim" && k.OutCode != "":
					add(k.ID.String(), "Barang rusak "+x.Number+" dikirim balik", k.OutBy+", "+k.OutCode, false, link)
				}
			}
		}
	}
	if see("usaha") {
		for _, s := range all {
			out.Counts[s.Status]++
			id := s.ID.String()
			if s.Status != "terhapus" && int(s.Staff) > s.Quota.Staff {
				add("j"+id, s.Profile.Name+" lewat jatah", fmt.Sprintf("%d karyawan aktif, jatahnya %d", s.Staff, s.Quota.Staff), false, "/usaha/"+id)
			} else if s.Status != "terhapus" && int(s.Outlets) > s.Quota.Outlets {
				add("j"+id, s.Profile.Name+" lewat jatah", fmt.Sprintf("%d cabang, jatahnya %d", s.Outlets, s.Quota.Outlets), false, "/usaha/"+id)
			}
			if s.Status == "coba" && s.EndAt.Sub(d.now) < 3*day {
				add(id, "Masa coba "+s.Profile.Name+" hampir habis", s.Profile.Owner, false, "/usaha/"+id)
			}
		}
		watch, err := d.watch(all)
		if err != nil {
			return nil, err
		}
		addons, err := d.addons()
		if err != nil {
			return nil, err
		}
		name := func(sku string) string {
			if i := slices.IndexFunc(addons, func(a Addon) bool { return a.ID == sku }); i >= 0 {
				return addons[i].Name
			}
			return sku
		}
		for _, x := range watch.Owned {
			if x.Status == "aktif" && x.Until != nil && x.Until.Sub(d.now) < d.set.Days("ingat_hari") {
				add(x.ID.String(), name(x.Addon)+" di "+x.TenantName+" hampir habis", "Fitur tambahan", false, "/usaha/"+x.Tenant.String()+"?bagian=tambahan")
			}
		}
		for _, w := range watch.Wallets {
			if !w.Frozen && int(w.Balance) < d.set.Int("kuota_tipis") {
				add(w.Tenant.String()+w.Addon, fmt.Sprintf("Kuota %s %s tinggal %d", name(w.Addon), w.TenantName, w.Balance), "Kuota tipis", false, "/usaha/"+w.Tenant.String()+"?bagian=tambahan")
			}
		}
	}
	slices.SortStableFunc(out.Todos, func(a, b Todo) int {
		if a.Important == b.Important {
			return 0
		}
		if a.Important {
			return -1
		}
		return 1
	})
	if see("catatan") {
		if out.Latest, err = d.entries(6); err != nil {
			return nil, err
		}
	}
	return out, nil
}

func (d *Desk) entries(limit int32) ([]Entry, error) {
	rows, err := d.ListLog(d.ctx, limit)
	if err != nil {
		return nil, err
	}
	raw := func(b []byte) any {
		if len(b) == 0 {
			return nil
		}
		return json.RawMessage(b)
	}
	out := make([]Entry, 0, len(rows))
	for _, r := range rows {
		out = append(out, Entry{ID: r.ID, At: r.At, By: r.MemberName, Menu: r.Menu, Collection: r.Collection, Item: r.Item, Action: r.Action, Text: r.Body, Reason: r.Reason, Before: raw(r.Before), After: raw(r.After), CanUndo: r.CanUndo})
	}
	return out, nil
}

// opened mencatat bahwa data satu usaha dibuka tim. Cukup sekali per jam per orang, supaya catatannya tetap enak dibaca.
func (d *Desk) opened(id uuid.UUID) (dbgen.TeamTenantsRow, error) {
	b, err := d.business(id)
	if err != nil {
		return b, err
	}
	if b.OwnerID == uuid.Nil {
		return b, forbid("Pemilik usahanya belum ada.")
	}
	if b.StoppedAt != nil || b.RemovedAt != nil {
		return b, forbid("Usahanya lagi dihentikan. Aktifin dulu kalau mau buka datanya.")
	}
	item := id.String()
	last, err := d.LastOpened(d.ctx, dbgen.LastOpenedParams{MemberID: &d.me.ID, Item: item})
	if err != nil {
		return b, err
	}
	if last {
		return b, nil
	}
	if _, err = d.log(line{menu: "usaha", item: item, action: "buka", text: "Buka data " + b.Name}); err != nil {
		return b, err
	}
	return b, d.audit(id, b.BusinessID, "team.open", b.BusinessID, map[string]any{"name": b.Name})
}
