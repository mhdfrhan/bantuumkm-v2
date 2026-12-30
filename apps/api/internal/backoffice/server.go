package backoffice

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/pulse"
	"bantuumkm/api/internal/settings"
)

/* Keadaan server */

type Point struct {
	At       time.Time `json:"waktu"`
	CPU      float64   `json:"cpu"`
	RAM      float64   `json:"ram"`
	Disk     float64   `json:"disk"`
	Requests int       `json:"permintaan"`
	Failed   int       `json:"gagal"`
	Slow     int       `json:"lambat"`
}

type Program struct {
	Name     string    `json:"nama"`
	At       time.Time `json:"waktu"`
	RAM      uint64    `json:"ram"`
	Requests int       `json:"permintaan"`
	Failed   int       `json:"gagal"`
	Slow     int       `json:"lambat"`
	Conns    int       `json:"sambungan"`
}

type Table struct {
	Name string `json:"nama"`
	Size int64  `json:"ukuran"`
	Rows int64  `json:"baris"`
}

type Database struct {
	Version string  `json:"versi"`
	Size    int64   `json:"ukuran"`
	Conns   int     `json:"sambungan"`
	Limit   int     `json:"batas"`
	Biggest []Table `json:"terbesar"`
}

type Health struct {
	At         time.Time  `json:"waktu"`
	Since      time.Time  `json:"nyala_sejak"`
	System     string     `json:"sistem"`
	Cores      int        `json:"inti"`
	CPU        *float64   `json:"cpu"`
	RAM        *pulse.Use `json:"ram"`
	Disk       *pulse.Use `json:"disk"`
	Database   Database   `json:"database"`
	Programs   []Program  `json:"program"`
	History    []Point    `json:"riwayat"`
	Mail       int64      `json:"surat_antre"`
	OldestMail *time.Time `json:"surat_tertua"`
	LastBackup *time.Time `json:"cadangan_terakhir"`
	// Outside kosong berarti tempat di luar servernya belum dipasang.
	Outside *OutsideState `json:"cadangan_luar"`
	// Photos kosong berarti foto masih disimpan di database.
	Photos *PhotoState `json:"foto_luar"`
	Push   *PushState  `json:"kabar_hp"`
	// Alerts berarti tim dikabari lewat email kalau servernya bermasalah.
	Alerts bool `json:"kabar_tim"`
}

type OutsideState struct {
	Last    *time.Time `json:"terakhir"`
	Problem string     `json:"masalah"`
}

// PushState cuma jumlah. Kabarnya buat siapa dan isinya apa tidak bisa dibaca tim.
type PushState struct {
	Waiting int64 `json:"menunggu"`
	Stuck   int64 `json:"macet"`
	Sent    int64 `json:"terkirim"`
}

func (d *Desk) pushState() (*PushState, error) {
	if !d.svc.Push {
		return nil, nil
	}
	x, err := d.PushTally(d.ctx)
	return &PushState{x.Waiting, x.Stuck, x.Sent}, err
}

type PhotoState struct {
	Waiting int64 `json:"menunggu"`
	// Stuck adalah berkas yang harusnya sudah dihapus tapi belum.
	Stuck   int64  `json:"macet"`
	Problem string `json:"masalah"`
}

// photoLate. Foto yang belum pindah selama ini berarti ada yang salah. Fotonya sendiri tetap aman di database.
const photoLate = time.Hour

// photoState cuma menyebut masalah yang sudah lama, supaya R2 yang berkedip sebentar tidak membuat orang panik.
func (d *Desk) photoState() (*PhotoState, error) {
	if !d.svc.Photos {
		return nil, nil
	}
	x, err := d.PhotoTally(d.ctx)
	if err != nil {
		return nil, err
	}
	out := &PhotoState{Waiting: x.Waiting, Stuck: x.Stuck}
	if x.Stuck > 0 || (x.Waiting > 0 && d.now.Sub(x.Oldest) > photoLate) {
		if out.Problem = x.Problem; out.Problem == "" {
			out.Problem = "Pemindahnya belum jalan"
		}
	}
	return out, nil
}

