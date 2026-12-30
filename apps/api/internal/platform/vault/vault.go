// Package vault membuat dan membuka cadangan seluruh database. Isinya perintah SQL biasa yang dipadatkan, lalu dikunci sebelum menyentuh disk.
package vault

import (
	"bufio"
	"compress/gzip"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	magic = "BTBK1\n"
	block = 1 << 20
	first = "-- cadangan bantuumkm 1"
	last  = "-- selesai "
)

// Vault menyimpan di Dir. Kuncinya beda dari SECRET_KEY, jadi satu kunci yang bocor tidak membuka semuanya.
type Vault struct {
	url string
	key []byte
	Dir string
}

func New(url, key, dir string) (*Vault, error) {
	raw, err := base64.StdEncoding.DecodeString(key)
	if err != nil || len(raw) != 32 {
		return nil, errors.New("BACKUP_KEY harus 32 byte acak dalam base64")
	}
	if url == "" || dir == "" {
		return nil, errors.New("BACKUP_DATABASE_URL dan BACKUP_DIR harus diisi berdua")
	}
	if err = os.MkdirAll(dir, 0o700); err != nil {
		return nil, fmt.Errorf("BACKUP_DIR tidak bisa dipakai: %w", err)
	}
	return &Vault{url, raw, dir}, nil
}

// Report adalah isi satu cadangan. Digest-nya sidik berkas yang sudah terkunci.
type Report struct {
	Tables int
	Rows   int64
	Bytes  int64
	Digest string
	Head   Head
}

type Head struct {
	At       time.Time        `json:"waktu"`
	Postgres string           `json:"postgres"`
	Versions map[string]int64 `json:"versi"`
}

type tail struct {
	Tables int   `json:"tabel"`
	Rows   int64 `json:"baris"`
}

// Yang tidak ikut: sesi dan kode sekali pakai, supaya cadangan lama tidak menghidupkan lagi sesi yang sudah dicabut. Catatan versinya disimpan di kepala berkas.
var skipped = []string{"identity.sessions", "identity.app_sessions", "identity.app_keys", "identity.app_challenges", "identity.push_devices", "identity.push_outbox", "identity.email_codes", "identity.wa_codes", "identity.chat_people", "identity.chat_questions", "identity.recovery_helps", "identity.login_attempts", "identity.mail_outbox", "backoffice.sessions", "backoffice.attempts", "backoffice.invites", "backoffice.samples"}

const tables = `SELECT format('%I.%I', n.nspname, c.relname), string_agg(format('%I', a.attname), ', ' ORDER BY a.attnum), n.nspname || '.' || c.relname = ANY($1)
	FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_attribute a ON a.attrelid = c.oid
	WHERE c.relkind = 'r' AND n.nspname !~ '^(pg_|information_schema$)' AND c.relname !~ '^goose_' AND a.attnum > 0 AND NOT a.attisdropped AND a.attgenerated = ''
	GROUP BY c.oid, n.nspname, c.relname ORDER BY c.oid`

func versions(ctx context.Context, q interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
	QueryRow(context.Context, string, ...any) pgx.Row
}) (map[string]int64, error) {
	rows, err := q.Query(ctx, `SELECT format('%I.%I', n.nspname, c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'r' AND c.relname ~ '^goose_' ORDER BY 1`)
	if err != nil {
		return nil, err
	}
	names, err := pgx.CollectRows(rows, pgx.RowTo[string])
	out := map[string]int64{}
	for _, n := range names {
		var v int64
		if err = errors.Join(err, q.QueryRow(ctx, "SELECT coalesce(max(version_id) FILTER (WHERE is_applied), 0) FROM "+n).Scan(&v)); err != nil {
			return nil, err
		}
		out[n] = v
	}
	return out, err
}

func (v *Vault) connect(ctx context.Context, url string) (*pgx.Conn, error) {
	cfg, err := pgx.ParseConfig(url)
	if err != nil {
		return nil, errors.New("alamat database cadangan tidak bisa dibaca")
	}
	cfg.ConnectTimeout = 5 * time.Second
	for k, x := range map[string]string{"client_encoding": "UTF8", "DateStyle": "ISO, YMD", "IntervalStyle": "iso_8601", "extra_float_digits": "3"} {
		cfg.RuntimeParams[k] = x
	}
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		return nil, errors.New("database tidak bisa dibuka buat cadangan")
	}
	return conn, nil
}

