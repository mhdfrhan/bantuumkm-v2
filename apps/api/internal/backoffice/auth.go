package backoffice

import (
	"context"
	"errors"
	"net/netip"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/identity"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/secret"
	"bantuumkm/api/internal/settings"
)

const (
	minPassword    = 12
	backupCodes    = 10
	backupLength   = 10
	maxTries       = 5
	maxTriesFromIP = 20
)

// Visit adalah siapa yang mengetuk pintu, sebelum terbukti orangnya. Give diisi kalau cookienya harus diganti, Drop kalau harus dibuang.
type Visit struct {
	Token   identity.Token
	IP      netip.Addr
	Request string
	Give    identity.Token
	Drop    bool
}

func totpPurpose(member uuid.UUID) string { return "team.totp:" + member.String() }

// try mencatat percobaan sebelum hasilnya diketahui, jadi tebakan yang dikirim bersamaan ikut terhitung.
func (s *Service) try(ctx context.Context, purpose, account string, ip netip.Addr) (id int64, err error) {
	key := s.Box.Fingerprint("team.try", account)
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		if err := q.TeamLockKeys(ctx, dbgen.TeamLockKeysParams{Purpose: purpose, AccountKey: key, Ip: ip}); err != nil {
			return err
		}
		n, err := q.CountTeamAttempts(ctx, dbgen.CountTeamAttemptsParams{Purpose: purpose, AccountKey: key, Ip: ip})
		if err != nil {
			return err
		}
		if n.Account >= maxTries || n.FromIp >= maxTriesFromIP {
			return refuse("terlalu_sering", "Kebanyakan salah. Coba lagi 15 menit lagi.")
		}
		id, err = q.InsertTeamAttempt(ctx, dbgen.InsertTeamAttemptParams{Purpose: purpose, AccountKey: key, Ip: ip})
		return err
	})
	return id, err
}

var badLogin = refuse("masuk_salah", "Email atau kata sandinya belum cocok.")

// login cuma membuka langkah kedua. Belum ada data apa pun yang bisa dibuka sebelum kodenya benar.
func (s *Service) login(ctx context.Context, v *Visit, email, password string) error {
	email = strings.ToLower(strings.TrimSpace(email))
	if len(email) > 254 || len(password) > 1024 {
		return badLogin
	}
	try, err := s.try(ctx, "login", email, v.IP)
	if err != nil {
		return err
	}
	var m dbgen.BackofficeMember
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) { m, err = q.FindMemberByEmail(ctx, email); return err })
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	hash := identity.DummyHash
	if m.PasswordHash != nil {
		hash = *m.PasswordHash
	}
	ok, err := identity.VerifyPassword(ctx, password, hash)
	if err != nil {
		return err
	}
	if !ok || m.PasswordHash == nil {
		return badLogin
	}
	v.Give = identity.NewToken()
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		if v.Token != "" {
			if err := q.EndTeamSession(ctx, v.Token.Hash()); err != nil {
				return err
			}
		}
		return errors.Join(q.TeamAttemptWorked(ctx, try), q.InsertTeamSession(ctx, dbgen.InsertTeamSessionParams{TokenHash: v.Give.Hash(), MemberID: m.ID}))
	})
}

// prove memeriksa kode autentikator, atau kode cadangan kalau boleh. Kode yang sama tidak pernah berlaku dua kali.
func (s *Service) prove(ctx context.Context, v *Visit, m dbgen.BackofficeMember, code string, spare bool, fn func(*dbgen.Queries) error) error {
	code = strings.ToUpper(strings.NewReplacer(" ", "", "-", "").Replace(code))
	try, err := s.try(ctx, "code", m.ID.String(), v.IP)
	if err != nil {
		return err
	}
	bad := wrong("kode", "Kodenya belum cocok.")
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		switch len(code) {
		case 6:
			plain, err := s.Box.Open(totpPurpose(m.ID), m.SealedSecret)
			if err != nil {
				return err
			}
			step, ok := identity.MatchTOTP(plain, code, s.Now(), m.LastStep)
			if !ok {
				return bad
			}
			if n, err := q.UseMemberStep(ctx, dbgen.UseMemberStepParams{ID: m.ID, LastStep: step}); err != nil || n == 0 {
				return errors.Join(err, bad)
			}
		case backupLength:
			if !spare {
				return bad
			}
			if n, err := q.UseMemberCode(ctx, dbgen.UseMemberCodeParams{MemberID: m.ID, CodeHash: s.Box.Fingerprint("team.backup:"+m.ID.String(), code)}); err != nil || n == 0 {
				return errors.Join(err, bad)
			}
		default:
			return bad
		}
		if err := q.TeamAttemptWorked(ctx, try); err != nil {
			return err
		}
		return fn(q)
	})
}