// outsideState membaca dari daftar yang sama dengan layarnya, yang terbaru dulu.
func outsideState(rows []dbgen.BackofficeBackup) *OutsideState {
	out := &OutsideState{}
	for i, b := range rows {
		if i == 0 || out.Problem == "" {
			out.Problem = b.OutsideProblem
		}
		if b.OutsideAt != nil {
			// Yang diukur umur isinya, bukan kapan dikirim. Cadangan lama yang baru sampai tetap cadangan lama.
			out.Last = &b.StartedAt
			break
		}
	}
	return out
}

const step = 15 * time.Minute

func share(u *pulse.Use) float64 {
	if u == nil || u.Total == 0 {
		return 0
	}
	return math.Round(float64(u.Used)/float64(u.Total)*1000) / 10
}

func (d *Desk) health() (any, error) {
	out := Health{At: d.now, Alerts: d.svc.Post != nil, Programs: []Program{}, History: []Point{}, Database: Database{Biggest: []Table{}}}
	rows, err := d.ListSamples(d.ctx)
	if err != nil {
		return nil, err
	}
	type sum struct {
		Point
		n int
	}
	points := []sum{}
	var last pulse.Sample
	for _, r := range rows {
		var s pulse.Sample
		if err = json.Unmarshal(r.Data, &s); err != nil {
			return nil, err
		}
		at := r.At.Truncate(step)
		if len(points) == 0 || !points[len(points)-1].At.Equal(at) {
			points = append(points, sum{Point: Point{At: at}})
		}
		p := &points[len(points)-1]
		if s.CPU != nil {
			p.CPU += *s.CPU
		}
		p.n, p.RAM, p.Disk = p.n+1, p.RAM+share(s.RAM), p.Disk+share(s.Disk)
		p.Requests, p.Failed, p.Slow = p.Requests+s.Requests, p.Failed+s.Failed, max(p.Slow, s.Slow)
		last = s
		if d.now.Sub(r.At) > 3*time.Minute {
			continue
		}
		x := Program{r.Server, r.At, s.Own, s.Requests, s.Failed, s.Slow, s.Conns}
		if i := slices.IndexFunc(out.Programs, func(p Program) bool { return p.Name == x.Name }); i >= 0 {
			out.Programs[i] = x
		} else {
			out.Programs = append(out.Programs, x)
		}
	}
	for _, p := range points {
		for _, x := range []*float64{&p.CPU, &p.RAM, &p.Disk} {
			*x = math.Round(*x/float64(p.n)*10) / 10
		}
		out.History = append(out.History, p.Point)
	}
	out.Since, out.System, out.Cores, out.CPU, out.RAM, out.Disk = last.Since, last.System, last.Cores, last.CPU, last.RAM, last.Disk
	b := &out.Database
	facts, err := d.DatabaseFacts(d.ctx)
	if err != nil {
		return nil, err
	}
	b.Version, b.Size, b.Conns, b.Limit = facts.Version, facts.Size, int(facts.Conns), int(facts.ConnLimit)
	big, err := d.DatabaseTables(d.ctx)
	if err != nil {
		return nil, err
	}
	b.Biggest = []Table{}
	for _, t := range big {
		b.Biggest = append(b.Biggest, Table{t.Name, t.Size, t.RowCount})
	}
	mail, err := d.WaitingMail(d.ctx)
	if err != nil {
		return nil, err
	}
	if out.Mail = mail.Waiting; mail.Waiting > 0 {
		out.OldestMail = &mail.Oldest
	}
	backups, err := d.ListBackups(d.ctx)
	for _, x := range backups {
		if x.Status == "jadi" {
			out.LastBackup = x.FinishedAt
			break
		}
	}
	if err != nil {
		return nil, err
	}
	if d.svc.Outside != nil {
		out.Outside = outsideState(backups)
	}
	if out.Photos, err = d.photoState(); err != nil {
		return nil, err
	}
	out.Push, err = d.pushState()
	return out, err
}

/* Cadangan data */

type Backup struct {
	ID       uuid.UUID  `json:"id"`
	Started  time.Time  `json:"mulai"`
	Finished *time.Time `json:"selesai"`
	Status   string     `json:"status"`
	Bytes    int64      `json:"ukuran"`
	Rows     int64      `json:"baris"`
	Tables   int32      `json:"tabel"`
	Digest   string     `json:"sidik"`
	Checked  *time.Time `json:"dicek"`
	Auto     bool       `json:"otomatis"`
	By       string     `json:"oleh"`
	Problem  string     `json:"masalah"`
	Outside  *time.Time `json:"luar"`
	Trouble  string     `json:"luar_masalah"`
}

