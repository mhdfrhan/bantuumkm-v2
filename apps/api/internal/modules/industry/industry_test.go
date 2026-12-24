package industry

import (
	"context"
	"errors"
	"slices"
	"testing"
	"testing/fstest"
	"time"
)

func module(id string, files ...string) Module {
	m := fstest.MapFS{}
	for _, f := range files {
		m["migrations/"+f] = &fstest.MapFile{}
	}
	return Module{ID: id, Migrations: m, Tabs: []Tab{{Key: "sell", Needs: []string{"sales.create"}}, {Key: "history", Needs: []string{"sales.read_own", "sales.read_all"}, WhilePaused: true}, {Key: "more", WhilePaused: true}}}
}

func TestStateAndMenu(t *testing.T) {
	s := NewSet(8, []Module{module("a", "00001_x.sql", "00003_y.sql")})
	for _, c := range []struct {
		id      string
		version int64
		paused  bool
		want    State
	}{{"a", 3, false, Ready}, {"a", 4, false, Ready}, {"a", 2, false, Updating}, {"a", 3, true, Paused}, {"a", 1, true, Paused}, {"tak_dikenal", 9, false, Updating}} {
		if got := s.State(c.id, c.version, c.paused); got != c.want {
			t.Errorf("%+v: %s", c, got)
		}
	}
	for _, c := range []struct {
		id    string
		state State
		perms []string
		want  []string
	}{
		{"a", Ready, []string{"sales.create", "sales.read_all"}, []string{"sell", "history", "more"}},
		{"a", Ready, nil, []string{"more"}},
		{"a", Paused, []string{"sales.create", "sales.read_own"}, []string{"history", "more"}},
		{"a", Updating, []string{"sales.create"}, []string{"more"}},
		{"tak_dikenal", Ready, []string{"sales.create"}, []string{}},
	} {
		if got := s.Menu(c.id, c.state, c.perms); !slices.Equal(got, c.want) {
			t.Errorf("%+v: %v", c, got)
		}
	}
}

// Empat kategori macet sekaligus tetap menyisakan koneksi untuk modul inti.
func TestSlots(t *testing.T) {
	names := []string{"a", "b", "c", "d"}
	var modules []Module
	for _, n := range names {
		modules = append(modules, module(n, "00001_x.sql"))
	}
	s := NewSet(8, modules)
	var release []func()
	for _, n := range names[:3] {
		for range 2 {
			done, err := s.enter(context.Background(), s.rooms[n])
			if err != nil {
				t.Fatal(n, err)
			}
			release = append(release, done)
		}
	}
	short, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()
	if _, err := s.enter(short, s.rooms["a"]); err == nil {
		t.Error("jatah a tembus")
	}
	if _, err := s.enter(context.Background(), s.rooms["d"]); !errors.Is(err, ErrBusy) {
		t.Error("koneksi inti terpakai kategori:", err)
	}
	for _, f := range release {
		f()
	}
	if len(s.shared) != 0 || len(s.rooms["d"].slots) != 0 || len(s.rooms["a"].slots) != 0 {
		t.Error("jatah tidak dikembalikan")
	}
}
