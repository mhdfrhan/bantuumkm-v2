package backoffice

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/pulse"
)

/* Kabar ke tim waktu servernya bermasalah */

const (
	// Yang cuma sekejap tidak dikabarkan, dan yang baru reda sebentar belum dianggap beres.
	alertAfter = 5 * time.Minute
	alertCalm  = 10 * time.Minute
	alertAgain = 24 * time.Hour
	// alertBack menahan masalah yang hilang timbul.
	alertBack = 3 * time.Hour
	// Jatah emailnya dipakai bareng kode pelanggan, jadi kabar tim dibatasi walau semuanya kacau.
	alertGap    = 30 * time.Minute
	alertPerDay = 10
	// blindAfter kali berturut-turut databasenya tidak terbaca, sekitar lima menit.
	blindAfter = 5
	// pushMany. Satu dua HP yang bermasalah itu biasa, segini berarti jalurnya.
	pushMany = 5
)

// shopQueue bukan gangguan, cuma kerjaan yang menunggu tim. Suratnya tidak menyebut server bermasalah, dan tidak ada surat waktu sudah beres.
const shopQueue = "toko"

type trouble struct{ ID, Title, Note string }

// blind diingat di program, karena waktu databasenya mati tidak ada tempat lain buat mencatat.
type blind struct {
	misses int
	told   bool
	at     time.Time
	to     []string
	// rest menjarakkan percobaan waktu pengirim emailnya yang gagal.
	rest time.Time
}

// troubles membaca masalah yang sedang terjadi. Tulisannya tetap, tidak pernah memuat nama usaha atau isi pesan.
func (d *Desk) troubles() (out []trouble, err error) {
	add := func(id, title, note string) { out = append(out, trouble{id, title, cut(note, 300)}) }
	rows, err := d.ListSamples(d.ctx)
	if err != nil {
		return nil, err
	}
	var app time.Time
	var requests, failed, slow, seen int
	var ram, disk float64
	hot := 0
	for _, r := range rows {
		if r.Server == "api" {
			app = r.At
		}
		if d.now.Sub(r.At) > 10*time.Minute {
			continue
		}
		var s pulse.Sample
		if err = json.Unmarshal(r.Data, &s); err != nil {
			return nil, err
		}
		requests, failed = requests+s.Requests, failed+s.Failed
		if s.Requests >= 5 {
			seen++
			if s.Slow > d.set.Int("alarm_lambat") {
				slow++
			}
		}
		if s.RAM != nil {
			ram, hot = ram+share(s.RAM), hot+1
		}
		if s.Disk != nil {
			disk = share(s.Disk)
		}
	}
	// Yang belum pernah lapor juga dianggap berhenti, asal server admin ini sendiri sudah cukup lama jalan.
	if len(rows) > 0 && d.now.Sub(rows[0].At) > 5*time.Minute && d.now.Sub(app) > 5*time.Minute {
		add("program", "Server aplikasi berhenti", "Pelanggan kemungkinan nggak bisa masuk atau jualan.")
	}
	if disk >= 90 {
		add("disk", "Penyimpanan server hampir penuh", fmt.Sprintf("Udah kepakai %.0f persen. Kalau penuh, catatan baru nggak bisa disimpan.", disk))
	}
	if hot > 0 && ram/float64(hot) >= 90 {
		add("ram", "RAM server hampir habis", fmt.Sprintf("Rata-rata kepakai %.0f persen dalam 10 menit terakhir.", ram/float64(hot)))
	}
	if failed >= 5 && failed*20 >= requests {
		add("gagal", "Banyak permintaan gagal", fmt.Sprintf("%d dari %d permintaan gagal dalam 10 menit terakhir.", failed, requests))
	}
	if seen >= 5 && slow == seen {
		add("lambat", "Server lagi lambat", fmt.Sprintf("Jawabannya terus lewat %d milidetik.", d.set.Int("alarm_lambat")))
	}
	mail, err := d.WaitingMail(d.ctx)
	if err != nil {
		return nil, err
	}
	if mail.Waiting > 0 && d.now.Sub(mail.Oldest) > time.Duration(d.set.Int("alarm_antrean"))*time.Minute {
		add("surat", "Kode lewat email macet", fmt.Sprintf("%d surat belum terkirim.", mail.Waiting))
	}
	// Yang memang belum dipasang bukan gangguan. Itu cukup ditulis di Beranda.
	if d.svc.Vault != nil {
		text, note, err := d.backupTodo()
		if err != nil {
			return nil, err
		}
		if text != "" && text != outsideMissing {
			add("cadangan", text, note)
		}
	}
	pictures, err := d.photoState()
	if err != nil {
		return nil, err
	}
	if pictures != nil && pictures.Problem != "" {
		add("foto", "Foto belum beres dipindah ke R2", fmt.Sprintf("%d menunggu dipindah, %d belum terhapus di sana. %s.", pictures.Waiting, pictures.Stuck, strings.TrimSuffix(pictures.Problem, ".")))
	}
	phones, err := d.pushState()
	if err != nil {
		return nil, err
	}
	if phones != nil && phones.Stuck >= pushMany {
		add("notif", "Notifikasi HP nggak sampai", fmt.Sprintf("%d kabar gagal diantar lewat Google. Riwayatnya tetap ada di aplikasi.", phones.Stuck))
	}
	note, err := d.waTodo()
	if err != nil {
		return nil, err
	}
	if note != "" {
		add("wa", "Kode lewat WA nggak jalan", note)
	}
	if note, err = d.chatTodo(); err != nil {
		return nil, err
	}
	if note != "" {
		add("obrolan", "Jawaban AI di WA berhenti", note)
	}
	shops, err := d.CountWaitingStores(d.ctx)
	if err != nil {
		return nil, err
	}
	if shops > 0 {
		add(shopQueue, "Ada toko online yang nunggu dicek", fmt.Sprintf("%d toko belum tampil sebelum kamu setujui. Buka admin, menu Usaha, bagian Toko online.", shops))
	}
	return out, nil
}

