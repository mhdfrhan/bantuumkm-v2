package storefront

import (
	"context"
	"errors"
	"math"
	"net/http"
	"net/netip"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/notify"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

const (
	chatPage    = 100
	chatFast    = 12        // pesan paling banyak dalam semenit, tiap sisi
	chatWary    = 6         // buat yang barusan disuruh menunggu
	chatCalm    = time.Hour // tidak bertubi-tubi selama ini, hitungannya dari awal lagi
	longestChat = 1000
)

// chatRests lama menunggunya. Makin sering bertubi-tubi, makin lama.
var chatRests = [...]time.Duration{15 * time.Second, time.Minute, 5 * time.Minute, 15 * time.Minute, time.Hour}

var chatClosed = problem.Rule("CHAT_CLOSED", "Chat-nya lagi nggak bisa dipakai. Hubungi tokonya lewat cara lain, ya.")

func chatPurpose(tenant, id uuid.UUID) string {
	return "store.chat:" + tenant.String() + ":" + id.String()
}

func messagePurpose(tenant, chat, id uuid.UUID) string {
	return chatPurpose(tenant, chat) + ":" + id.String()
}

// pace menghitung berapa lama orang ini harus menunggu. Nol berarti boleh mengirim. Percakapannya harus sudah dikunci, dan hukumannya harus tersimpan walau pesannya ditolak.
func pace(ctx context.Context, w *workspace.Space, chat uuid.UUID, r dbgen.FindStoreChatRow, buyer bool) (time.Duration, error) {
	strikes, until, now := r.StaffStrikes, r.StaffUntil, time.Now()
	if buyer {
		strikes, until = r.BuyerStrikes, r.BuyerUntil
	}
	after, most := now.Add(-time.Minute), int64(chatFast)
	if until != nil {
		if now.Before(*until) {
			return until.Sub(now), nil
		}
		if now.Sub(*until) > chatCalm {
			strikes = 0
		}
		// Yang sudah dihukum tidak dihitung dua kali.
		if until.After(after) {
			after = *until
		}
	}
	if strikes > 0 {
		most = chatWary
	}
	n, err := w.CountStoreMessagesSince(ctx, dbgen.CountStoreMessagesSinceParams{TenantID: w.Tenant, ChatID: chat, FromBuyer: buyer, After: after})
	if err != nil || n < most {
		return 0, err
	}
	rest := chatRests[min(int(strikes), len(chatRests)-1)]
	return rest, w.HoldStoreChat(ctx, dbgen.HoldStoreChatParams{TenantID: w.Tenant, ID: chat, FromBuyer: buyer, Strikes: min(strikes+1, int16(len(chatRests))), Until: now.Add(rest)})
}

func tooChatty(wait time.Duration) error {
	left := strconv.Itoa(max(int(math.Ceil(wait.Seconds())), 1)) + " detik"
	if wait >= time.Minute {
		left = strconv.Itoa(int(math.Ceil(wait.Minutes()))) + " menit"
	}
	p := problem.New(http.StatusTooManyRequests, "CHAT_TOO_FAST", "Kecepetan ngirimnya. Tunggu "+left+" lagi, ya.")
	p.RetryAfter = wait
	return p
}

// Peeks membuka isi kabar toko online buat orang yang memang ngurus tokonya.
func (s Service) Peeks() map[string]notify.Peek {
	return map[string]notify.Peek{notify.StoreChat: s.peekChat, notify.StoreOrder: s.peekOrder}
}

func (s Service) peekChat(ctx context.Context, w *workspace.Space, key string) (title, body string, err error) {
	at, _, _ := strings.Cut(key, ":")
	id, err := uuid.Parse(at)
	if err != nil {
		return "", "", err
	}
	r, err := w.LastBuyerMessage(ctx, dbgen.LastBuyerMessageParams{TenantID: w.Tenant, ID: id})
	if workspace.None(err) {
		return "", "", nil
	}
	if err != nil {
		return "", "", err
	}
	name, err := s.Box.Open(chatPurpose(w.Tenant, id), r.SealedName)
	if err != nil {
		return "", "", err
	}
	text, err := s.Box.Open(messagePurpose(w.Tenant, id, r.ID), r.SealedText)
	return "Chat dari " + string(name), string(text), err
}

func (s Service) peekOrder(ctx context.Context, w *workspace.Space, key string) (title, body string, err error) {
	at, _, _ := strings.Cut(key, ":")
	id, err := uuid.Parse(at)
	if err != nil {
		return "", "", err
	}
	r, err := w.PeekStoreRequest(ctx, dbgen.PeekStoreRequestParams{TenantID: w.Tenant, ID: id})
	if workspace.None(err) || err == nil && r.SealedBuyer == nil {
		return "", "", nil // Pembelinya sudah dilupakan.
	}
	if err != nil {
		return "", "", err
	}
	b, err := s.buyer(w.Tenant, id, r.SealedBuyer)
	if err != nil {
		return "", "", err
	}
	lines, err := w.LoadStoreRequestLines(ctx, dbgen.LoadStoreRequestLinesParams{TenantID: w.Tenant, Ids: []uuid.UUID{id}})
	if err != nil {
		return "", "", err
	}
	goods := []string{}
	for i, l := range lines {
		if i == 3 {
			goods = append(goods, "dan "+strconv.Itoa(len(lines)-i)+" lagi")
			break
		}
		goods = append(goods, strconv.Itoa(int(l.Quantity))+" "+l.Name)
	}
	return "Pesanan dari " + b.Name, strings.Join(goods, ", ") + ". Total " + r.Total.Text(), nil
}

/* Pembeli */

// chat mencari percakapan yang kuncinya cocok. Yang salah kunci dijawab sama dengan yang tidak ada.
func (s Service) chat(ctx context.Context, q *dbgen.Queries, x shop, id uuid.UUID, key string) (r dbgen.FindStoreChatRow, err error) {
	r, err = q.FindStoreChat(ctx, dbgen.FindStoreChatParams{TenantID: x.tenant, BusinessID: x.business, ID: id})
	if errors.Is(err, pgx.ErrNoRows) || err == nil && !s.opens(x.tenant, id, key, r.KeyHash) {
		return r, access.ErrNotFound
	}
	return r, err
}

func (s Service) SendMessage(ctx context.Context, c workspace.Caller, ip netip.Addr, slug string, in contract.SendShopMessageRequest) (out contract.ShopChat, err error) {
	f := workspace.Form{}
	name, text := f.Text("name", in.Name, 60, "Isi dulu namamu."), long(f, "text", in.Text, longestChat)
	if text == "" {
		f.Wrong("text", "Tulis dulu pesannya.")
	}
	if in.Id == uuid.Nil || in.MessageId == uuid.Nil || len(in.Key) < keyShortest || len(in.Key) > 60 {
		f.Wrong("id", "Muat ulang halamannya, ya.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	x, err := s.find(ctx, slug)
	if err != nil {
		return out, err
	}
	fresh := false
	err = s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		_, err := s.chat(ctx, q, x, in.Id, in.Key)
		if fresh = errors.Is(err, access.ErrNotFound); fresh {
			return nil
		}
		return err
	})
	if err != nil {
		return out, err
	}
	if fresh {
		if _, err := s.Guard.Attempt(ctx, "store_chat", x.business.String()+"|"+ip.String(), ip); err != nil {
			return out, err
		}
	}
	if err := s.visit(ctx, x, c, func(_ context.Context, p *workspace.Place) error {
		// Waktu tokonya tutup, pembeli tetap boleh bertanya. Yang berhenti cuma pesanannya.
		if p.Writable() != nil || !x.live.Chat || !s.owns(p) {
			return chatClosed
		}
		return nil
	}); err != nil {
		return out, err
	}
	wait := time.Duration(0)
	err = workspace.Behind(ctx, s.DB, x.tenant, func(ctx context.Context, w *workspace.Space) error {
		if fresh {
			if _, err := w.InsertStoreChat(ctx, dbgen.InsertStoreChatParams{TenantID: x.tenant, BusinessID: x.business, OutletID: x.OutletID, ID: in.Id, KeyHash: s.keyHash(x.tenant, in.Id, in.Key), SealedName: s.Box.Seal(chatPurpose(x.tenant, in.Id), []byte(name))}); err != nil {
				return err
			}
		}
		if err := w.LockPlace(ctx, in.Id); err != nil {
			return err
		}
		r, err := s.chat(ctx, w.Queries, x, in.Id, in.Key)
		if err != nil {
			return err
		}
		if r.BlockedAt != nil {
			return chatClosed
		}
		if wait, err = pace(ctx, w, in.Id, r, true); err != nil || wait > 0 {
			return err
		}
		added, err := w.InsertStoreMessage(ctx, dbgen.InsertStoreMessageParams{TenantID: x.tenant, ChatID: in.Id, ID: in.MessageId, SealedText: s.Box.Seal(messagePurpose(x.tenant, in.Id, in.MessageId), []byte(text))})
		if err != nil || added == 0 {
			return err // Kiriman ulang karena sinyal putus.
		}
		t, err := w.TouchStoreChat(ctx, dbgen.TouchStoreChatParams{TenantID: x.tenant, ID: in.Id, FromBuyer: true})
		if err != nil {
			return err
		}
		p, err := w.Alone(ctx, x.business, x.OutletID, uuid.Nil)
		if err != nil {
			return err
		}
		// Tiap chat bunyi lagi, tapi satu rentetan yang belum dibaca tetap satu baris. Isinya dibuka lagi tepat sebelum ditampilkan, jadi yang tercatat di sini tetap umum.
		return notify.Tell(ctx, p, notify.Event{Kind: notify.StoreChat, Again: true, Key: in.Id.String() + ":" + strconv.Itoa(int(t.Burst)), Title: "Ada chat dari pembeli", Summary: "Belum dibaca di toko online", Module: catalog.OnlineStore})
	})
	if err == nil && wait > 0 {
		err = tooChatty(wait)
	}
	if err != nil {
		return out, err
	}
	return s.read(ctx, x, in.Id, in.Key)
}

func (s Service) ReadChat(ctx context.Context, slug string, in contract.ShopKeyRequest) (out contract.ShopChat, err error) {
	x, err := s.find(ctx, slug)
	if err != nil {
		return out, err
	}
	return s.read(ctx, x, in.Id, in.Key)
}

func (s Service) read(ctx context.Context, x shop, id uuid.UUID, key string) (out contract.ShopChat, err error) {
	out.Messages = []contract.ShopMessage{}
	err = s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		r, err := s.chat(ctx, q, x, id, key)
		if err != nil {
			return err
		}
		out.Blocked = r.BlockedAt != nil
		rows, err := q.ListStoreMessages(ctx, dbgen.ListStoreMessagesParams{TenantID: x.tenant, ChatID: id, Before: time.Date(9999, 1, 1, 0, 0, 0, 0, time.UTC), BeforeID: uuid.Max, Size: chatPage})
		if err != nil {
			return err
		}
		for _, m := range slices.Backward(rows) {
			text, err := s.Box.Open(messagePurpose(x.tenant, id, m.ID), m.SealedText)
			if err != nil {
				return err
			}
			// Nama stafnya tidak ikut. Pembeli bicara dengan tokonya.
			v := contract.ShopMessage{Id: m.ID, From: "buyer", Text: string(text), At: m.CreatedAt}
			if m.MemberID != nil {
				v.From = "shop"
			}
			out.Messages = append(out.Messages, v)
		}
		if r.BuyerUnread > 0 {
			return q.ReadStoreChatAsBuyer(ctx, dbgen.ReadStoreChatAsBuyerParams{TenantID: x.tenant, ID: id})
		}
		return nil
	})
	return out, err
}