func backup(b dbgen.BackofficeBackup) Backup {
	return Backup{b.ID, b.StartedAt, b.FinishedAt, b.Status, b.Bytes, b.Rows, b.Tables, b.Digest, b.CheckedAt, b.Auto, b.MemberName, b.Problem, b.OutsideAt, b.OutsideProblem}
}

func (d *Desk) backups() (any, error) {
	rows, err := d.ListBackups(d.ctx)
	out := make([]Backup, 0, len(rows))
	for _, b := range rows {
		out = append(out, backup(b))
	}
	return out, err
}

const (
	backupTime = 2 * time.Hour
	// Permintaan dari layar menunggu sebentar. Yang lebih lama tetap jalan di belakang, dan layarnya memeriksa lagi.
	backupPatience = 6 * time.Second
)

var noVault = forbid("Tempat cadangannya belum disiapin di server.")

// start memulai satu cadangan di belakang. Dua cadangan tidak pernah jalan bersamaan.
func (s *Service) start(ctx context.Context, auto bool, by string) (uuid.UUID, chan struct{}, error) {
	if s.Vault == nil {
		return uuid.Nil, nil, noVault
	}
	if !s.saving.TryLock() {
		return uuid.Nil, nil, forbid("Masih ada cadangan yang jalan. Tunggu sampai selesai ya.")
	}
	var row dbgen.BackofficeBackup
	if err := s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) (err error) {
		row, err = q.InsertBackup(ctx, dbgen.InsertBackupParams{Auto: auto, MemberName: by})
		return err
	}); err != nil {
		s.saving.Unlock()
		return uuid.Nil, nil, err
	}
	done := make(chan struct{})
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), backupTime)
	go func() {
		defer close(done)
		defer s.saving.Unlock()
		defer cancel()
		name := fmt.Sprintf("bantu-%s-%s.btb", row.StartedAt.UTC().Format("20060102-150405"), row.ID.String()[:8])
		r, err := s.Vault.Save(ctx, name)
		p := dbgen.FinishBackupParams{ID: row.ID, Status: "jadi", File: name, Bytes: r.Bytes, Rows: r.Rows, Tables: int32(r.Tables), Digest: r.Digest}
		if err != nil {
			slog.ErrorContext(ctx, "cadangan gagal", "error", err)
			p.Status, p.File, p.Problem = "gagal", "", cut(err.Error(), 200)
		}
		if err = s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error { return q.FinishBackup(ctx, p) }); err != nil {
			slog.ErrorContext(ctx, "hasil cadangan tidak tercatat", "error", err)
		}
	}()
	return row.ID, done, nil
}

func (s *Service) findBackup(ctx context.Context, id uuid.UUID) (b dbgen.BackofficeBackup, err error) {
	err = s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) (err error) { b, err = q.FindBackup(ctx, id); return err })
	return b, translate(err)
}

func (s *Service) makeBackup(ctx context.Context, v *Visit, c call) (any, error) {
	var by string
	if err := s.enter(ctx, v, rule{}, func(d *Desk, _ bool) error { by = d.me.Name; return c.allowed(d) }); err != nil {
		return nil, err
	}
	id, done, err := s.start(ctx, false, by)
	if err != nil {
		return nil, err
	}
	if err = s.enter(ctx, v, rule{write: true}, func(d *Desk, _ bool) error {
		_, err := d.log(line{menu: "kesehatan", item: id.String(), action: "tambah", text: "Bikin cadangan data"})
		return err
	}); err != nil {
		return nil, err
	}
	wait(ctx, done)
	b, err := s.findBackup(ctx, id)
	return backup(b), err
}

func wait(ctx context.Context, done chan struct{}) {
	select {
	case <-done:
	case <-time.After(backupPatience):
	case <-ctx.Done():
	}
}

