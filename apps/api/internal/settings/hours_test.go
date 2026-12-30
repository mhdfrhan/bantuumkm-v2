package settings

import (
	"testing"
	"time"
)

func TestChatHours(t *testing.T) {
	// 4 Jan 2027 hari Senin. Jamnya ditulis UTC, tujuh jam di belakang WIB.
	at := func(day, hour int) time.Time { return time.Date(2027, 1, day, hour-7, 30, 0, 0, time.UTC) }
	after := ChatHours{17, 8, "tidak"}
	for _, x := range []struct {
		name string
		c    ChatHours
		now  time.Time
		want bool
	}{
		{"terus, siang", ChatHours{0, 0, "tidak"}, at(4, 12), true}, {"terus, jam sama selain nol", ChatHours{9, 9, "tidak"}, at(4, 3), true},
		{"luar kerja, siang", after, at(4, 12), false}, {"luar kerja, sebelum tutup", after, at(4, 16), false}, {"luar kerja, pas tutup", after, at(4, 17), true}, {"luar kerja, dini hari", after, at(5, 2), true}, {"luar kerja, sebelum buka", after, at(5, 7), true}, {"luar kerja, pas buka", after, at(5, 8), false},
		{"jam tertentu, dalam", ChatHours{9, 12, "tidak"}, at(4, 9), true}, {"jam tertentu, berhenti", ChatHours{9, 12, "tidak"}, at(4, 12), false},
		{"Minggu siang, tim masuk", after, at(10, 12), false}, {"Minggu siang, libur", ChatHours{17, 8, "minggu"}, at(10, 12), true}, {"Sabtu siang, libur Minggu saja", ChatHours{17, 8, "minggu"}, at(9, 12), false}, {"Sabtu siang, akhir pekan", ChatHours{17, 8, "akhir_pekan"}, at(9, 12), true}, {"Senin siang sesudah libur", ChatHours{17, 8, "akhir_pekan"}, at(11, 12), false},
		// Minggu 00.30 WIB masih Sabtu di UTC.
		{"harinya ikut WIB", ChatHours{9, 10, "minggu"}, at(10, 0), true}, {"Senin dini hari WIB", ChatHours{9, 10, "minggu"}, at(11, 0), false},
	} {
		if got := x.c.Open(x.now); got != x.want {
			t.Errorf("%s: %v", x.name, got)
		}
	}
}