// follow mencocokkan masalah yang sekarang ada dengan catatannya.
func follow(rows []dbgen.BackofficeAlert, now time.Time, found []trouble) []dbgen.BackofficeAlert {
	at, still := map[string]int{}, map[string]bool{}
	for i, r := range rows {
		at[r.ID] = i
	}
	for _, x := range found {
		still[x.ID] = true
		i, known := at[x.ID]
		if !known {
			rows = append(rows, dbgen.BackofficeAlert{ID: x.ID, Since: now, NextAt: now})
			i = len(rows) - 1
		}
		r := &rows[i]
		if r.ClearedAt != nil {
			// Yang kambuh sebelum sempat dikabari beres dianggap masalah yang sama.
			if !r.OwesEnd {
				r.Since, r.NextAt = now, now
				if r.ToldAt != nil && r.ToldAt.Add(alertBack).After(now) {
					r.NextAt = r.ToldAt.Add(alertBack)
				}
			}
			r.ClearedAt = nil
		}
		r.Title, r.Note = x.Title, x.Note
	}
	for i := range rows {
		if r := &rows[i]; r.ClearedAt == nil && !still[r.ID] {
			r.ClearedAt = &now
		}
	}
	return rows
}

// news memilih yang waktunya dikabarkan, sekaligus menandainya. Kosong berarti tidak ada yang perlu dikirim.
func news(rows []dbgen.BackofficeAlert, now time.Time) (subject, text string) {
	var bad, good []string
	first, queue := "", ""
	for i := range rows {
		r := &rows[i]
		switch {
		case r.ClearedAt == nil && now.Sub(r.Since) >= alertAfter && !now.Before(r.NextAt) && r.ID == shopQueue:
			queue = r.Title + "\n" + r.Note
			r.ToldAt, r.NextAt = &now, now.Add(alertAgain)
		case r.ClearedAt == nil && now.Sub(r.Since) >= alertAfter && !now.Before(r.NextAt):
			if first == "" {
				first = r.Title
			}
			bad = append(bad, r.Title+"\n"+r.Note)
			r.ToldAt, r.NextAt, r.OwesEnd = &now, now.Add(alertAgain), true
		case r.ClearedAt != nil && r.OwesEnd && now.Sub(*r.ClearedAt) >= alertCalm:
			good = append(good, r.Title)
			r.OwesEnd = false
		}
	}
	parts := []string{}
	if len(bad) > 0 {
		subject = "Server bermasalah: " + first
		parts = append(parts, "Ada yang perlu dilihat di server BantuUMKM.", strings.Join(bad, "\n\n"))
	}
	if len(good) > 0 {
		if subject == "" {
			subject = "Server udah normal lagi"
		}
		parts = append(parts, "Yang udah beres:\n"+strings.Join(good, "\n"))
	}
	if queue != "" {
		if subject == "" {
			return "Ada toko online yang nunggu dicek", queue + "\n\nKami nggak pernah minta kata sandi atau kode lewat email."
		}
		parts = append(parts, queue)
	}
	if subject == "" {
		return "", ""
	}
	return subject, strings.Join(append(parts, "Rinciannya ada di admin, menu Server. Kami nggak pernah minta kata sandi atau kode lewat email."), "\n\n")
}

