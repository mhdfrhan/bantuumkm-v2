package orders

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/plan"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/sales"
	"bantuumkm/api/internal/workspace"
)

// Dokumen usaha disalin dari pesanan lalu dikunci. Mengubah isinya berarti membuat versi baru, jadi yang sudah
// dikirim ke pembeli tidak pernah berubah diam-diam.
const (
	documentPlan = "dokumen"
	maxRevisions = 50
	longestQuote = 365
)

var (
	prefixes     = map[contract.AddDocumentRequestKind]string{"quote": "PN", "work": "SK", "handover": "ST"}
	noDocument   = problem.New(404, "DOCUMENT_NOT_FOUND", "Dokumennya nggak ketemu. Minta tautan yang baru ke penjualnya, ya.")
	paperless    = []string{kitchen, "produksi"}
	newerVersion = problem.Rule("DOCUMENT_CHANGED", "Dokumennya udah ada versi yang lebih baru. Lihat dulu yang terbaru.")
)

func documentPurpose(tenant, id uuid.UUID) string {
	return "order.document:" + tenant.String() + ":" + id.String()
}

func documentNumber(kind string, n int32) string {
	return fmt.Sprintf("%s-%04d", prefixes[contract.AddDocumentRequestKind(kind)], n)
}

func (s Service) content(tenant, id uuid.UUID, sealed []byte) (out contract.DocumentContent, err error) {
	raw, err := s.Box.Open(documentPurpose(tenant, id), sealed)
	if err == nil {
		err = json.Unmarshal(raw, &out)
	}
	return out, err
}

func documentOpen(p *workspace.Place) error {
	if x := p.Plan.Locked(documentPlan, p.Business.Template); x != nil {
		return plan.NeedsPlan(x)
	}
	return nil
}

// Documents tetap bisa dibaca sesudah turun paket, karena itu catatan yang sudah dikirim ke orang.
func (s Service) Documents(ctx context.Context, c workspace.Caller, at workspace.At, order uuid.UUID) (out contract.BusinessDocuments, err error) {
	out.Items = []contract.BusinessDocument{}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Read(access.OrdersRead), func(ctx context.Context, p *workspace.Place) error {
		if _, err := s.row(ctx, p, order); err != nil {
			return err
		}
		own, err := documentSettings(ctx, p.Space, p.Business.ID)
		if err != nil {
			return err
		}
		out.Terms = own.Terms
		out.Items, err = s.documents(ctx, p, order)
		return err
	})
	return out, err
}

func (s Service) documents(ctx context.Context, p *workspace.Place, order uuid.UUID) ([]contract.BusinessDocument, error) {
	rows, err := p.ListDocuments(ctx, dbgen.ListDocumentsParams{TenantID: p.Tenant, OrderID: order})
	out := make([]contract.BusinessDocument, len(rows))
	for i, r := range rows {
		body, err := s.content(p.Tenant, r.ID, r.SealedContent)
		if err != nil {
			return nil, err
		}
		out[i] = contract.BusinessDocument{Id: r.ID, Kind: contract.BusinessDocumentKind(r.Kind), Number: documentNumber(r.Kind, r.Number), Revision: r.Revision, Content: body, ValidUntil: r.ValidUntil, CreatedAt: r.CreatedAt, Maker: r.Maker, Shared: r.Shared, AcceptedAt: r.AcceptedAt}
	}
	return out, err
}