// Save menyalin semuanya dari satu detik yang sama. Berkasnya baru memakai nama aslinya sesudah utuh.
func (v *Vault) Save(ctx context.Context, name string) (r Report, err error) {
	conn, err := v.connect(ctx, v.url)
	if err != nil {
		return r, err
	}
	defer conn.Close(context.WithoutCancel(ctx))
	part := filepath.Join(v.Dir, name+".part")
	f, err := os.OpenFile(part, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		return r, err
	}
	defer func() {
		if err = errors.Join(err, f.Close()); err != nil {
			_ = os.Remove(part)
			return
		}
		err = os.Rename(part, filepath.Join(v.Dir, name))
	}()
	digest := sha256.New()
	out := &counter{w: io.MultiWriter(f, digest)}
	lock, err := v.lock(out)
	if err != nil {
		return r, err
	}
	zip := gzip.NewWriter(lock)
	w := bufio.NewWriterSize(zip, 64<<10)
	err = pgx.BeginTxFunc(ctx, conn, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error { return dump(ctx, tx, w, &r) })
	if err = errors.Join(err, w.Flush(), zip.Close(), lock.Close(), f.Sync()); err != nil {
		return r, err
	}
	r.Bytes, r.Digest = out.n, hex.EncodeToString(digest.Sum(nil))
	return r, nil
}

func dump(ctx context.Context, tx pgx.Tx, w *bufio.Writer, r *Report) (err error) {
	r.Head.At = time.Now().UTC()
	if err = tx.QueryRow(ctx, "SHOW server_version").Scan(&r.Head.Postgres); err != nil {
		return err
	}
	if r.Head.Versions, err = versions(ctx, tx); err != nil {
		return err
	}
	head, err := json.Marshal(r.Head)
	if err != nil {
		return err
	}
	fmt.Fprintf(w, "%s\n-- %s\nSET session_replication_role = replica;\n", first, head)
	rows, err := tx.Query(ctx, tables, skipped)
	if err != nil {
		return err
	}
	var list [][2]string
	var name, columns string
	var skip bool
	if _, err = pgx.ForEachRow(rows, []any{&name, &columns, &skip}, func() error {
		if !skip {
			list = append(list, [2]string{name, columns})
		}
		return nil
	}); err != nil {
		return err
	}
	for _, t := range list {
		fmt.Fprintf(w, "COPY %s (%s) FROM stdin;\n", t[0], t[1])
		// RLS sengaja tidak dimatikan: akun yang tidak boleh melihat semuanya harus gagal, bukan diam-diam menyalin sebagian.
		tag, err := tx.Conn().PgConn().CopyTo(ctx, w, fmt.Sprintf("COPY %s (%s) TO STDOUT", t[0], t[1]))
		if err != nil {
			return fmt.Errorf("tabel %s: %w", t[0], err)
		}
		w.WriteString("\\.\n")
		r.Tables++
		r.Rows += tag.RowsAffected()
	}
	rows, err = tx.Query(ctx, `SELECT format('SELECT setval(%L, %s);', format('%I.%I', schemaname, sequencename), last_value) FROM pg_sequences WHERE last_value IS NOT NULL AND sequencename !~ '^goose_' ORDER BY 1`)
	if err != nil {
		return err
	}
	var line string
	if _, err = pgx.ForEachRow(rows, []any{&line}, func() error { _, err := w.WriteString(line + "\n"); return err }); err != nil {
		return err
	}
	end, err := json.Marshal(tail{r.Tables, r.Rows})
	if err != nil {
		return err
	}
	_, err = w.WriteString(last + string(end) + "\n")
	return err
}

// Path menolak nama yang keluar dari foldernya.
func (v *Vault) Path(name string) (string, error) {
	if name == "" || name != filepath.Base(name) || strings.HasPrefix(name, ".") {
		return "", errors.New("nama berkas cadangan tidak sah")
	}
	return filepath.Join(v.Dir, name), nil
}

func (v *Vault) Drop(name string) error {
	at, err := v.Path(name)
	if err != nil {
		return err
	}
	if err = os.Remove(at); errors.Is(err, os.ErrNotExist) {
		return nil
	}
	return err
}

// Check membuka dan membaca ulang seluruh isinya. Satu byte yang berubah langsung ketahuan.
func (v *Vault) Check(name string) (Report, error) {
	at, err := v.Path(name)
	if err != nil {
		return Report{}, err
	}
	return v.read(at, func(_ string, rows io.Reader) error { _, err := io.Copy(io.Discard, rows); return err }, func(string) error { return nil })
}

