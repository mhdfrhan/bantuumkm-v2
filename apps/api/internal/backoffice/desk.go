// Package backoffice adalah server admin tim BantuUMKM. Jalannya terpisah dari server pelanggan: akun, sesi, izin, dan akun databasenya sendiri.
package backoffice

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/ai"
	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/db"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/limit"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/platform/vault"
	"bantuumkm/api/internal/settings"
	"bantuumkm/api/internal/whatsapp"
)

// Refusal adalah jawaban gagal dalam bentuk Galat di contracts/data-tampilan.ts.
type Refusal struct {
	Status        int
	Code, Message string
	Fields        map[string]string
}

func (r *Refusal) Error() string { return r.Code + ": " + r.Message }

func refuse(code, message string) error {
	status := map[string]int{"belum_masuk": 401, "terkunci": 401, "perlu_kode": 403, "tidak_diizinkan": 403, "dilarang": 403, "tidak_ada": 404, "sudah_berubah": 409, "terlalu_sering": 429}[code]
	if status == 0 {
		status = http.StatusUnprocessableEntity
	}
	return &Refusal{Status: status, Code: code, Message: message}
}

func forbid(message string) error { return refuse("dilarang", message) }

func wrong(field, message string) error { return wrongs(map[string]string{field: message}) }

// wrongs mengembalikan nil kalau semua isiannya benar. Pesan utamanya isian pertama menurut abjad, supaya selalu sama.
func wrongs(fields map[string]string) error {
	if len(fields) == 0 {
		return nil
	}
	first := ""
	for k := range fields {
		if first == "" || k < first {
			first = k
		}
	}
	return &Refusal{Status: 422, Code: "isian_salah", Message: fields[first], Fields: fields}
}

var (
	noAccess = refuse("tidak_diizinkan", "Peranmu belum boleh ngelakuin ini.")
	noThing  = refuse("tidak_ada", "Datanya udah nggak ada. Muat ulang halamannya ya.")
	needCode = refuse("perlu_kode", "Isi kode dari aplikasi autentikatormu.")
	signedNo = refuse("belum_masuk", "Masuk dulu ya.")
	lockedNo = refuse("terkunci", "Layarnya kekunci. Isi kodemu buat lanjut.")
)

// screenFields menerjemahkan nama isian mesin uang ke nama isian di layar admin.
var screenFields = map[string]string{"tenant": "usaha_id", "due": "jatuh_tempo", "days": "hari", "addon": "tambahan", "count": "jumlah", "amount": "jumlah", "plan": "paket", "outlets": "cabang", "months": "paket", "kind": "jenis", "phone": "nomor_wa", "business": "nama", "display_name": "pemilik"}

// Penolakan mesin uang ditulis buat pemilik usaha. Yang membacanya di sini orang tim.
var teamWords = strings.NewReplacer("kamu punya", "usaha ini punya", "Sisa paketmu", "Sisa paketnya", "Hubungi kami lewat menu Bantuan, ya.", "Tunggu masa itu jalan, atau balikin uangnya dulu.")

func translate(err error) error {
	p := new(problem.Problem)
	switch {
	case err == nil:
		return nil
	case errors.Is(err, pgx.ErrNoRows):
		return noThing
	case !errors.As(err, &p):
		return err
	}
	if len(p.Fields) > 0 {
		out := map[string]string{}
		for k, v := range p.Fields {
			if n, ok := screenFields[k]; ok {
				k = n
			}
			out[k] = teamWords.Replace(v)
		}
		return wrongs(out)
	}
	if p == problem.Conflict {
		return refuse("sudah_berubah", "Datanya baru diubah orang lain. Muat ulang dulu.")
	}
	return forbid(teamWords.Replace(p.Message))
}