// Alert dijalankan tiap menit. Suratnya ditandai terkirim dulu baru dikirim, jadi gangguan di tengahnya tidak bisa membanjiri kotak masuk.
func (s *Service) Alert(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, 50*time.Second)
	defer cancel()
	now := s.Now()
	var to []string
	var before []dbgen.BackofficeAlert
	var subject, text string
	letter := uuid.New()
	d := &Desk{svc: s, ctx: ctx, now: now}
	err := s.DB.Team(ctx, func(tx pgx.Tx, q *dbgen.Queries) error {
		d.tx, d.Queries = tx, q
		if err := d.reload(); err != nil {
			return err
		}
		found, err := d.troubles()
		if err != nil {
			return err
		}
		rows, err := q.ListAlerts(ctx)
		if err != nil {
			return err
		}
		if to, err = q.AlertReaders(ctx); err != nil {
			return err
		}
		rows = follow(rows, now, found)
		if s.Post != nil && len(to) > 0 && !now.Before(s.eyes.rest) {
			n, err := q.CountAlertLetters(ctx, dbgen.CountAlertLettersParams{Day: now.Add(-24 * time.Hour), Gap: now.Add(-alertGap)})
			if err != nil {
				return err
			}
			if n.Day < alertPerDay && !n.Just {
				before = append(before, rows...)
				if subject, text = news(rows, now); subject != "" {
					if err = q.InsertAlertLetter(ctx, dbgen.InsertAlertLetterParams{ID: letter, At: now}); err != nil {
						return err
					}
				}
			}
		}
		return errors.Join(saveAlerts(ctx, q, rows), q.SweepAlertLetters(ctx, now.Add(-30*24*time.Hour)))
	})
	if err != nil {
		return errors.Join(err, s.blinded(ctx, now))
	}
	if len(to) > 0 {
		s.eyes.to = to
	}
	s.eyes.misses = 0
	if s.eyes.told && s.Post != nil {
		s.eyes.told = false
		if err := s.post(ctx, s.eyes.to, "Database udah normal lagi", "Database BantuUMKM udah bisa dihubungi lagi.\n\nCek sebentar apa ada catatan pelanggan yang gagal masuk waktu itu."); err != nil {
			slog.WarnContext(ctx, "kabar ke tim belum terkirim", "error", err)
		}
	}
	if subject == "" {
		return nil
	}
	if err = s.post(ctx, to, subject, text); err == nil {
		return nil
	}
	// Belum sampai ke siapa pun, jadi dianggap belum pernah dikabarkan dan dicoba lagi sebentar.
	s.eyes.rest = now.Add(alertCalm)
	back, stop := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
	defer stop()
	return errors.Join(err, s.DB.Team(back, func(_ pgx.Tx, q *dbgen.Queries) error {
		return errors.Join(saveAlerts(back, q, before), q.DropAlertLetter(back, letter))
	}))
}

func saveAlerts(ctx context.Context, q *dbgen.Queries, rows []dbgen.BackofficeAlert) error {
	for _, r := range rows {
		if err := q.SaveAlert(ctx, dbgen.SaveAlertParams(r)); err != nil {
			return err
		}
	}
	return nil
}

// blinded mengabari waktu databasenya sendiri yang tidak bisa dibaca.
func (s *Service) blinded(ctx context.Context, now time.Time) error {
	e := &s.eyes
	probe, stop := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	defer stop()
	if s.DB.Team(probe, func(pgx.Tx, *dbgen.Queries) error { return nil }) == nil {
		// Databasenya hidup, jadi yang salah hal lain. Itu sudah tertulis di log.
		e.misses = 0
		return nil
	}
	if e.misses++; e.misses < blindAfter || e.told || s.Post == nil || len(e.to) == 0 || (!e.at.IsZero() && now.Sub(e.at) < alertBack) {
		return nil
	}
	e.told, e.at = true, now
	// Waktunya tersendiri, karena yang tadi bisa habis menunggu database.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 60*time.Second)
	defer cancel()
	return s.post(ctx, e.to, "Server bermasalah: database nggak bisa dihubungi", "Database BantuUMKM nggak bisa dibaca sekitar lima menit terakhir. Pelanggan kemungkinan nggak bisa masuk atau jualan.\n\nPeriksa servernya sekarang.")
}

// post berhasil kalau sampai ke paling tidak satu orang.
func (s *Service) post(ctx context.Context, to []string, subject, text string) (err error) {
	sent := false
	for _, x := range to {
		if e := s.Post(ctx, x, subject, text); e != nil {
			err = errors.Join(err, e)
		} else {
			sent = true
		}
	}
	if sent {
		return nil
	}
	return err
}