func (v *Vault) read(at string, table func(command string, rows io.Reader) error, command func(string) error) (r Report, err error) {
	f, err := os.Open(at)
	if err != nil {
		return r, errors.New("berkas cadangannya tidak ada")
	}
	defer f.Close()
	digest := sha256.New()
	in := &tee{r: f, w: digest}
	open, err := v.unlock(in)
	if err != nil {
		return r, err
	}
	zip, err := gzip.NewReader(open)
	if err != nil {
		return r, fmt.Errorf("isi cadangannya rusak: %w", err)
	}
	b := bufio.NewReaderSize(zip, 64<<10)
	line := func() string {
		if err != nil {
			return ""
		}
		var s string
		s, err = b.ReadString('\n')
		return strings.TrimSuffix(s, "\n")
	}
	if line() != first {
		return r, errors.New("ini bukan cadangan BantuUMKM")
	}
	if err = json.Unmarshal([]byte(strings.TrimPrefix(line(), "-- ")), &r.Head); err != nil {
		return r, err
	}
	for {
		s := line()
		if err != nil {
			return r, fmt.Errorf("cadangannya terpotong: %w", err)
		}
		switch {
		case strings.HasPrefix(s, "COPY "):
			rows := &copied{b: b, start: true}
			if err = table(strings.TrimSuffix(s, ";"), rows); err != nil {
				return r, err
			}
			if !rows.done {
				return r, errors.New("cadangannya terpotong di tengah tabel")
			}
			r.Tables, r.Rows = r.Tables+1, r.Rows+rows.n
		case strings.HasPrefix(s, last):
			var want tail
			if err = json.Unmarshal([]byte(s[len(last):]), &want); err != nil {
				return r, err
			}
			if want != (tail{r.Tables, r.Rows}) {
				return r, errors.New("jumlah isi cadangannya tidak cocok")
			}
			// Dibaca sampai habis, supaya bagian penutup yang terkunci ikut diperiksa.
			if _, err = io.Copy(io.Discard, b); err != nil {
				return r, err
			}
			if _, err = io.Copy(io.Discard, open); err != nil {
				return r, err
			}
			r.Bytes, r.Digest = in.n, hex.EncodeToString(digest.Sum(nil))
			return r, nil
		case strings.HasPrefix(s, "SELECT setval("):
			if err = command(s); err != nil {
				return r, err
			}
		case s == "SET session_replication_role = replica;":
		default:
			return r, errors.New("ada baris cadangan yang tidak dikenal")
		}
	}
}

