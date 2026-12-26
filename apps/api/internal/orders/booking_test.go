package orders

import (
	"testing"
	"time"

	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
)

func TestCrowd(t *testing.T) {
	day := time.Date(2026, 12, 28, 0, 0, 0, 0, time.UTC)
	r := func(a, b int) stretch {
		return stretch{day.Add(time.Duration(a) * time.Minute), day.Add(time.Duration(b) * time.Minute)}
	}
	for _, x := range []struct {
		name string
		busy []stretch
		in   stretch
		want int
	}{
		{"kosong", nil, r(60, 120), 0},
		{"nempel di depan dan belakang", []stretch{r(0, 60), r(120, 180)}, r(60, 120), 0},
		{"satu nyenggol", []stretch{r(90, 180)}, r(60, 120), 1},
		{"dua orang gantian tetap satu", []stretch{r(60, 90), r(90, 120)}, r(60, 120), 1},
		{"dua orang bareng", []stretch{r(60, 100), r(90, 120)}, r(60, 120), 2},
		{"mulai duluan", []stretch{r(0, 200), r(10, 70), r(10, 60)}, r(60, 120), 2},
	} {
		if got := crowd(x.busy, x.in); got != x.want {
			t.Errorf("%s: %d seharusnya %d", x.name, got, x.want)
		}
	}
}

func TestSlot(t *testing.T) {
	zone := time.FixedZone("WIB", 7*3600)
	h := hours{FindBookingSettingsRow: dbgen.FindBookingSettingsRow{Days: []int16{1, 2}, Starts: 540, Ends: 720, NoticeHours: 2, HorizonDays: 7}, zone: zone, closed: []money.Day{"2026-12-29"}}
	now := time.Date(2026, 12, 28, 8, 0, 0, 0, zone) // Senin
	at := func(d, hour, minute int) time.Time { return time.Date(2026, 12, d, hour, minute, 0, 0, zone) }
	for _, x := range []struct {
		name string
		at   time.Time
		want bool
	}{
		{"kemepetan", at(28, 9, 30), false},
		{"pas batas mepet", at(28, 10, 0), true},
		{"pas tutup", at(28, 11, 0), true},
		{"lewat tutup", at(28, 11, 30), false},
		{"bukan kelipatan", at(28, 10, 15), false},
		{"ada detiknya", at(28, 10, 0).Add(time.Second), false},
		{"hari yang ditutup", at(29, 10, 0), false},
		{"hari libur", at(30, 10, 0), false},
		{"kejauhan", time.Date(2027, 1, 5, 10, 0, 0, 0, zone), false},
		{"minggu depan", time.Date(2027, 1, 4, 10, 0, 0, 0, zone), true},
		{"kemarin", at(22, 10, 0), false},
		{"zona lain, jam sama", at(28, 10, 0).UTC(), true},
	} {
		if got := h.slot(x.at, 60, now); got != x.want {
			t.Errorf("%s: %v", x.name, got)
		}
	}
}
