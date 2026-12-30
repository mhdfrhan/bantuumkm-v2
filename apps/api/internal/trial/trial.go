// Package trial menutup masa uji: mengosongkan semua yang didaftarkan orang, tanpa menyentuh isian tim.
// Semuanya di satu transaksi, dan menolak begitu ada tanda uang sungguhan.
package trial

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

// kept tidak pernah dikosongkan. Tabel baru yang belum ditulis di sini dan tidak menempel ke usaha membuat semuanya berhenti, jadi harus diputuskan orang.
var kept = map[string]bool{
	"backoffice.alert_letters": true, "backoffice.alerts": true, "backoffice.articles": true, "backoffice.attempts": true, "backoffice.backup_codes": true, "backoffice.backups": true,
	"backoffice.costs": true, "backoffice.documents": true, "backoffice.expenses": true, "backoffice.images": true, "backoffice.invites": true, "backoffice.letters": true,
	"backoffice.log": true, "backoffice.members": true, "backoffice.queue": true, "backoffice.samples": true, "backoffice.secrets": true, "backoffice.sessions": true, "backoffice.upkeep": true,
	"identity.chat_channel": true, "identity.photo_drops": true, "identity.wa_channel": true,
	"public.addon_versions": true, "public.announcements": true, "public.business_groups": true, "public.business_templates": true, "public.plan_versions": true, "public.price_notices": true,
}

// loose berisi data orang, tapi tidak menempel ke usaha atau akun mana pun lewat database.
var loose = []string{"identity.chat_people", "identity.chat_questions", "identity.login_attempts", "identity.mail_outbox", "public.billing_events"}

// Count adalah yang akan hilang. Token mengikat persetujuan ke isi yang dilihat orangnya.
type Count struct{ Businesses, People, Sales, Rows int64 }

func (c Count) Token() string { return fmt.Sprintf("%d-%d-%d", c.Businesses, c.People, c.Rows) }

var ErrChanged = errors.New("isinya berubah sejak dihitung. Hitung lagi dulu")

// tables membagi semua tabel. Yang kosongkan: tenants, akun orang, dan semua yang menempel ke keduanya.
func tables(ctx context.Context, tx pgx.Tx) (wipe []string, err error) {
	rows, err := tx.Query(ctx, `
WITH RECURSIVE near(o) AS (
  SELECT c.oid FROM pg_class c WHERE c.oid IN ('public.tenants'::regclass, 'identity.users'::regclass)
  UNION SELECT k.conrelid FROM pg_constraint k JOIN near ON k.confrelid = near.o WHERE k.contype = 'f'
)
SELECT n.nspname || '.' || c.relname, EXISTS (SELECT 1 FROM near WHERE o = c.oid)
  OR EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r', 'p') AND NOT c.relispartition AND n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg\_%' ORDER BY 1`)
	if err != nil {
		return nil, err
	}
	var name string
	var near bool
	var odd []string
	_, err = pgx.ForEachRow(rows, []any{&name, &near}, func() error {
		switch {
		case kept[name] && near:
			odd = append(odd, name+" (disimpan, tapi menempel ke usaha)")
		case near || slices.Contains(loose, name):
			wipe = append(wipe, name)
		case !kept[name] && !strings.HasPrefix(name, "public.goose_"):
			odd = append(odd, name)
		}
		return nil
	})
	if err == nil && len(odd) > 0 {
		err = errors.New("belum diputuskan boleh dikosongkan atau tidak: " + strings.Join(odd, ", "))
	}
	return wipe, err
}

func quoted(name string) string { return pgx.Identifier(strings.SplitN(name, ".", 2)).Sanitize() }