type Service struct {
	DB *db.DB
	// App memakai akun database pelanggan. Dipakai mendaftarkan usaha dan membantu di dalam ruang usahanya.
	App *db.DB
	Box *secret.Box
	Pay billing.Gateways
	Now func() time.Time
	// Vault kosong berarti tempat cadangannya belum disiapkan.
	Vault *vault.Vault
	// Outside kosong berarti cadangannya belum dikirim ke luar server.
	Outside *vault.Remote
	// Photos berarti foto disimpan di R2. Pemindahnya jalan di server pelanggan, di sini cuma dipantau.
	Photos bool
	// Push berarti kabar dikirim ke layar HP lewat Google. Pengirimnya juga di server pelanggan.
	Push bool
	// AI kosong berarti ringkasannya tidak ada. Memutuskan tetap bisa tanpa itu.
	AI *ai.Client
	// WA kosong berarti penghubung WA belum dipasang di server.
	WA *whatsapp.Client
	// Mail berarti pengirim emailnya terpasang.
	Mail bool
	// Post mengirim kabar ke tim kalau servernya bermasalah. Kosong berarti emailnya belum disambung.
	Post func(ctx context.Context, to, subject, text string) error
	// sums membatasi tiap pengajuan, supaya yang gagal terus tidak memakai AI tanpa batas.
	sums *limit.Limiter
	// asks membatasi tiap orang tim waktu mencoba jawaban AI.
	asks *limit.Limiter

	saving, tending, sending sync.Mutex
	// eyes cuma dipakai Alert, yang jalan satu per satu.
	eyes blind
}

// Desk adalah satu permintaan orang tim yang sudah terbukti siapa dan boleh apa. Hanya berlaku di dalam satu transaksi.
type Desk struct {
	*dbgen.Queries
	svc     *Service
	ctx     context.Context
	tx      pgx.Tx
	me      dbgen.BackofficeMember
	role    Role
	coded   bool
	now     time.Time
	request string
	edits   []settings.Edit
	set     *settings.Snapshot
	// dirty berarti ada isi yang berubah, jadi pengaturan di ingatan dipasang ulang setelah tersimpan.
	dirty bool
	after []func(context.Context)
}

var levels = map[string]int{"lihat": 1, "ubah": 2, "atur": 3}

func enough(have, need string) bool { return levels[have] > 0 && levels[have] >= levels[need] }

// can menjawab hak satu menu, atau salah satu dari beberapa menu yang dipisah garis tegak.
func (r Role) can(menus, need string) bool {
	return slices.ContainsFunc(strings.Split(menus, "|"), func(m string) bool { return enough(r.Rights[m], need) })
}
func (d *Desk) can(menus, need string) bool { return d.role.can(menus, need) }
func (d *Desk) special(k string) bool       { return slices.Contains(d.role.Specials, k) }

// mayGive: tidak ada yang bisa memberi akses melebihi miliknya.
func mayGive(from, to Role) bool {
	if from.ID == Main {
		return true
	}
	if to.ID == Main {
		return false
	}
	for m, h := range to.Rights {
		if !enough(from.Rights[m], h) {
			return false
		}
	}
	return !slices.ContainsFunc(to.Specials, func(k string) bool { return !slices.Contains(from.Specials, k) })
}

// Main adalah peran Admin Utama. Selalu ada dan tidak bisa diubah.
const Main = "utama"

func edits(rows []dbgen.LoadEditsRow) []settings.Edit {
	out := make([]settings.Edit, 0, len(rows))
	for _, r := range rows {
		out = append(out, settings.Edit{Collection: r.Collection, ID: r.ID, Body: r.Body, Deleted: r.Deleted})
	}
	return out
}

func (d *Desk) reload() error {
	rows, err := d.LoadEdits(d.ctx)
	if err != nil {
		return err
	}
	d.edits = edits(rows)
	d.set = settings.Of(d.edits)
	return nil
}

func (d *Desk) findRole(id string) (Role, bool) {
	for _, r := range settings.Items[Role](d.set, "peran") {
		if r.ID == id {
			return r, true
		}
	}
	return Role{}, false
}

func cut(s string, n int) string {
	s = strings.TrimSpace(s)
	if r := []rune(s); len(r) > n {
		return strings.TrimSpace(string(r[:n]))
	}
	return s
}