// AddDocument menyalin pesanannya sekarang. Barang, harga, dan kopnya dari server, layar cuma mengirim catatan dan tanggal.
func (s Service) AddDocument(ctx context.Context, c workspace.Caller, at workspace.At, order uuid.UUID, in contract.AddDocumentRequest) (out contract.BusinessDocument, err error) {
	f := workspace.Form{}
	if prefixes[in.Kind] == "" {
		f.Wrong("kind", "Pilih jenis dokumennya.")
	}
	quote := in.Kind == "quote"
	body := contract.DocumentContent{Note: workspace.Str(f.Lines("note", in.Note, 1000)), Terms: workspace.Str(f.Lines("terms", in.Terms, 1000)), Lines: []contract.ReceiptLine{}}
	var until *money.Day
	if quote {
		if in.ValidUntil == nil {
			f.Wrong("valid_until", "Isi berlaku sampai kapan.")
		} else {
			until = f.Day("valid_until", in.ValidUntil, "Tanggalnya belum pas.")
		}
	}
	if err := f.Err(); err != nil {
		return out, err
	}
	err = workspace.OpenOutlet(ctx, s.DB, c, at, workspace.Write(access.OrdersProcess, access.OrdersCreate), func(ctx context.Context, p *workspace.Place) error {
		o, err := s.row(ctx, p, order)
		if err != nil {
			return err
		}
		if err := documentOpen(p); err != nil {
			return err
		}
		switch {
		case slices.Contains(paperless, o.Module):
			return problem.Forbidden
		case o.CancelledAt != nil:
			return cancelled
		case workspace.Str(o.Approval) == "pending":
			return problem.Rule("PRICE_PENDING", "Harganya masih nunggu disetujui. Dokumennya nyusul, ya.")
		case quote && o.Total == 0:
			return problem.Rule("NO_PRICE", "Isi dulu harganya di pesanan, baru bikin penawaran.")
		}
		if today := p.Today(); until != nil && (*until < today || *until > money.DayOf(time.Now().In(p.Zone()).AddDate(0, 0, longestQuote))) {
			return problem.Field("valid_until", "Pilih dari hari ini sampai setahun ke depan.")
		}
		have, err := p.ListDocuments(ctx, dbgen.ListDocumentsParams{TenantID: p.Tenant, OrderID: order})
		if err != nil {
			return err
		}
		row := dbgen.InsertDocumentParams{TenantID: p.Tenant, BusinessID: p.Business.ID, OutletID: p.Outlet.ID, ID: uuid.New(), OrderID: order, Kind: string(in.Kind), Total: o.Total, ValidUntil: until, CreatedBy: p.Me()}
		for _, d := range have {
			if d.Kind == row.Kind && d.Revision > row.Revision {
				row.Number, row.Revision = d.Number, d.Revision
			}
		}
		if row.Revision != in.ExpectedRevision {
			return newerVersion
		}
		if row.Revision >= maxRevisions {
			return problem.Rule("TOO_MANY", "Dokumen ini udah 50 versi. Bikin pesanan baru aja, ya.")
		}
		if row.Revision == 0 {
			if row.Number, err = p.NextDocumentNumber(ctx, dbgen.NextDocumentNumberParams{TenantID: p.Tenant, BusinessID: p.Business.ID, Kind: row.Kind}); err != nil {
				return err
			}
		}
		row.Revision++
		if err := s.fill(ctx, p, o, &body); err != nil {
			return err
		}
		if in.Kind == "handover" {
			// Serah terima cuma menyebut barangnya. Harganya sudah ada di nota.
			body.Discount, body.Other, body.Charges, body.Total, row.Total = nil, nil, nil, 0, 0
			for i := range body.Lines {
				body.Lines[i].Price, body.Lines[i].Value = nil, 0
			}
		}
		raw, err := json.Marshal(body)
		if err != nil {
			return err
		}
		row.SealedContent = s.Box.Seal(documentPurpose(p.Tenant, row.ID), raw)
		if _, err := p.InsertDocument(ctx, row); err != nil {
			return err
		}
		all, err := s.documents(ctx, p, order)
		if err != nil {
			return err
		}
		out = all[slices.IndexFunc(all, func(d contract.BusinessDocument) bool { return d.Id == row.ID })]
		return p.Log(ctx, "document.add", row.ID, nil, map[string]any{"number": out.Number, "revision": row.Revision, "order": o.Number})
	})
	return out, err
}

