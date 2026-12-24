package workspace

import "testing"

func TestInput(t *testing.T) {
	if got := Tidy("  Toko\u200b \n Bu\tSari\x00 "); got != "Toko Bu Sari" {
		t.Errorf("%q", got)
	}
	if _, m := Text(" \u200b ", 5, "kosong", "panjang"); m != "kosong" {
		t.Error(m)
	}
	if _, m := Text("éééééé", 5, "kosong", "panjang"); m != "panjang" {
		t.Error(m)
	}
	if s, m := Text("ééééé", 5, "kosong", "panjang"); m != "" || s != "ééééé" {
		t.Error(s, m)
	}
	for _, s := range []string{"00:00", "08:30", "23:59"} {
		if c, ok := Clock(s); !ok || ClockText(c) != s {
			t.Error(s, ok, ClockText(c))
		}
	}
	for _, s := range []string{"", "8:30", "24:00", "12:60", "12:30:00", "aa:bb"} {
		if _, ok := Clock(s); ok {
			t.Error("diterima:", s)
		}
	}
}
