package settings

import "time"

var wib = time.FixedZone("WIB", 7*60*60)

// ChatHours adalah kapan AI boleh menjawab obrolan WA. From dan To jam WIB, dan yang sama berarti seharian.
type ChatHours struct {
	From, To int
	// Off adalah hari libur tim: tidak, minggu, atau akhir_pekan. Di hari itu AI menjawab seharian.
	Off string
}

func (s *Snapshot) ChatHours() ChatHours {
	return ChatHours{s.Int("obrolan_mulai"), s.Int("obrolan_sampai"), s.Text("obrolan_libur")}
}

func (c ChatHours) Open(now time.Time) bool {
	now = now.In(wib)
	day, h := now.Weekday(), now.Hour()
	switch {
	case c.From == c.To:
		return true
	case day == time.Sunday && (c.Off == "minggu" || c.Off == "akhir_pekan"), day == time.Saturday && c.Off == "akhir_pekan":
		return true
	case c.From < c.To:
		return h >= c.From && h < c.To
	}
	// Berhentinya lebih kecil dari mulainya, berarti lewat tengah malam.
	return h >= c.From || h < c.To
}