// line adalah satu catatan tim. Cuma ditambah, tidak pernah diubah.
type line struct {
	menu, collection, item, action, text, reason string
	before, after                                any
	undo                                         bool
}

func pointer(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func (d *Desk) log(l line) (uuid.UUID, error) {
	p := dbgen.InsertLogParams{MemberID: &d.me.ID, MemberName: d.me.Name, Menu: l.menu, Action: l.action, Body: cut(l.text, 200), Reason: cut(l.reason, 200), CanUndo: l.undo, RequestID: d.request, Collection: pointer(l.collection), Item: pointer(l.item)}
	var err error
	if l.before != nil {
		if p.Before, err = json.Marshal(l.before); err != nil {
			return uuid.Nil, err
		}
	}
	if l.after != nil {
		if p.After, err = json.Marshal(l.after); err != nil {
			return uuid.Nil, err
		}
	}
	return d.InsertLog(d.ctx, p)
}

// team memasang nama orangnya ke catatan aktivitas usaha yang sedang dibantu.
func (d *Desk) team(tenant uuid.UUID) error {
	return d.SetTeam(d.ctx, dbgen.SetTeamParams{Name: d.me.Name, TenantID: tenant.String()})
}

// audit menulis ke aktivitas milik usahanya, jadi pemiliknya bisa melihat apa yang dilakukan tim.
func (d *Desk) audit(tenant, business uuid.UUID, action string, object uuid.UUID, after map[string]any) error {
	if err := d.team(tenant); err != nil {
		return err
	}
	raw, err := json.Marshal(map[string]any{"before": nil, "after": after})
	if err != nil {
		return err
	}
	return d.InsertAudit(d.ctx, dbgen.InsertAuditParams{TenantID: tenant, BusinessID: &business, Action: action, ObjectID: object, Changes: raw, RequestID: d.request})
}

func (s *Service) billing() billing.Service {
	return billing.Service{DB: s.DB, Pay: s.Pay, HardwareNote: hardwareNote, Box: s.Box}
}

func (d *Desk) money() billing.Team {
	return billing.Team{Service: d.svc.billing(), Tx: d.tx, Q: d.Queries, Name: d.me.Name, RequestID: d.request}
}

// args adalah isi permintaan: satu larik JSON, urutannya sama dengan parameter di LayananAdmin.
type args struct {
	raw []json.RawMessage
	err error
}

var badArgs = &Refusal{Status: http.StatusBadRequest, Code: "isian_salah", Message: "Permintaannya kurang lengkap. Muat ulang, lalu coba lagi."}

func (a *args) into(i int, v any) {
	if i < len(a.raw) && string(a.raw[i]) != "null" {
		if err := json.Unmarshal(a.raw[i], v); err != nil {
			a.err = badArgs
		}
	}
}
func (a *args) text(i int) (s string) { a.into(i, &s); return s }
func (a *args) flag(i int) (b bool)   { a.into(i, &b); return b }

// rupiah kosong berarti tidak diisi, dan jawabannya nol.
func (a *args) rupiah(i int, field string) (n money.Rupiah) {
	s := a.text(i)
	if s == "" {
		return 0
	}
	n, err := money.ParseRupiah(s)
	if (err != nil || n < 1) && a.err == nil {
		a.err = wrong(field, "Isi pakai angka, tanpa titik atau koma.")
	}
	return n
}
func (a *args) number(i int) (n int) { a.into(i, &n); return n }

// id yang bukan nomor dijawab sama dengan yang tidak ada.
func (a *args) id(i int) uuid.UUID {
	id, err := uuid.Parse(a.text(i))
	if err != nil && a.err == nil {
		a.err = noThing
	}
	return id
}

func rupiahText(r money.Rupiah) string { return r.Text() }

func plural(n int64, text string) string {
	if n == 0 {
		return ""
	}
	return fmt.Sprintf("Masih dipakai %d %s.", n, text)
}