func (s Service) fill(ctx context.Context, p *workspace.Place, o dbgen.ListOrdersRow, body *contract.DocumentContent) error {
	r, err := p.FindPublicOrder(ctx, dbgen.FindPublicOrderParams{TenantID: p.Tenant, ID: o.ID})
	if err != nil {
		return err
	}
	bill := contract.PublicReceipt{Total: r.Total, Charges: sales.Listed(r.Charges), Lines: []contract.ReceiptLine{}}
	if err := sales.OrderLines(ctx, p.Queries, p.Tenant, o.ID, &bill); err != nil {
		return err
	}
	own, err := documentSettings(ctx, p.Space, p.Business.ID)
	if err != nil {
		return err
	}
	body.Business, body.Place, body.Phone, body.OrderNumber, body.Title, body.Signer = r.Business, r.ReceiptAddress, r.ReceiptPhone, r.Number, r.Title, own.Signer
	body.Lines, body.Discount, body.Other, body.Charges, body.Total = bill.Lines, bill.Discount, bill.Other, bill.Charges, bill.Total
	if r.Outlets > 1 {
		body.Place = strings.TrimSuffix(r.Outlet+", "+r.ReceiptAddress, ", ")
	}
	if o.Customer != "" {
		body.Recipient = &o.Customer
	}
	return nil
}

func (s Service) document(ctx context.Context, c workspace.Caller, at workspace.At, order, id uuid.UUID, fn func(context.Context, *workspace.Place) error) error {
	return s.link(ctx, c, at, order, func(ctx context.Context, p *workspace.Place) error {
		rows, err := p.ListDocuments(ctx, dbgen.ListDocumentsParams{TenantID: p.Tenant, OrderID: order})
		if err != nil {
			return err
		}
		if !slices.ContainsFunc(rows, func(r dbgen.ListDocumentsRow) bool { return r.ID == id }) {
			return access.ErrNotFound
		}
		return fn(ctx, p)
	})
}

func (s Service) ShareDocument(ctx context.Context, c workspace.Caller, at workspace.At, order, id uuid.UUID) (out contract.ReceiptLink, err error) {
	err = s.document(ctx, c, at, order, id, func(ctx context.Context, p *workspace.Place) error {
		if err := documentOpen(p); err != nil {
			return err
		}
		out.Code, err = s.Sales.ShareDocument(ctx, p, id)
		return err
	})
	return out, err
}

// RevokeDocument tetap boleh sesudah turun paket, supaya tautan yang nyasar selalu bisa dimatikan.
func (s Service) RevokeDocument(ctx context.Context, c workspace.Caller, at workspace.At, order, id uuid.UUID) error {
	return s.document(ctx, c, at, order, id, func(ctx context.Context, p *workspace.Place) error { return sales.RevokeDocument(ctx, p, id) })
}

/* Pengaturan */

func documentSettings(ctx context.Context, w *workspace.Space, business uuid.UUID) (out contract.DocumentSettings, err error) {
	r, err := w.FindDocumentSettings(ctx, dbgen.FindDocumentSettingsParams{TenantID: w.Tenant, BusinessID: business})
	if errors.Is(err, pgx.ErrNoRows) {
		return out, nil
	}
	return contract.DocumentSettings{Terms: r.Terms, Signer: r.Signer, Version: r.Version}, err
}