// HearChat memeriksa kuncinya, lalu menyebut cabang dan satu-satunya tanda yang boleh didengar pembeli itu.
func (s Service) HearChat(ctx context.Context, slug string, in contract.ShopKeyRequest) (tenant, outlet uuid.UUID, area string, err error) {
	x, err := s.find(ctx, slug)
	if err != nil {
		return tenant, outlet, "", err
	}
	err = s.DB.Public(ctx, x.tenant, func(q *dbgen.Queries) error {
		r, err := s.chat(ctx, q, x, in.Id, in.Key)
		outlet = r.OutletID
		return err
	})
	return x.tenant, outlet, "chat:" + in.Id.String(), err
}

/* Staf */

func (s Service) Chats(ctx context.Context, c workspace.Caller, at workspace.At, cursor *string) (out contract.StoreChats, err error) {
	out.Items = []contract.StoreChatSummary{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreAnswer), func(ctx context.Context, p *workspace.Place) error {
		if _, err := here(ctx, p); err != nil {
			return err
		}
		rows, err := p.ListStoreChats(ctx, dbgen.ListStoreChatsParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Before: page.Before, BeforeID: page.ID, Size: pageSize})
		if err != nil {
			return err
		}
		for _, r := range rows {
			name, err := s.Box.Open(chatPurpose(p.Tenant, r.ID), r.SealedName)
			if err != nil {
				return err
			}
			last, err := s.Box.Open(messagePurpose(p.Tenant, r.ID, r.MessageID), r.SealedText)
			if err != nil {
				return err
			}
			out.Items = append(out.Items, contract.StoreChatSummary{Id: r.ID, Name: string(name), Last: workspace.Cut(string(last), 120), Mine: r.MemberID != nil, At: r.LastAt, Unread: r.StaffUnread, Blocked: r.BlockedAt != nil})
		}
		if n := len(rows); n > 0 {
			out.Next = workspace.Next(n == pageSize, rows[n-1].LastAt, rows[n-1].ID)
		}
		return nil
	})
	return out, err
}

