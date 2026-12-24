package limit

import (
	"strconv"
	"testing"
	"time"
)

func TestLimiter(t *testing.T) {
	now := time.Unix(1000, 0)
	l := New(2, 3)
	l.now = func() time.Time { return now }
	for i := range 3 {
		if ok, _ := l.Allow("a"); !ok {
			t.Fatal("jatah awal kurang di", i)
		}
	}
	if ok, wait := l.Allow("a"); ok || wait != 500*time.Millisecond {
		t.Error("harusnya ditahan setengah detik:", ok, wait)
	}
	if ok, _ := l.Allow("b"); !ok {
		t.Error("orang lain ikut tertahan")
	}
	now = now.Add(500 * time.Millisecond)
	if ok, _ := l.Allow("a"); !ok {
		t.Error("tidak terisi lagi")
	}
	now = now.Add(time.Hour)
	for range 3 {
		l.Allow("a")
	}
	if ok, _ := l.Allow("a"); ok {
		t.Error("jatah menumpuk melebihi batas")
	}
}

func TestMemoryIsBounded(t *testing.T) {
	now := time.Unix(1000, 0)
	l := New(1, 2)
	l.now = func() time.Time { return now }
	for i := range maxKeys {
		l.Allow(strconv.Itoa(i))
	}
	if ok, _ := l.Allow("baru"); ok || len(l.buckets) > maxKeys {
		t.Error("memori bisa dipenuhi:", len(l.buckets))
	}
	if ok, _ := l.Allow("5"); !ok {
		t.Error("yang sudah dikenal ikut ditahan")
	}
	now = now.Add(time.Minute)
	if ok, _ := l.Allow("baru"); !ok || len(l.buckets) > 2 {
		t.Error("yang lama tidak dibersihkan:", len(l.buckets))
	}
}