func (s Service) DocumentSettings(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (out contract.DocumentSettings, err error) {
	err = workspace.OpenShared(ctx, s.DB, c, tenant, business, workspace.Read(access.BusinessManage), func(ctx context.Context, p *workspace.Place) error {
		out, err = documentSettings(ctx, p.Space, business)
		return err
	})
	return out, err
}

func (s Service) SetDocumentSettings(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, in contract.DocumentSettingsRequest) (out contract.DocumentSettings, err error) {
	f := workspace.Form{}
	terms := workspace.Str(f.Lines("terms", &in.Terms, 1000))
	signer := workspace.Str(f.Maybe("signer", &in.Signer, 60))
	if err := f.Err(); err != nil {
		return out, err
	}
	err = workspace.OpenShared(ctx, s.DB, c, tenant, business, workspace.Write(access.BusinessManage), func(ctx context.Context, p *workspace.Place) error {
		if err := documentOpen(p); err != nil {
			return err
		}
		if err := workspace.Changed(p.SaveDocumentSettings(ctx, dbgen.SaveDocumentSettingsParams{TenantID: tenant, BusinessID: business, Terms: terms, Signer: signer, ExpectedVersion: in.ExpectedVersion})); err != nil {
			return err
		}
		if out, err = documentSettings(ctx, p.Space, business); err != nil {
			return err
		}
		return p.Log(ctx, "document.settings", business, nil, nil)
	})
	return out, err
}

/* Tautan umum */

// OpenDocument bisa dibuka siapa saja yang punya kodenya, jadi nama penerimanya tidak ikut.
func (s Service) OpenDocument(ctx context.Context, code string) (contract.PublicDocument, error) {
	return s.publicDocument(ctx, code, nil)
}

// AcceptDocument mencatat waktu dan versinya. Cuma versi terbaru yang masih berlaku yang bisa disetujui.
func (s Service) AcceptDocument(ctx context.Context, code string) (contract.PublicDocument, error) {
	return s.publicDocument(ctx, code, func(ctx context.Context, q *dbgen.Queries, tenant uuid.UUID, d dbgen.FindPublicDocumentRow) error {
		switch {
		case d.Kind != "quote":
			return noDocument
		case !d.Latest:
			return newerVersion
		case d.Cancelled:
			return problem.Rule("ALREADY_DONE", "Pesanan ini udah dibatalin penjualnya.")
		case d.AcceptedAt != nil:
			return nil
		case d.Expired:
			return problem.Rule("DOCUMENT_EXPIRED", "Penawarannya udah lewat masa berlaku. Minta yang baru ke penjualnya, ya.")
		}
		_, err := q.AcceptDocument(ctx, dbgen.AcceptDocumentParams{TenantID: tenant, ID: d.ID})
		return err
	})
}

func (s Service) publicDocument(ctx context.Context, code string, accept func(context.Context, *dbgen.Queries, uuid.UUID, dbgen.FindPublicDocumentRow) error) (out contract.PublicDocument, err error) {
	tenant, id, err := s.Sales.FindDocumentLink(ctx, code)
	if err != nil {
		return out, err
	}
	if id == uuid.Nil {
		return out, noDocument
	}
	err = s.DB.Public(ctx, tenant, func(q *dbgen.Queries) error {
		find := func() (dbgen.FindPublicDocumentRow, error) {
			return q.FindPublicDocument(ctx, dbgen.FindPublicDocumentParams{TenantID: tenant, ID: id})
		}
		d, err := find()
		if err != nil {
			return err
		}
		if accept != nil {
			// Kunci yang sama dengan membuat versi baru dan membatalkan pesanan, jadi yang disetujui pasti yang terakhir.
			if err := q.LockPlace(ctx, d.OutletID); err != nil {
				return err
			}
			if d, err = find(); err != nil {
				return err
			}
			if err := accept(ctx, q, tenant, d); err != nil {
				return err
			}
			if d, err = find(); err != nil {
				return err
			}
		}
		body, err := s.content(tenant, id, d.SealedContent)
		if err != nil {
			return err
		}
		body.Recipient = nil
		var look contract.PublicReceipt
		s.Sales.Dress(ctx, q, tenant, d.BusinessID, &look)
		out = contract.PublicDocument{Kind: contract.PublicDocumentKind(d.Kind), Number: documentNumber(d.Kind, d.Number), Revision: d.Revision, Latest: d.Latest, Expired: d.Expired, Cancelled: d.Cancelled, Content: body, ValidUntil: d.ValidUntil, CreatedAt: d.CreatedAt, AcceptedAt: d.AcceptedAt, Timezone: d.Timezone, Identity: look.Identity, Logo: look.Logo}
		return nil
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return out, noDocument
	}
	return out, err
}