// realMoney mencari tanda uang atau layanan sungguhan. Satu saja cukup buat menolak.
func realMoney(ctx context.Context, tx pgx.Tx, wipe []string) error {
	var found []string
	ask := func(what, sql string) error {
		var yes bool
		if err := tx.QueryRow(ctx, "SELECT EXISTS ("+sql+")").Scan(&yes); err != nil {
			return err
		}
		if yes {
			found = append(found, what)
		}
		return nil
	}
	for _, name := range wipe {
		if name == "public.billing_events" {
			continue
		}
		var has bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass($1) AND attname = 'provider' AND NOT attisdropped)`, name).Scan(&has); err != nil {
			return err
		}
		if has {
			if err := ask("penyedia asli di "+name, "SELECT 1 FROM "+quoted(name)+" WHERE provider NOT IN ('fake', 'saldo')"); err != nil {
				return err
			}
		}
	}
	if err := errors.Join(
		ask("tagihan yang dibayar bukan lewat simulasi", `SELECT 1 FROM public.billing_events WHERE provider NOT IN ('fake', 'saldo') AND amount > 0`),
		ask("uang yang sudah dikirim ke pelanggan", `SELECT 1 FROM public.withdrawals WHERE status = 'sent'`),
	); err != nil {
		return err
	}
	if len(found) > 0 {
		return errors.New("ada tanda uang sungguhan: " + strings.Join(found, ", ") + ". Tidak ada yang dihapus")
	}
	return nil
}

func count(ctx context.Context, tx pgx.Tx, wipe []string) (c Count, err error) {
	for _, name := range wipe {
		var n int64
		if err = tx.QueryRow(ctx, "SELECT count(*) FROM "+quoted(name)).Scan(&n); err != nil {
			return c, err
		}
		c.Rows += n
		switch name {
		case "public.tenants":
			c.Businesses = n
		case "identity.users":
			c.People = n
		case "public.sales":
			c.Sales = n
		}
	}
	return c, nil
}

// Close menghitung kalau token kosong. Kalau diisi, mengosongkan, asal isinya masih sama persis dengan yang dihitung.
func Close(ctx context.Context, conn *pgx.Conn, token string) (c Count, err error) {
	err = pgx.BeginFunc(ctx, conn, func(tx pgx.Tx) error {
		// Akun yang dibatasi per usaha melihat semuanya kosong, dan hitungannya jadi bohong.
		var all bool
		if err := tx.QueryRow(ctx, `SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname = current_user`).Scan(&all); err != nil {
			return err
		}
		if !all {
			return errors.New("harus memakai akun pengelola database")
		}
		if _, err := tx.Exec(ctx, `SET LOCAL lock_timeout = '20s'`); err != nil {
			return err
		}
		wipe, err := tables(ctx, tx)
		if err != nil {
			return err
		}
		list := make([]string, len(wipe))
		for i, x := range wipe {
			list[i] = quoted(x)
		}
		if token != "" {
			// Dikunci sebelum dihitung, supaya tidak ada yang masuk di antaranya.
			if _, err = tx.Exec(ctx, "LOCK TABLE "+strings.Join(list, ", ")+" IN ACCESS EXCLUSIVE MODE"); err != nil {
				return err
			}
		}
		if err = realMoney(ctx, tx, wipe); err != nil {
			return err
		}
		if c, err = count(ctx, tx, wipe); err != nil || token == "" {
			return err
		}
		if c.Token() != token {
			return ErrChanged
		}
		// Fotonya di R2 tidak ikut terhapus oleh TRUNCATE, jadi berkasnya didaftarkan dulu. Server pelanggan yang menghapusnya.
		if _, err = tx.Exec(ctx, `INSERT INTO identity.photo_drops (name, place, after)
			SELECT stored, tenant_id, now() FROM public.attendance_photos WHERE stored IS NOT NULL UNION ALL SELECT stored, tenant_id, now() FROM public.store_images WHERE stored IS NOT NULL
			ON CONFLICT (name) DO UPDATE SET after = now()`); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, `UPDATE identity.photo_drops SET after = now() WHERE after > now()`); err != nil {
			return err
		}
		// Tanpa CASCADE: kalau ada tabel lain yang menempel, database menolak dan semuanya batal. Nomor urutnya tetap lanjut, jadi nomor tagihan tidak pernah kembar.
		if _, err = tx.Exec(ctx, "TRUNCATE "+strings.Join(list, ", ")+" CONTINUE IDENTITY"); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `INSERT INTO backoffice.log (member_name, menu, action, body, request_id) VALUES ('Perintah server', 'sistem', 'hapus', $1, 'masa-uji')`,
			fmt.Sprintf("Tutup masa uji: %d usaha dan %d akun percobaan dihapus", c.Businesses, c.People))
		return err
	})
	return c, err
}
