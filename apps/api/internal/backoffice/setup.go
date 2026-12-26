package backoffice

import (
	"encoding/json"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/support"
)

var setupStatus = map[string]string{"choosing": "pilih", "proposed": "nunggu", "offered": "tawaran", "set": "terjadwal", "running": "jalan", "checking": "periksa", "done": "selesai", "cancelled": "batal"}

// setupsOf membaca baris setup_sessions yang digabung TeamTickets.
func setupsOf(raw []byte) ([]Setup, error) {
	var rows []struct {
		ID           uuid.UUID   `json:"id"`
		Number       int32       `json:"number"`
		Status       string      `json:"status"`
		Options      []time.Time `json:"options"`
		StartsAt     *time.Time  `json:"starts_at"`
		AssigneeName string      `json:"assignee_name"`
		Ticks        []string    `json:"ticks"`
		Note         string      `json:"note"`
		Moved        int32       `json:"moved"`
		InvoiceID    *uuid.UUID  `json:"invoice_id"`
		RefundAt     *time.Time  `json:"refund_at"`
		FinishedAt   *time.Time  `json:"finished_at"`
		Version      int32       `json:"version"`
	}
	if err := json.Unmarshal(raw, &rows); err != nil {
		return nil, err
	}
	out := make([]Setup, 0, len(rows))
	for _, r := range rows {
		out = append(out, Setup{r.ID, r.Number, setupStatus[r.Status], r.Options, r.StartsAt, r.AssigneeName, r.Ticks, r.Note, max(1-r.Moved, 0), r.InvoiceID != nil, r.RefundAt != nil, r.FinishedAt, r.Version})
	}
	return out, nil
}

type setupStep struct {
	Action  string      `json:"apa"`
	Times   []time.Time `json:"waktu"`
	Ticks   []string    `json:"beres"`
	Note    string      `json:"catatan"`
	Who     string      `json:"karena"`
	Version int32       `json:"versi"`
}

// setup menjalankan satu langkah tim, lalu menulisnya di obrolan supaya pelanggan ikut tahu.
func (d *Desk) setup(id uuid.UUID, in setupStep) (any, error) {
	x, err := d.FindTeamSetup(d.ctx, id)
	if err != nil {
		return nil, err
	}
	if x.Version != in.Version {
		return nil, refuse("sudah_berubah", "Sesinya baru diubah. Muat ulang dulu.")
	}
	was, err := d.tickets(&x.TicketID)
	if err != nil {
		return nil, err
	}
	if len(was) != 1 {
		return nil, noThing
	}
	for _, s := range was[0].Setups {
		if s.Number < x.Number && s.Status != "selesai" && s.Status != "batal" {
			return nil, forbid("Selesaiin dulu sesi yang sebelumnya.")
		}
	}
	ticket, text, err := d.teamStep(&x, in)
	if err != nil {
		return nil, err
	}
	n, err := d.TeamSetup(d.ctx, dbgen.TeamSetupParams{TenantID: x.TenantID, ID: x.ID, Version: x.Version, Status: x.Status, Options: x.Options, StartsAt: x.StartsAt, Assignee: x.Assignee, AssigneeName: x.AssigneeName, Ticks: x.Ticks, Note: x.Note, Moved: x.Moved, RefundAt: x.RefundAt, FinishedAt: x.FinishedAt})
	if support.Busy(err) {
		return nil, forbid("Orangnya udah pegang sesi lain di jam itu.")
	}
	if err != nil {
		return nil, err
	}
	if n == 0 {
		return nil, refuse("sudah_berubah", "Sesinya baru diubah. Muat ulang dulu.")
	}
	if ticket == "done" {
		if left, err := d.CountOpenSetups(d.ctx, dbgen.CountOpenSetupsParams{TenantID: x.TenantID, TicketID: x.TicketID}); err != nil {
			return nil, err
		} else if left > 0 {
			ticket = "waiting"
		}
	}
	if ticket != "" {
		t := was[0]
		if err = d.UpdateTicket(d.ctx, dbgen.UpdateTicketParams{TenantID: x.TenantID, ID: x.TicketID, Title: t.Title, Category: t.Group, Status: ticket, Important: false, Assignee: x.Assignee}); err != nil {
			return nil, err
		}
	}
	if text != "" {
		if err = d.InsertTeamMessage(d.ctx, dbgen.InsertTeamMessageParams{TenantID: x.TenantID, TicketID: x.TicketID, AuthorName: d.me.Name, Body: text}); err != nil {
			return nil, err
		}
	}
	now, err := d.tickets(&x.TicketID)
	if err != nil {
		return nil, err
	}
	_, err = d.log(line{menu: "tiket", collection: "tiket", item: x.TicketID.String(), action: "ubah", text: "Sesi " + now[0].Number + ": " + setupWords[in.Action], reason: in.Note})
	return now[0], err
}