func (s *Service) session(ctx context.Context, t identity.Token) (row dbgen.FindTeamSessionRow, err error) {
	if t == "" {
		return row, signedNo
	}
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) { row, err = q.FindTeamSession(ctx, t.Hash()); return err })
	if errors.Is(err, pgx.ErrNoRows) {
		err = signedNo
	}
	return row, err
}

// enterCode menyelesaikan langkah kedua. Tokennya selalu baru, jadi token yang bocor sebelum masuk tidak ada gunanya.
func (s *Service) enterCode(ctx context.Context, v *Visit, code string) error {
	row, err := s.session(ctx, v.Token)
	if err != nil {
		return refuse("belum_masuk", "Kelamaan. Isi email dan kata sandi lagi ya.")
	}
	if row.SignedIn {
		return signedNo
	}
	m := row.BackofficeMember
	next := identity.NewToken()
	err = s.prove(ctx, v, m, code, true, func(q *dbgen.Queries) error {
		if err := errors.Join(q.EndTeamSession(ctx, v.Token.Hash()), q.InsertTeamSession(ctx, dbgen.InsertTeamSessionParams{TokenHash: next.Hash(), MemberID: m.ID, SignedIn: true}), q.MemberSignedIn(ctx, m.ID)); err != nil {
			return err
		}
		item := m.ID.String()
		_, err := q.InsertLog(ctx, dbgen.InsertLogParams{MemberID: &m.ID, MemberName: m.Name, Menu: "tim", Action: "masuk", Item: &item, Body: m.Name + " masuk ke admin", RequestID: v.Request})
		return err
	})
	if err == nil {
		v.Give, v.Token = next, next
	}
	return err
}

// freshCode membuka layar yang terkunci dan mengizinkan tindakan penting selama beberapa menit.
func (s *Service) freshCode(ctx context.Context, v *Visit, code string) error {
	row, err := s.session(ctx, v.Token)
	if err != nil {
		return err
	}
	if !row.SignedIn {
		return signedNo
	}
	return s.prove(ctx, v, row.BackofficeMember, code, false, func(q *dbgen.Queries) error {
		return q.TouchTeamSession(ctx, dbgen.TouchTeamSessionParams{TokenHash: v.Token.Hash(), Coded: true})
	})
}

func (s *Service) logout(ctx context.Context, v *Visit) error {
	v.Drop = true
	if v.Token == "" {
		return nil
	}
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return q.EndTeamSession(ctx, v.Token.Hash()) })
}

// info menjawab sesi yang sedang dipakai tanpa memperpanjangnya, jadi layar yang ditinggal tetap terkunci sendiri.
func (s *Service) info(ctx context.Context, v *Visit) (out SessionInfo, err error) {
	err = s.enter(ctx, v, rule{passive: true, locked: true}, func(d *Desk, locked bool) error {
		out = SessionInfo{Member: member(d.me), Role: d.role, Locked: locked, Minutes: d.set.Int("sesi_admin")}
		return nil
	})
	return out, err
}

func member(m dbgen.BackofficeMember) Member {
	return Member{ID: m.ID, Name: m.Name, Email: m.Email, Role: m.RoleID, Active: m.Active, Last: m.LastLoginAt}
}

type rule struct {
	write   bool // mengunci antrean tim, karena ada yang diubah
	passive bool // tidak dihitung sebagai gerakan
	locked  bool // tetap dijawab waktu layarnya terkunci
}