func (s *Service) checkBackup(ctx context.Context, v *Visit, c call, id uuid.UUID) (any, error) {
	if err := s.enter(ctx, v, rule{}, func(d *Desk, _ bool) error { return c.allowed(d) }); err != nil {
		return nil, err
	}
	b, err := s.findBackup(ctx, id)
	if err != nil {
		return nil, err
	}
	if b.Status != "jadi" {
		return nil, forbid("Yang bisa dicek cuma cadangan yang udah jadi.")
	}
	if s.Vault == nil {
		return nil, noVault
	}
	if !s.saving.TryLock() {
		return nil, forbid("Masih ada cadangan yang jalan. Tunggu sampai selesai ya.")
	}
	done := make(chan struct{})
	back, cancel := context.WithTimeout(context.WithoutCancel(ctx), backupTime)
	go func() {
		defer close(done)
		defer s.saving.Unlock()
		defer cancel()
		r, err := s.Vault.Check(b.File)
		problem := ""
		if err != nil {
			problem = err.Error()
		} else if r.Digest != b.Digest || r.Rows != b.Rows || int32(r.Tables) != b.Tables {
			problem = "Isinya beda dari waktu dibuat."
		}
		if err = s.DB.Team(back, func(_ pgx.Tx, q *dbgen.Queries) error {
			return q.BackupChecked(back, dbgen.BackupCheckedParams{ID: id, Problem: cut(problem, 200)})
		}); err != nil {
			slog.ErrorContext(back, "hasil pemeriksaan cadangan tidak tercatat", "error", err)
		}
	}()
	wait(ctx, done)
	b, err = s.findBackup(ctx, id)
	return backup(b), err
}

// dropOld membuang cadangan yang lewat masa simpannya. Tiga yang terakhir jadi tidak pernah dibuang, jadi pengaturan yang salah tidak menghabiskan semuanya.
func (s *Service) dropOld(ctx context.Context, days time.Duration) (dropped int64, err error) {
	if s.Vault == nil {
		return 0, nil
	}
	var rows []dbgen.BackofficeBackup
	if err = s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) (err error) { rows, err = q.ListBackups(ctx); return err }); err != nil {
		return 0, err
	}
	good := 0
	for _, b := range rows {
		if b.Status != "jadi" {
			continue
		}
		if good++; good <= 3 || s.Now().Sub(b.StartedAt) < days {
			continue
		}
		if err = s.Vault.Drop(b.File); err != nil {
			return dropped, err
		}
		if err = s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error { return q.BackupDropped(ctx, b.ID) }); err != nil {
			return dropped, err
		}
		dropped++
	}
	return dropped, nil
}

// sendOutside mengirim cadangan terbaru yang belum ada di luar server. Yang gagal dicoba lagi setengah jam kemudian.
// Jalan di belakang, supaya kiriman yang lambat tidak menahan jadwal yang lain.
func (s *Service) sendOutside(ctx context.Context, rows []dbgen.BackofficeBackup) {
	if s.Vault == nil || s.Outside == nil {
		return
	}
	i := slices.IndexFunc(rows, func(b dbgen.BackofficeBackup) bool { return b.Status == "jadi" })
	if i < 0 {
		return
	}
	b := rows[i]
	// Sekali terbukti sampai, tidak dikirim lagi.
	if b.OutsideAt != nil || (b.OutsideTriedAt != nil && s.Now().Sub(*b.OutsideTriedAt) < 30*time.Minute) || !s.sending.TryLock() {
		return
	}
	go func() {
		defer s.sending.Unlock()
		slow, cancel := context.WithTimeout(ctx, backupTime)
		defer cancel()
		problem := ""
		if err := s.Outside.Send(slow, s.Vault, b.File, b.Digest); err != nil {
			slog.ErrorContext(ctx, "cadangan belum sampai di luar server", "error", err)
			problem = cut(strings.ToUpper(err.Error()[:1])+err.Error()[1:], 200)
		}
		// Server yang sedang dimatikan bukan kegagalan. Sesudah menyala, kirimannya dicoba lagi.
		if ctx.Err() != nil {
			return
		}
		if err := s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error {
			return q.BackupOutside(ctx, dbgen.BackupOutsideParams{ID: b.ID, Problem: problem})
		}); err != nil {
			slog.ErrorContext(ctx, "hasil kiriman cadangan tidak tercatat", "error", err)
		}
	}()
}

const outsideMissing = "Cadangan belum disimpan di luar server"

