package backoffice

import (
	"encoding/json"
	"errors"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/platform/dbgen"
)

// LetterPurpose dipakai server pelanggan waktu mengunci suratnya.
const LetterPurpose = "site.letter"

type LetterBody struct {
	Name     string `json:"nama"`
	Reply    string `json:"balas"`
	Business string `json:"usaha,omitempty"`
	Message  string `json:"pesan"`
}

type Letter struct {
	ID    uuid.UUID `json:"id"`
	Topic string    `json:"topik"`
	LetterBody
	At   time.Time   `json:"waktu"`
	Done *letterDone `json:"selesai"`
}

type letterDone struct {
	At time.Time `json:"waktu"`
	By string    `json:"oleh"`
}

func (d *Desk) letters(id *uuid.UUID) ([]Letter, error) {
	rows, err := d.ListLetters(d.ctx, id)
	if err != nil {
		return nil, err
	}
	out := make([]Letter, 0, len(rows))
	for _, r := range rows {
		x := Letter{ID: r.ID, Topic: r.Topic, At: r.CreatedAt}
		raw, err := d.svc.Box.Open(LetterPurpose, r.Sealed)
		if err != nil {
			return nil, err
		}
		if err := json.Unmarshal(raw, &x.LetterBody); err != nil {
			return nil, err
		}
		if r.DoneAt != nil {
			x.Done = &letterDone{*r.DoneAt, *r.DoneBy}
		}
		out = append(out, x)
	}
	return out, nil
}

// settleLetter menandai sudah dibalas. Balasannya sendiri lewat WA atau email, di luar sistem ini.
func (d *Desk) settleLetter(id uuid.UUID, done bool) (any, error) {
	if n, err := d.SettleLetter(d.ctx, dbgen.SettleLetterParams{ID: id, Done: done, ByName: d.me.Name}); err != nil || n == 0 {
		return nil, errors.Join(err, noThing)
	}
	text := "Tandai pesan dari situs selesai"
	if !done {
		text = "Buka lagi pesan dari situs"
	}
	if _, err := d.log(line{menu: "tiket", action: "ubah", text: text}); err != nil {
		return nil, err
	}
	rows, err := d.letters(&id)
	if err != nil || len(rows) != 1 {
		return nil, err
	}
	return rows[0], nil
}