// Restore cuma mau mengisi database kosong yang versinya sama. Tidak pernah menimpa database yang sudah ada orangnya.
func (v *Vault) Restore(ctx context.Context, at, url string) (r Report, err error) {
	conn, err := v.connect(ctx, url)
	if err != nil {
		return r, err
	}
	defer conn.Close(context.WithoutCancel(ctx))
	// Dibaca utuh dulu, supaya berkas yang rusak ketahuan sebelum menyentuh databasenya.
	whole, err := v.read(at, func(_ string, rows io.Reader) error { _, err := io.Copy(io.Discard, rows); return err }, func(string) error { return nil })
	if err != nil {
		return r, err
	}
	err = pgx.BeginFunc(ctx, conn, func(tx pgx.Tx) error {
		now, err := versions(ctx, tx)
		if err != nil {
			return err
		}
		if fmt.Sprint(now) != fmt.Sprint(whole.Head.Versions) {
			return fmt.Errorf("versi database %v beda dari cadangannya %v. Jalankan migrasi dari versi aplikasi yang sama dulu", now, whole.Head.Versions)
		}
		var people bool
		if err = tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM identity.users) OR EXISTS (SELECT 1 FROM tenants) OR EXISTS (SELECT 1 FROM backoffice.members)`).Scan(&people); err != nil {
			return err
		}
		if people {
			return errors.New("databasenya sudah ada isinya. Pulihkan cuma ke database baru yang kosong")
		}
		if _, err = tx.Exec(ctx, "SET LOCAL session_replication_role = replica"); err != nil {
			return errors.New("akun pemulihnya harus akun pengelola database")
		}
		rows, err := tx.Query(ctx, tables, skipped)
		if err != nil {
			return err
		}
		var name, columns string
		var skip bool
		names := []string{}
		if _, err = pgx.ForEachRow(rows, []any{&name, &columns, &skip}, func() error { names = append(names, name); return nil }); err != nil {
			return err
		}
		if _, err = tx.Exec(ctx, "TRUNCATE "+strings.Join(names, ", ")); err != nil {
			return err
		}
		r, err = v.read(at, func(command string, rows io.Reader) error {
			_, err := tx.Conn().PgConn().CopyFrom(ctx, rows, command)
			return err
		}, func(s string) error { _, err := tx.Exec(ctx, s); return err })
		return err
	})
	return r, err
}

// copied adalah isi satu tabel, sampai baris penutupnya.
type copied struct {
	b           *bufio.Reader
	rest        []byte
	n           int64
	start, done bool
}

func (c *copied) Read(p []byte) (int, error) {
	if len(c.rest) == 0 {
		if c.done {
			return 0, io.EOF
		}
		part, err := c.b.ReadSlice('\n')
		if err != nil && !errors.Is(err, bufio.ErrBufferFull) {
			return 0, io.ErrUnexpectedEOF
		}
		if c.start && string(part) == "\\.\n" {
			c.done = true
			return 0, io.EOF
		}
		if c.start = err == nil; c.start {
			c.n++
		}
		// Potongannya cuma berlaku sampai pembacaan berikutnya, dan itu baru terjadi sesudah ini habis.
		c.rest = part
	}
	n := copy(p, c.rest)
	c.rest = c.rest[n:]
	return n, nil
}

type counter struct {
	w io.Writer
	n int64
}

func (c *counter) Write(p []byte) (int, error) {
	n, err := c.w.Write(p)
	c.n += int64(n)
	return n, err
}

type tee struct {
	r io.Reader
	w io.Writer
	n int64
}

func (t *tee) Read(p []byte) (int, error) {
	n, err := t.r.Read(p)
	t.n += int64(n)
	t.w.Write(p[:n])
	return n, err
}

/* Kunci. Tiap berkas punya kunci turunan sendiri, dan tiap potongan memuat nomornya, jadi potongannya tidak bisa ditukar, dibuang, atau dipotong. */

func (v *Vault) cipher(salt []byte) (cipher.AEAD, error) {
	key, err := hkdf.Key(sha256.New, v.key, salt, "bantu:backup:v1", 32)
	if err != nil {
		return nil, err
	}
	b, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCM(b)
}

func nonce(n uint64, end bool) []byte {
	out := make([]byte, 12)
	binary.BigEndian.PutUint64(out, n)
	if end {
		out[11] = 1
	}
	return out
}

type locker struct {
	w    io.Writer
	aead cipher.AEAD
	buf  []byte
	n    uint64
}

func (v *Vault) lock(w io.Writer) (*locker, error) {
	salt := make([]byte, 32)
	rand.Read(salt)
	a, err := v.cipher(salt)
	if err == nil {
		_, err = w.Write(append([]byte(magic), salt...))
	}
	return &locker{w: w, aead: a, buf: make([]byte, 0, block)}, err
}

func (l *locker) Write(p []byte) (int, error) {
	total := len(p)
	for len(p) > 0 {
		if len(l.buf) == block {
			if err := l.flush(false); err != nil {
				return 0, err
			}
		}
		n := min(block-len(l.buf), len(p))
		l.buf, p = append(l.buf, p[:n]...), p[n:]
	}
	return total, nil
}

func (l *locker) flush(end bool) error {
	sealed := l.aead.Seal(nil, nonce(l.n, end), l.buf, nil)
	l.n, l.buf = l.n+1, l.buf[:0]
	_, err := l.w.Write(sealed)
	return err
}

func (l *locker) Close() error { return l.flush(true) }

type opener struct {
	r    *bufio.Reader
	aead cipher.AEAD
	buf  []byte
	n    uint64
	end  bool
}

func (v *Vault) unlock(r io.Reader) (*opener, error) {
	head := make([]byte, len(magic)+32)
	if _, err := io.ReadFull(r, head); err != nil || string(head[:len(magic)]) != magic {
		return nil, errors.New("ini bukan cadangan BantuUMKM")
	}
	a, err := v.cipher(head[len(magic):])
	return &opener{r: bufio.NewReaderSize(r, block+64), aead: a}, err
}

func (o *opener) Read(p []byte) (int, error) {
	for len(o.buf) == 0 {
		if o.end {
			return 0, io.EOF
		}
		sealed := make([]byte, block+o.aead.Overhead())
		n, err := io.ReadFull(o.r, sealed)
		if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) {
			return 0, errors.New("cadangannya terpotong")
		}
		if _, err = o.r.Peek(1); err != nil {
			o.end = true
		}
		if o.buf, err = o.aead.Open(nil, nonce(o.n, o.end), sealed[:n], nil); err != nil {
			return 0, errors.New("kuncinya beda atau isinya sudah berubah")
		}
		o.n++
	}
	n := copy(p, o.buf)
	o.buf = o.buf[n:]
	return n, nil
}