func (s Service) staffChat(ctx context.Context, p *workspace.Place, id uuid.UUID) (dbgen.FindStoreChatRow, error) {
	r := dbgen.FindStoreChatRow{}
	if _, err := here(ctx, p); err != nil {
		return r, err
	}
	r, err := p.FindStoreChat(ctx, dbgen.FindStoreChatParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id})
	if errors.Is(err, pgx.ErrNoRows) {
		return r, access.ErrNotFound
	}
	return r, err
}

func (s Service) Messages(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, cursor *string) (out contract.StoreChatMessages, err error) {
	out.Items = []contract.StoreMessage{}
	page, err := workspace.ParsePage(cursor)
	if err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreAnswer), func(ctx context.Context, p *workspace.Place) error {
		r, err := s.staffChat(ctx, p, id)
		if err != nil {
			return err
		}
		name, err := s.Box.Open(chatPurpose(p.Tenant, id), r.SealedName)
		if err != nil {
			return err
		}
		out.Name, out.Blocked, out.Seen = string(name), r.BlockedAt != nil, r.BuyerUnread == 0
		rows, err := p.ListStoreMessages(ctx, dbgen.ListStoreMessagesParams{TenantID: p.Tenant, ChatID: id, Before: page.Before, BeforeID: page.ID, Size: pageSize})
		if err != nil {
			return err
		}
		// Diambil dari yang terbaru, ditampilkan dari yang terlama, sama seperti di halaman pembeli.
		for _, m := range slices.Backward(rows) {
			text, err := s.Box.Open(messagePurpose(p.Tenant, id, m.ID), m.SealedText)
			if err != nil {
				return err
			}
			v := contract.StoreMessage{Id: m.ID, From: "buyer", Sender: out.Name, Text: string(text), At: m.CreatedAt}
			if m.MemberID != nil {
				v.From, v.Sender = "shop", workspace.Str(m.Sender)
			}
			out.Items = append(out.Items, v)
		}
		if n := len(rows); n > 0 {
			out.Next = workspace.Next(n == pageSize, rows[n-1].CreatedAt, rows[n-1].ID)
		}
		return nil
	})
	return out, err
}