// backupTodo memberi tahu di Beranda. Cadangan yang berhenti diam-diam baru terasa waktu datanya sudah hilang.
func (d *Desk) backupTodo() (text, note string, err error) {
	if d.svc.Vault == nil {
		return "Cadangan data belum disiapkan", "Kalau servernya rusak, semua datanya hilang", nil
	}
	rows, err := d.ListBackups(d.ctx)
	if err != nil {
		return "", "", err
	}
	limit := time.Duration(d.set.Int("alarm_cadangan")) * time.Hour
	i := slices.IndexFunc(rows, func(b dbgen.BackofficeBackup) bool { return b.Status == "jadi" })
	if i < 0 || d.now.Sub(rows[i].StartedAt) > limit {
		return "Cadangan data telat", "Belum ada yang baru sesuai jadwalnya", nil
	}
	if d.svc.Outside == nil {
		return outsideMissing, "Kalau servernya rusak, cadangannya ikut hilang", nil
	}
	if x := outsideState(rows); x.Last == nil || d.now.Sub(*x.Last) > limit {
		if x.Problem == "" {
			x.Problem = "Kirimannya belum sampai"
		}
		return "Cadangan belum sampai di luar server", x.Problem, nil
	}
	return "", "", nil
}

/* Perawatan */

type Swept struct {
	Name  string `json:"nama"`
	Count int64  `json:"jumlah"`
}

type Upkeep struct {
	ID     uuid.UUID       `json:"id"`
	At     time.Time       `json:"waktu"`
	Auto   bool            `json:"otomatis"`
	By     string          `json:"oleh"`
	Ms     int32           `json:"ms"`
	Result json.RawMessage `json:"hasil"`
}

func (d *Desk) upkeeps() (any, error) {
	rows, err := d.ListUpkeep(d.ctx)
	out := make([]Upkeep, 0, len(rows))
	for _, u := range rows {
		out = append(out, Upkeep{u.ID, u.At, u.Auto, u.MemberName, u.Ms, u.Result})
	}
	return out, err
}

var sweeps = []struct {
	name string
	run  func(*dbgen.Queries, context.Context) (int64, error)
}{
	{"Sesi pelanggan yang udah lama mati", (*dbgen.Queries).SweepSessions},
	{"Sesi aplikasi HP yang udah lama mati", (*dbgen.Queries).SweepAppSessions},
	{"Catatan percobaan masuk", (*dbgen.Queries).SweepAttempts},
	{"Kode yang kedaluwarsa", (*dbgen.Queries).SweepCodes},
	{"Pertanyaan WA yang lama", (*dbgen.Queries).SweepChat},
	{"Sesi tim yang udah mati", (*dbgen.Queries).SweepTeamSessions},
	{"Percobaan masuk admin", (*dbgen.Queries).SweepTeamAttempts},
	{"Catatan pantauan server", (*dbgen.Queries).SweepSamples},
	{"Gambar artikel yang nggak dipakai", (*dbgen.Queries).SweepImages},
	{"Foto absen yang lewat masanya", (*dbgen.Queries).SweepPhotos},
	{"Nomor kirim yang udah lama", (*dbgen.Queries).SweepKeys},
	{"Surat yang udah terkirim atau kedaluwarsa", (*dbgen.Queries).SweepMail},
	{"Pesan dari situs yang udah lama selesai", (*dbgen.Queries).SweepLetters},
	{"Catatan keamanan dan perawatan yang lewat 60 hari", (*dbgen.Queries).SweepTraces},
}

