package orders

import (
	"context"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/workspace"
)

// Hears menjawab bagian mana saja yang tandanya boleh didengar orang ini di cabang itu.
func (s Service) Hears(ctx context.Context, c workspace.Caller, at workspace.At) (wants func(area string) bool, err error) {
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OrdersRead, access.SalesCreate, access.OrdersCreate, access.StoreRead), func(_ context.Context, p *workspace.Place) error {
		tables, bookings := p.Can(access.SalesCreate) || p.Can(access.OrdersCreate), p.Level("jadwal") >= access.Edit
		levels := map[string]bool{}
		for _, m := range p.Business.Active {
			levels[m] = p.Level(m) != access.None
		}
		store, chats := p.Can(access.StoreRead), p.Can(access.StoreAnswer)
		wants = func(area string) bool {
			if strings.HasPrefix(area, "chat:") {
				return chats
			}
			switch area {
			case "meja":
				return tables
			case "booking":
				return bookings
			case "toko":
				return store
			}
			return levels[area]
		}
		return nil
	})
	return wants, err
}

// ScreenPlace memeriksa tablet dapurnya dengan syarat yang sama seperti waktu dia mengambil isinya.
func (s Service) ScreenPlace(ctx context.Context, key identity.Token, c workspace.Caller) (workspace.At, uuid.UUID, error) {
	x, err := s.screen(ctx, key, c)
	if err == nil && x == nil {
		err = noScreen
	}
	if err != nil {
		return workspace.At{}, uuid.Nil, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, x.Caller, x.At, workspace.Read(access.OrdersRead), func(_ context.Context, p *workspace.Place) error { return screenOpen(p) })
	return x.At, x.ID, gone(err)
}
