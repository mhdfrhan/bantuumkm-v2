package backoffice

import (
	"encoding/json"
	"strconv"
	"time"

	"github.com/google/uuid"

	"bantuumkm/api/internal/settings"
)

/* Nomor WA buat obrolan. Sambungannya diurus di whatsapp.go, sama dengan nomor kode. */

type ChatState struct {
	WAState
	AI      bool      `json:"ai_siap"`
	Open    int64     `json:"belum_terjawab"`
	Waiting int64     `json:"nunggu_tim"`
	Hours   ChatHours `json:"jam"`
	// Now benar kalau sekarang masuk jam menjawabnya.
	Now bool `json:"jam_jawab"`
}

type ChatHours struct {
	From int    `json:"mulai"`
	To   int    `json:"sampai"`
	Off  string `json:"libur"`
}

// chatHours menyimpan ketiganya sekaligus. Kalau satu ditolak, tidak ada yang berubah.
func (d *Desk) chatHours(h ChatHours, always bool) (any, error) {
	if always {
		h = ChatHours{0, 0, "tidak"}
	} else if h.From == h.To {
		return nil, wrong("sampai", "Jam mulai dan berhentinya harus beda.")
	}
	for _, x := range [][2]string{{"obrolan_mulai", strconv.Itoa(h.From)}, {"obrolan_sampai", strconv.Itoa(h.To)}, {"obrolan_libur", h.Off}} {
		value, err := json.Marshal(x[1])
		if err != nil {
			return nil, err
		}
		if _, err = d.save("sistem", &x[0], settings.Object{"nilai": value}, saveOptions{}); err != nil {
			return nil, err
		}
	}
	return nil, nil
}

// ChatQuestion adalah pertanyaan yang belum terjawab. Phone cuma ada kalau orangnya minta dibalas, dan cuma kelihatan buat yang mengurus tiket.
type ChatQuestion struct {
	ID       uuid.UUID `json:"id"`
	Question string    `json:"tanya"`
	Reason   string    `json:"sebab"`
	Phone    *string   `json:"nomor"`
	At       time.Time `json:"waktu"`
}

var chatReasons = map[string]string{"asked": "minta_tim", "unknown": "belum_tahu", "ai_down": "ai_mati"}

func (d *Desk) chatState() (out ChatState, err error) {
	c, err := readChat(d.Queries, d.ctx)
	if err != nil {
		return out, err
	}
	day, err := d.ChatDay(d.ctx)
	if err != nil {
		return out, err
	}
	n, err := d.CountQuestions(d.ctx)
	if err != nil {
		return out, err
	}
	last, err := d.LastChatTest(d.ctx)
	if err != nil {
		return out, err
	}
	if err = d.wakeAI(); err != nil {
		return out, err
	}
	h := d.set.ChatHours()
	out = ChatState{Hours: ChatHours{h.From, h.To, h.Off}, Now: h.Open(d.now), AI: d.svc.AI.Ready(), Open: n.Open, Waiting: n.Waiting, WAState: WAState{
		Installed: d.svc.WA != nil, On: c.Enabled, Link: waLinks[c.Link], Phone: c.PhoneE164, Since: c.LinkAt, Stop: waStop(c), Used: day.Used, Limit: d.set.Int("obrolan_hari"),
	}}
	if day.Used > 0 {
		out.LastReply = &day.LastAt
	}
	if last.Unix() > 0 {
		out.LastTest = &last
	}
	return out, nil
}

func (d *Desk) chatQuestions() (any, error) {
	rows, err := d.ListQuestions(d.ctx)
	if err != nil {
		return nil, err
	}
	see := d.can("tiket", "lihat")
	out := make([]ChatQuestion, len(rows))
	for i, r := range rows {
		if out[i] = (ChatQuestion{r.ID, r.Question, chatReasons[r.Reason], r.PhoneE164, r.CreatedAt}); !see {
			out[i].Phone = nil
		}
	}
	return out, nil
}

func (d *Desk) settleQuestion(id uuid.UUID) error {
	n, err := d.SettleQuestion(d.ctx, id)
	if err != nil {
		return err
	}
	if n != 1 {
		return refuse("tidak_ada", "Pertanyaannya udah diberesin.")
	}
	_, err = d.log(line{menu: "tulisan", item: id.String(), action: "ubah", text: "Bereskan pertanyaan dari WA"})
	return err
}

// chatTodo memberi tahu di Beranda kalau penjawabnya berhenti sendiri.
func (d *Desk) chatTodo() (note string, err error) {
	c, err := readChat(d.Queries, d.ctx)
	if err != nil {
		return "", err
	}
	if stop := waStop(c); stop != nil {
		return stopNotes[stop.Reason], nil
	}
	if c.Enabled && c.Link == "down" && d.now.Sub(c.LinkAt) > 10*time.Minute {
		return "Sambungannya putus lebih dari 10 menit", nil
	}
	return "", nil
}