var setupWords = map[string]string{"ambil": "ambil jadwal", "tawar": "tawarin waktu lain", "mulai": "mulai", "centang": "centang yang beres", "beres": "bilang beres", "ulang": "buka jadwal lagi", "tutup": "tutup karena nggak dijawab"}

func (d *Desk) teamStep(x *dbgen.SetupSession, in setupStep) (ticket, text string, err error) {
	passed := forbid("Langkah ini udah nggak bisa dipakai. Muat ulang dulu.")
	in.Note = strings.TrimSpace(in.Note)
	if len([]rune(in.Note)) > 500 {
		return "", "", wrong("catatan", "Paling panjang 500 huruf.")
	}
	mine := func() { x.Assignee, x.AssigneeName = &d.me.ID, cut(d.me.Name, 80) }
	ticks := func() error {
		out := []string{}
		for _, k := range support.SetupSteps {
			if slices.Contains(in.Ticks, k) {
				out = append(out, k)
			}
		}
		if len(out) != len(in.Ticks) {
			return wrong("beres", "Ada centangan yang nggak dikenal.")
		}
		x.Ticks = out
		return nil
	}
	switch in.Action {
	case "ambil":
		switch {
		case x.Status != "proposed":
			return "", "", passed
		case len(in.Times) != 1 || !slices.ContainsFunc(x.Options, in.Times[0].Equal):
			return "", "", wrong("waktu", "Pilih salah satu waktu dari pelanggannya.")
		case in.Times[0].Before(d.now):
			return "", "", wrong("waktu", "Waktunya udah lewat. Tawarin yang lain.")
		}
		at := in.Times[0]
		mine()
		x.Status, x.Options, x.StartsAt = "set", []time.Time{}, &at
		return "working", "Oke, " + support.When(at) + ". Kami hubungi lewat WA, ya.", nil
	case "tawar":
		if x.Status != "proposed" && x.Status != "choosing" {
			return "", "", passed
		}
		if len(in.Times) < 1 || len(in.Times) > 3 {
			return "", "", wrong("waktu", "Tawarin satu sampai tiga waktu.")
		}
		times, m := support.CheckTimes(in.Times, d.now, time.Hour)
		if m != "" {
			return "", "", wrong("waktu", m)
		}
		mine()
		x.Status, x.Options, x.StartsAt = "offered", times, nil
		text = "Waktu itu kami belum bisa. Kalau ini gimana?"
		for _, t := range times {
			text += "\n" + support.When(t)
		}
		return "waiting", text, nil
	case "mulai":
		switch {
		case x.Status != "set":
			return "", "", passed
		case x.RefundAt != nil:
			return "", "", forbid("Pelanggannya minta uang balik. Beresin itu dulu.")
		case x.StartsAt.After(d.now.Add(support.Late)):
			return "", "", forbid("Belum waktunya. Bisa dimulai 15 menit sebelum jamnya.")
		}
		mine()
		x.Status = "running"
		return "working", "Sesinya kami mulai, ya.", nil
	case "centang":
		if x.Status != "running" {
			return "", "", passed
		}
		return "", "", ticks()
	case "beres":
		if x.Status != "running" {
			return "", "", passed
		}
		if err = ticks(); err != nil {
			return "", "", err
		}
		if len(x.Ticks) == 0 {
			return "", "", wrong("beres", "Centang dulu yang udah beres.")
		}
		if len(x.Ticks) < len(support.SetupSteps) && in.Note == "" {
			return "", "", wrong("catatan", "Tulis kenapa ada yang belum.")
		}
		x.Status, x.Note, x.FinishedAt = "checking", in.Note, &d.now
		return "waiting", "Sesinya selesai. Cek hasilnya, terus tekan Udah beres atau Belum, ya.", nil
	case "ulang":
		if x.Status != "set" && x.Status != "running" && x.Status != "checking" {
			return "", "", passed
		}
		switch in.Who {
		case "pelanggan":
			x.Moved++
		case "tim", "lain":
		default:
			return "", "", wrong("karena", "Pilih karena apa.")
		}
		if in.Note == "" {
			return "", "", wrong("catatan", "Tulis alasannya. Pelanggannya ikut baca.")
		}
		x.Status, x.StartsAt, x.RefundAt = "choosing", nil, nil
		return "waiting", "Jadwalnya kami buka lagi. " + in.Note + "\nPilih tiga waktu yang cocok, ya.", nil
	case "tutup":
		if x.Status != "checking" || x.FinishedAt == nil || d.now.Before(x.FinishedAt.Add(support.Silent)) {
			return "", "", forbid("Tunggu jawaban pelanggannya dulu, paling lama 7 hari.")
		}
		x.Status = "done"
		return "done", "Udah seminggu nggak ada kabar, jadi sesinya kami tutup. Kalau masih ada yang bingung, balas aja di sini.", nil
	}
	return "", "", wrong("apa", "Pilih langkahnya.")
}