// enter membuktikan sesinya, lalu menjalankan fn di satu transaksi. Yang gagal tidak meninggalkan apa pun.
func (s *Service) enter(ctx context.Context, v *Visit, r rule, fn func(*Desk, bool) error) error {
	if v.Token == "" {
		return signedNo
	}
	d := &Desk{svc: s, ctx: ctx, now: s.Now(), request: v.Request}
	err := s.DB.Team(ctx, func(tx pgx.Tx, q *dbgen.Queries) error {
		d.tx, d.Queries = tx, q
		if r.write {
			if err := q.LockTeam(ctx); err != nil {
				return err
			}
		}
		row, err := q.FindTeamSession(ctx, v.Token.Hash())
		if errors.Is(err, pgx.ErrNoRows) || (err == nil && !row.SignedIn) {
			return signedNo
		}
		if err != nil {
			return err
		}
		if err = d.reload(); err != nil {
			return err
		}
		d.me = row.BackofficeMember
		var ok bool
		if d.role, ok = d.findRole(d.me.RoleID); !ok {
			return refuse("belum_masuk", "Akunmu udah nggak aktif.")
		}
		locked := d.now.Sub(row.ActiveAt) > d.set.Minutes("sesi_admin")
		if locked && !r.locked {
			return lockedNo
		}
		d.coded = row.CodeAt != nil && d.now.Sub(*row.CodeAt) < d.set.Minutes("kode_admin")
		if !r.passive && d.now.Sub(row.ActiveAt) > 20*time.Second {
			if err = q.TouchTeamSession(ctx, dbgen.TouchTeamSessionParams{TokenHash: v.Token.Hash()}); err != nil {
				return err
			}
		}
		return fn(d, locked)
	})
	if err != nil {
		return translate(err)
	}
	if d.dirty {
		settings.Use(d.edits)
	}
	for _, f := range d.after {
		f(ctx)
	}
	return nil
}

/* Undangan */

// invite membuat tautan sekali pakai. Yang sudah pernah siap berarti akunnya dipasang ulang, misalnya HP-nya hilang.
func (d *Desk) invite(id uuid.UUID) (any, error) {
	m, err := d.FindMember(d.ctx, id)
	if err != nil {
		return nil, err
	}
	role, ok := d.findRole(m.RoleID)
	switch {
	case m.ID == d.me.ID:
		return nil, forbid("Akunmu sendiri dipasang ulang sama Admin Utama yang lain.")
	case m.DeletedAt != nil || !m.Active || !ok:
		return nil, forbid("Aktifin dulu orangnya.")
	case !mayGive(d.role, role):
		return nil, forbid("Perannya lebih tinggi dari punyamu.")
	case m.ReadyAt != nil && !d.can("tim", "atur"):
		return nil, noAccess
	}
	token, err := invite(d.ctx, d.svc, d.Queries, m.ID)
	if err != nil {
		return nil, err
	}
	text := "Bikin tautan undangan buat " + m.Name
	if m.ReadyAt != nil {
		text = "Bikin tautan pasang ulang akun buat " + m.Name
	}
	_, err = d.log(line{menu: "tim", collection: "anggota", item: m.ID.String(), action: "ubah", text: text})
	return map[string]string{"kode": string(token)}, err
}

func invite(ctx context.Context, s *Service, q *dbgen.Queries, member uuid.UUID) (identity.Token, error) {
	token := identity.NewToken()
	return token, errors.Join(q.DropInvites(ctx, member), q.InsertInvite(ctx, dbgen.InsertInviteParams{TokenHash: token.Hash(), MemberID: member, SealedSecret: s.Box.Seal(totpPurpose(member), identity.NewTOTPSecret())}))
}

var badInvite = refuse("tidak_ada", "Undangannya udah nggak berlaku. Minta yang baru ke Admin Utama.")

func (s *Service) findInvite(ctx context.Context, v *Visit, code string) (row dbgen.FindInviteRow, secretKey []byte, err error) {
	if len(code) != 43 {
		return row, nil, badInvite
	}
	try, err := s.try(ctx, "invite", code, v.IP)
	if err != nil {
		return row, nil, err
	}
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) (err error) {
		if row, err = q.FindInvite(ctx, identity.Token(code).Hash()); err != nil {
			return err
		}
		return q.TeamAttemptWorked(ctx, try)
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return row, nil, badInvite
	}
	if err != nil {
		return row, nil, err
	}
	secretKey, err = s.Box.Open(totpPurpose(row.MemberID), row.SealedSecret)
	return row, secretKey, err
}

func (s *Service) openInvite(ctx context.Context, v *Visit, code string) (any, error) {
	row, key, err := s.findInvite(ctx, v, code)
	if err != nil {
		return nil, err
	}
	return map[string]string{"nama": row.Name, "email": row.Email, "kunci": identity.TOTPText(key), "alamat": identity.TOTPURI(key, "Admin "+row.Email)}, nil
}