// talk membuka satu percakapan buat diubah tanpa mengunci cabangnya, jadi membalas chat tidak pernah menahan kasir.
func (s Service) talk(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, fn func(context.Context, *workspace.Place, dbgen.FindStoreChatRow) error) error {
	return workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.StoreAnswer), func(ctx context.Context, p *workspace.Place) error {
		if err := p.LockPlace(ctx, id); err != nil {
			return err
		}
		r, err := s.staffChat(ctx, p, id)
		if err != nil {
			return err
		}
		return fn(ctx, p, r)
	})
}

func (s Service) Answer(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, in contract.AnswerStoreChatRequest) (out contract.StoreMessage, err error) {
	f := workspace.Form{}
	text := long(f, "text", in.Text, longestChat)
	if text == "" {
		f.Wrong("text", "Tulis dulu pesannya.")
	}
	if in.Id == uuid.Nil {
		f.Wrong("id", "Muat ulang halamannya, ya.")
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	wait := time.Duration(0)
	err = s.talk(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, r dbgen.FindStoreChatRow) (err error) {
		if err := p.Writable(); err != nil {
			return err
		}
		if err := s.needs(p); err != nil {
			return err
		}
		if r.BlockedAt != nil {
			return problem.Rule("CHAT_BLOCKED", "Pembeli ini lagi kamu blokir. Buka dulu blokirnya, ya.")
		}
		if wait, err = pace(ctx, p.Space, id, r, false); err != nil || wait > 0 {
			return err
		}
		me := p.Me()
		n, err := p.InsertStoreMessage(ctx, dbgen.InsertStoreMessageParams{TenantID: p.Tenant, ChatID: id, ID: in.Id, MemberID: &me, SealedText: s.Box.Seal(messagePurpose(p.Tenant, id, in.Id), []byte(text))})
		if err != nil {
			return err
		}
		if n > 0 {
			if _, err := p.TouchStoreChat(ctx, dbgen.TouchStoreChatParams{TenantID: p.Tenant, ID: id}); err != nil {
				return err
			}
			if err := p.ReadStoreChatAsStaff(ctx, dbgen.ReadStoreChatAsStaffParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id}); err != nil {
				return err
			}
		}
		out = contract.StoreMessage{Id: in.Id, From: "shop", Sender: p.Actor.Name, Text: text, At: time.Now()}
		return nil
	})
	if err == nil && wait > 0 {
		err = tooChatty(wait)
	}
	return out, err
}

func (s Service) MarkRead(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID) error {
	return s.talk(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, _ dbgen.FindStoreChatRow) error {
		return p.ReadStoreChatAsStaff(ctx, dbgen.ReadStoreChatAsStaffParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id})
	})
}

func (s Service) Block(ctx context.Context, c workspace.Caller, at workspace.At, id uuid.UUID, block bool) error {
	return s.talk(ctx, c, at, id, func(ctx context.Context, p *workspace.Place, r dbgen.FindStoreChatRow) error {
		if (r.BlockedAt != nil) == block {
			return nil
		}
		if err := workspace.Changed(p.BlockStoreChat(ctx, dbgen.BlockStoreChatParams{TenantID: p.Tenant, BusinessID: p.Business.ID, ID: id, Block: block})); err != nil {
			return err
		}
		return p.Log(ctx, "store.block", id, map[string]any{"blocked": !block}, map[string]any{"blocked": block})
	})
}