// maintain membersihkan yang sudah tidak berguna. Data usaha, uang, dan catatan tim tidak pernah disentuh.
func (s *Service) maintain(ctx context.Context, auto, shut bool, by string) (u Upkeep, err error) {
	if !s.tending.TryLock() {
		return u, forbid("Perawatannya lagi jalan. Tunggu sebentar ya.")
	}
	defer s.tending.Unlock()
	if shut {
		open, err := s.DB.Shut(ctx)
		if err != nil {
			return u, err
		}
		defer open()
		// Server pelanggan membaca pengaturan paling lambat selama ini, dan permintaan yang sudah masuk sempat selesai.
		select {
		case <-time.After(settings.Fresh + 5*time.Second):
		case <-ctx.Done():
			return u, ctx.Err()
		}
	}
	start, result := time.Now(), []Swept{}
	for _, w := range sweeps {
		var n int64
		if err = s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) (err error) { n, err = w.run(q, ctx); return err }); err != nil {
			return u, fmt.Errorf("%s: %w", w.name, err)
		}
		result = append(result, Swept{w.name, n})
	}
	old, err := s.dropOld(ctx, settings.Now().Days("cadangan_simpan"))
	if err != nil {
		return u, err
	}
	result = append(result, Swept{"Cadangan data yang lewat masa simpan", old})
	raw, err := json.Marshal(result)
	if err != nil {
		return u, err
	}
	err = s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error {
		r, err := q.InsertUpkeep(ctx, dbgen.InsertUpkeepParams{Auto: auto, MemberName: by, Ms: int32(time.Since(start).Milliseconds()), Result: raw})
		u = Upkeep{r.ID, r.At, r.Auto, r.MemberName, r.Ms, r.Result}
		return err
	})
	return u, err
}

func (s *Service) maintainNow(ctx context.Context, v *Visit, c call) (any, error) {
	var by string
	if err := s.enter(ctx, v, rule{write: true}, func(d *Desk, _ bool) error {
		if err := c.allowed(d); err != nil {
			return err
		}
		by = d.me.Name
		_, err := d.log(line{menu: "kesehatan", action: "ubah", text: "Jalanin perawatan server"})
		return err
	}); err != nil {
		return nil, err
	}
	return s.maintain(ctx, false, false, by)
}

/* Jadwal */

var days = []string{"minggu", "senin", "selasa", "rabu", "kamis", "jumat", "sabtu"}

// lastTurn adalah jadwal terakhir yang sudah lewat. Hari yang tidak dikenal berarti tiap hari.
func lastTurn(now time.Time, weekday string, hour int) time.Time {
	now = now.In(jakarta)
	t := time.Date(now.Year(), now.Month(), now.Day(), hour, 0, 0, 0, jakarta)
	want := slices.Index(days, weekday)
	for t.After(now) || (want >= 0 && int(t.Weekday()) != want) {
		t = t.AddDate(0, 0, -1)
	}
	return t
}

// Watch menjalankan semua yang terjadwal sampai ctx selesai: harga yang mulai berlaku, cadangan, dan perawatan.
func (s *Service) Watch(ctx context.Context) {
	if err := s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error { return q.StopBrokenBackups(ctx) }); err != nil {
		slog.ErrorContext(ctx, "cadangan yang terputus belum ditandai", "error", err)
	}
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	for {
		// Duluan dan terpisah, supaya jadwal yang gagal tidak ikut membungkam kabarnya.
		if err := s.Alert(ctx); err != nil && ctx.Err() == nil {
			slog.ErrorContext(ctx, "keadaan server belum terpantau", "error", err)
		}
		if err := s.tick(ctx); err != nil && ctx.Err() == nil {
			slog.ErrorContext(ctx, "jadwal server admin gagal", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

func (s *Service) tick(ctx context.Context) error {
	if err := errors.Join(s.installDue(ctx), s.QuietOrders(ctx), s.QuietOffers(ctx)); err != nil {
		return err
	}
	if err := errors.Join(s.syncWA(ctx, s.codeLine()), s.syncWA(ctx, s.chatLine())); err != nil {
		return err
	}
	set, now := settings.Now(), s.Now()
	var backups []dbgen.BackofficeBackup
	var kept dbgen.LastUpkeepRow
	if err := s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) (err error) {
		if backups, err = q.ListBackups(ctx); err != nil {
			return err
		}
		kept, err = q.LastUpkeep(ctx)
		return err
	}); err != nil {
		return err
	}
	s.sendOutside(ctx, backups)
	if s.Vault != nil && set.On("cadangan_auto") {
		turn, due := lastTurn(now, "", set.Int("cadangan_jam")), true
		for _, b := range backups {
			// Yang gagal dicoba lagi setengah jam kemudian, bukan besoknya.
			if (b.Auto && b.StartedAt.After(turn) && b.Status != "gagal") || now.Sub(b.StartedAt) < 30*time.Minute {
				due = false
			}
		}
		if due {
			if _, _, err := s.start(ctx, true, "Sistem"); err != nil {
				slog.WarnContext(ctx, "cadangan otomatis belum jalan", "error", err)
			}
		}
	}
	turn := lastTurn(now, set.Text("rawat_hari"), set.Int("rawat_jam"))
	// Yang kelewatan karena servernya mati cuma dikejar beberapa jam, supaya perawatan tidak tiba-tiba jalan di jam ramai.
	if set.On("rawat_auto") && now.Sub(turn) < 3*time.Hour && (!kept.Any || kept.At.Before(turn)) {
		_, err := s.maintain(ctx, true, set.On("rawat_tutup"), "Sistem")
		return err
	}
	return nil
}

// QuietOrders memajukan pesanan alat yang pemiliknya diam: dianggap sampai, lalu garansinya mulai.
func (s *Service) QuietOrders(ctx context.Context) error {
	for _, w := range []struct{ from, days string }{{"shipped", "alat_sampai_hari"}, {"received", "alat_garansi_hari"}} {
		var rows []dbgen.LateOrdersRow
		if err := s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) (err error) {
			rows, err = q.LateOrders(ctx, dbgen.LateOrdersParams{Status: w.from, Before: s.Now().Add(-settings.Now().Days(w.days))})
			return err
		}); err != nil {
			return err
		}
		for _, r := range rows {
			d := &Desk{svc: s, ctx: ctx, now: s.Now(), request: "jadwal", me: dbgen.BackofficeMember{Name: "Sistem"}}
			if err := s.DB.Team(ctx, func(tx pgx.Tx, q *dbgen.Queries) error {
				d.tx, d.Queries = tx, q
				if err := errors.Join(q.LockTeam(ctx), d.reload()); err != nil {
					return err
				}
				return d.quiet(r.ID, orderStatus[w.from])
			}); err != nil {
				return err
			}
		}
	}
	return nil
}