func (s *Service) setUp(ctx context.Context, v *Visit, code, password, digits string) (any, error) {
	row, key, err := s.findInvite(ctx, v, code)
	if err != nil {
		return nil, err
	}
	fields := map[string]string{}
	name, _, _ := strings.Cut(row.Email, "@")
	switch m := identity.PasswordProblem(password); {
	case len([]rune(password)) < minPassword:
		fields["sandi"] = "Minimal 12 karakter ya. Boleh satu kalimat pendek."
	case m != "":
		fields["sandi"] = m
	case len(name) >= 4 && strings.Contains(strings.ToLower(password), name):
		fields["sandi"] = "Jangan pakai emailmu, gampang ditebak."
	}
	step, ok := identity.MatchTOTP(key, strings.ReplaceAll(digits, " ", ""), s.Now(), 0)
	if !ok {
		fields["kode"] = "Kodenya belum cocok. Cek jam di HP-mu, terus coba kode berikutnya."
	}
	if err = wrongs(fields); err != nil {
		return nil, err
	}
	hash, err := identity.HashPassword(ctx, password)
	if err != nil {
		return nil, err
	}
	codes, hashes := make([]string, backupCodes), make([][]byte, backupCodes)
	for i := range codes {
		c := secret.Code(backupLength)
		codes[i], hashes[i] = c[:5]+"-"+c[5:], s.Box.Fingerprint("team.backup:"+row.MemberID.String(), c)
	}
	err = s.DB.Identity(ctx, func(q *dbgen.Queries) error {
		if n, err := q.UseInvite(ctx, identity.Token(code).Hash()); err != nil || n == 0 {
			return errors.Join(err, badInvite)
		}
		item := row.MemberID.String()
		_, err := q.InsertLog(ctx, dbgen.InsertLogParams{MemberID: &row.MemberID, MemberName: row.Name, Menu: "tim", Action: "ubah", Item: &item, Body: row.Name + " menyiapkan akunnya", RequestID: v.Request})
		return errors.Join(err, q.EndMemberSessions(ctx, row.MemberID), q.DropMemberCodes(ctx, row.MemberID), q.InsertMemberCodes(ctx, dbgen.InsertMemberCodesParams{MemberID: row.MemberID, Hashes: hashes}),
			q.ReadyMember(ctx, dbgen.ReadyMemberParams{ID: row.MemberID, PasswordHash: &hash, SealedSecret: s.Box.Seal(totpPurpose(row.MemberID), key), LastStep: step}))
	})
	return map[string][]string{"cadangan": codes}, err
}

// Found membuat Admin Utama pertama, atau tautan pasang ulang kalau semua Admin Utama kehilangan HP-nya. Cuma lewat perintah di server.
func (s *Service) Found(ctx context.Context, name, email string) (identity.Token, error) {
	email, err := identity.NormalizeEmail(email)
	if err != nil {
		return "", errors.New("emailnya belum benar")
	}
	if name = cut(name, 60); name == "" {
		return "", errors.New("namanya belum diisi")
	}
	var token identity.Token
	err = s.DB.Team(ctx, func(_ pgx.Tx, q *dbgen.Queries) error {
		if err := q.LockTeam(ctx); err != nil {
			return err
		}
		rows, err := q.ListMembers(ctx)
		if err != nil {
			return err
		}
		id := uuid.New()
		for _, m := range rows {
			if m.Email != email {
				continue
			}
			if m.RoleID != Main {
				return errors.New("email ini dipakai anggota lain yang bukan Admin Utama")
			}
			id = m.ID
		}
		known := false
		for _, m := range rows {
			known = known || m.ID == id
		}
		if !known {
			if err = q.InsertMember(ctx, dbgen.InsertMemberParams{ID: id, Name: name, Email: email, RoleID: Main, Active: true}); err != nil {
				return err
			}
		}
		item := id.String()
		if _, err = q.InsertLog(ctx, dbgen.InsertLogParams{MemberID: &id, MemberName: "Perintah server", Menu: "tim", Action: "tambah", Item: &item, Body: "Bikin tautan Admin Utama buat " + name}); err != nil {
			return err
		}
		token, err = invite(ctx, s, q, id)
		return err
	})
	return token, err
}