// QuietOffers memulai Paket Khusus yang masa cobanya lewat tanpa kabar.
func (s *Service) QuietOffers(ctx context.Context) error {
	var rows []dbgen.DueTrialsRow
	if err := s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) (err error) { rows, err = q.DueTrials(ctx, s.Now()); return err }); err != nil {
		return err
	}
	for _, r := range rows {
		d := &Desk{svc: s, ctx: ctx, now: s.Now(), request: "jadwal", me: dbgen.BackofficeMember{Name: "Sistem"}}
		if err := s.DB.Team(ctx, func(tx pgx.Tx, q *dbgen.Queries) error {
			d.tx, d.Queries = tx, q
			if err := errors.Join(q.LockTeam(ctx), d.reload()); err != nil {
				return err
			}
			return d.money().StartOffer(ctx, r.TenantID, r.TicketID)
		}); err != nil {
			return err
		}
	}
	return nil
}

// installDue memasang perubahan yang dijadwalkan. Satu per satu, jadi yang gagal tidak menahan yang lain.
func (s *Service) installDue(ctx context.Context) error {
	var list []dbgen.BackofficeQueue
	if err := s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) (err error) { list, err = q.ListQueue(ctx); return err }); err != nil {
		return err
	}
	slices.SortFunc(list, func(a, b dbgen.BackofficeQueue) int { return a.CreatedAt.Compare(b.CreatedAt) })
	for _, x := range list {
		if x.Waits != "waktu" || x.StartsAt == nil || x.StartsAt.After(s.Now()) {
			continue
		}
		d := &Desk{svc: s, ctx: ctx, now: s.Now(), request: "jadwal"}
		if err := s.DB.Team(ctx, func(tx pgx.Tx, q *dbgen.Queries) error {
			d.tx, d.Queries = tx, q
			if err := errors.Join(q.LockTeam(ctx), d.reload()); err != nil {
				return err
			}
			// Dibaca ulang sesudah antre, karena bisa saja baru dibatalkan.
			row, err := q.FindQueue(ctx, x.ID)
			if errors.Is(err, pgx.ErrNoRows) {
				return nil
			}
			if err != nil || row.Waits != "waktu" || row.StartsAt == nil || row.StartsAt.After(d.now) {
				return err
			}
			_, err = d.install(row)
			return err
		}); err != nil {
			return err
		}
		if d.dirty {
			settings.Use(d.edits)
		}
	}
	return nil
}
