package attendance

import (
	"bytes"
	"context"
	"crypto/hmac"
	"encoding/base64"
	"errors"
	"image/jpeg"
	"net/netip"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/access"
	"bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
	"bantuumkm/api/internal/workspace"
)

type IP = netip.Addr

const (
	photoMin, photoMax = 160, 640
	photoQuality       = 80
)

var (
	needPIN  = problem.Rule("PIN_NEEDED", "Bikin PIN absen dulu, ya.")
	badPIN   = problem.RuleField("BAD_PIN", "PIN-nya belum cocok.", "pin", "PIN-nya belum cocok.")
	badPhoto = problem.RuleField("BAD_PHOTO", "Fotonya nggak kebaca. Ulangi, ya.", "photo", "Fotonya nggak kebaca. Ulangi, ya.")
)

func isPIN(s string) bool {
	return len(s) == 6 && strings.Trim(s, "0123456789") == ""
}

// weak menolak yang paling sering ditebak orang duluan: angka kembar semua, berurutan, dan pola yang diulang.
func weak(s string) bool {
	up, down := true, true
	for i := 1; i < len(s); i++ {
		up, down = up && s[i] == s[i-1]+1, down && s[i] == s[i-1]-1
	}
	return up || down || s == strings.Repeat(s[:1], 6) || s == strings.Repeat(s[:2], 3) || s == strings.Repeat(s[:3], 2)
}

// fingerprint terikat ke orangnya, jadi PIN yang sama milik dua orang tetap terlihat beda di database.
func (s Service) fingerprint(tenant, member uuid.UUID, pin string) []byte {
	return s.Box.Fingerprint("attendance.pin", tenant.String()+"|"+member.String()+"|"+pin)
}

type badge struct {
	member uuid.UUID
	hash   []byte
	photo  bool
}

// badge membaca PIN yang tersimpan. Percobaan baru dihitung sesudah orangnya terbukti karyawan di sini, jadi orang luar tidak bisa mengunci PIN siapa pun.
func (s Service) badge(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID) (b badge, err error) {
	err = s.open(ctx, s.DB, c, tenant, business, workspace.Read(access.AttendanceRead), func(ctx context.Context, r *room) error {
		if err := r.self(); err != nil {
			return err
		}
		if err := r.NotEnded(); err != nil {
			return err
		}
		b.member, b.photo = r.me.ID, r.photo
		x, err := r.FindAttendanceMember(ctx, dbgen.FindAttendanceMemberParams{TenantID: tenant, MembershipID: b.member})
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		b.hash = x.PinHash
		return err
	})
	return b, err
}

// prove mencocokkan PIN. Yang cocok langsung ditandai berhasil, jadi yang PIN-nya benar tidak pernah ikut terkunci.
func (s Service) prove(ctx context.Context, tenant uuid.UUID, b badge, pin string, ip IP) error {
	succeed, err := s.Guard.Attempt(ctx, "attendance_pin", tenant.String()+"|"+b.member.String(), ip)
	if err != nil {
		return err
	}
	if !hmac.Equal(b.hash, s.fingerprint(tenant, b.member, pin)) {
		return badPIN
	}
	return s.DB.Identity(ctx, func(q *dbgen.Queries) error { return succeed(ctx, q) })
}

func (s Service) SetPIN(ctx context.Context, c workspace.Caller, tenant, business uuid.UUID, ip IP, in contract.AttendancePinRequest) error {
	if !isPIN(in.Pin) {
		return problem.Field("pin", "PIN-nya 6 angka.")
	}
	if weak(in.Pin) {
		return problem.Field("pin", "Gampang ditebak. Pilih angka lain, ya.")
	}
	b, err := s.badge(ctx, c, tenant, business)
	if err != nil {
		return err
	}
	if b.hash != nil {
		if in.Current == nil || !isPIN(*in.Current) {
			return problem.Field("current", "Isi PIN yang sekarang.")
		}
		if err := s.prove(ctx, tenant, b, *in.Current, ip); err != nil {
			if errors.Is(err, badPIN) {
				return problem.RuleField("BAD_PIN", "PIN yang sekarang belum cocok.", "current", "PIN yang sekarang belum cocok.")
			}
			return err
		}
	}
	return s.open(ctx, s.DB, c, tenant, business, workspace.Write(access.AttendanceRead), func(ctx context.Context, r *room) error {
		if err := r.unchanged(ctx, b); err != nil {
			return err
		}
		return r.SaveAttendancePin(ctx, dbgen.SaveAttendancePinParams{TenantID: tenant, MembershipID: b.member, PinHash: s.fingerprint(tenant, b.member, in.Pin)})
	})
}

// unchanged menolak kalau PIN-nya baru diganti atau dihapus di antara pemeriksaan dan penyimpanan.
func (r *room) unchanged(ctx context.Context, b badge) error {
	if err := r.self(); err != nil {
		return err
	}
	x, err := r.FindAttendanceMember(ctx, dbgen.FindAttendanceMemberParams{TenantID: r.Tenant, MembershipID: b.member})
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	if r.me.ID != b.member || !bytes.Equal(x.PinHash, b.hash) {
		return problem.Conflict
	}
	return nil
}

func (s Service) ResetPIN(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID) error {
	return s.open(ctx, s.DB, c, tenant, business, workspace.Write(access.AttendanceManage), func(ctx context.Context, r *room) error {
		who, err := r.find(id)
		if err != nil {
			return err
		}
		if !r.manages(who) {
			return problem.Forbidden
		}
		n, err := r.ClearAttendancePin(ctx, dbgen.ClearAttendancePinParams{TenantID: tenant, MembershipID: id})
		if err != nil || n == 0 {
			return err
		}
		return r.audit(ctx, "attendance.pin", who, nil, map[string]any{"reset": true})
	})
}

// clean membaca lalu menggambar ulang fotonya, jadi lokasi, jenis HP, dan isi lain yang menempel di berkasnya tidak ikut tersimpan.
func clean(s string) ([]byte, error) {
	raw, err := base64.StdEncoding.DecodeString(s)
	if err != nil {
		return nil, badPhoto
	}
	// Ukurannya diperiksa sebelum dibuka, supaya berkas kecil yang mengaku raksasa tidak menghabiskan memori.
	size, err := jpeg.DecodeConfig(bytes.NewReader(raw))
	if err != nil || size.Width < photoMin || size.Height < photoMin || size.Width > photoMax || size.Height > photoMax {
		return nil, badPhoto
	}
	img, err := jpeg.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, badPhoto
	}
	var out bytes.Buffer
	if err := jpeg.Encode(&out, img, &jpeg.Options{Quality: photoQuality}); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}

func sealedFor(tenant, record uuid.UUID, moment string) string {
	return "attendance.photo|" + tenant.String() + "|" + record.String() + "|" + moment
}

type proof struct {
	photo  []byte
	reason *string // kenapa tidak ada fotonya
	agree  bool
}

// evidence dibaca cuma kalau fotonya wajib. Kalau tidak wajib, foto yang telanjur terkirim dibuang.
func evidence(in contract.ClockRequest, required bool) (p proof, err error) {
	if !required {
		return p, nil
	}
	if in.Photo != nil && *in.Photo != "" {
		p.agree = in.AgreePhoto != nil && *in.AgreePhoto
		p.photo, err = clean(*in.Photo)
		return p, err
	}
	f := workspace.Form{}
	if in.NoPhotoReason == nil || *in.NoPhotoReason == "" {
		return p, problem.RuleField("PHOTO_NEEDED", "Foto mukanya dulu, ya.", "photo", "Foto mukanya dulu, ya.")
	}
	reason := f.Text("no_photo_reason", *in.NoPhotoReason, 200, "Tulis kenapa nggak bisa foto.")
	p.reason = &reason
	return p, f.Err()
}

func (s Service) Clock(ctx context.Context, c workspace.Caller, tenant, business, key uuid.UUID, ip IP, in contract.ClockRequest) (out contract.AttendanceRecord, err error) {
	if in.Action != "in" && in.Action != "out" {
		return out, problem.Field("action", "Pilih masuk atau pulang.")
	}
	if !isPIN(in.Pin) {
		return out, problem.Field("pin", "PIN-nya 6 angka.")
	}
	b, err := s.badge(ctx, c, tenant, business)
	if err != nil {
		return out, err
	}
	if b.hash == nil {
		return out, needPIN
	}
	if err := s.prove(ctx, tenant, b, in.Pin, ip); err != nil {
		return out, err
	}
	p, err := evidence(in, b.photo)
	if err != nil {
		return out, err
	}
	err = s.open(ctx, s.DB, c, tenant, business, workspace.Write(access.AttendanceRead), func(ctx context.Context, r *room) error {
		if err := r.unchanged(ctx, b); err != nil {
			return err
		}
		// PIN dan foto tidak ikut dicatat di nomor kirimnya.
		id, err := workspace.Once(ctx, r.Place, "attendance.clock", key, in.Action, func() (id uuid.UUID, err error) {
			if r.photo && p.photo == nil && p.reason == nil {
				return id, problem.Conflict // pemilik baru saja mewajibkan foto
			}
			if in.Action == "in" {
				id, err = r.clockIn(ctx, p)
			} else {
				id, err = r.clockOut(ctx, p)
			}
			if err != nil {
				return id, err
			}
			if err := r.DropOldPhotos(ctx, tenant); err != nil || p.photo == nil {
				return id, err
			}
			moment := string(in.Action)
			if err := r.agreed(ctx, p.agree); err != nil {
				return id, err
			}
			return id, r.InsertAttendancePhoto(ctx, dbgen.InsertAttendancePhotoParams{TenantID: tenant, RecordID: id, Moment: moment, Sealed: s.Box.Seal(sealedFor(tenant, id, moment), p.photo), Days: photoDays})
		})
		if err != nil {
			return err
		}
		out, err = r.record(ctx, r.me.ID, id)
		return err
	})
	return out, err
}

// agreed memastikan orangnya sudah setuju difoto sebelum foto pertamanya disimpan.
func (r *room) agreed(ctx context.Context, now bool) error {
	x, err := r.FindAttendanceMember(ctx, dbgen.FindAttendanceMemberParams{TenantID: r.Tenant, MembershipID: r.me.ID})
	if err != nil || x.PhotoAgreedAt != nil {
		return err
	}
	if !now {
		return problem.RuleField("AGREE_NEEDED", "Setujui dulu penyimpanan fotonya, ya.", "agree_photo", "Setujui dulu penyimpanan fotonya, ya.")
	}
	return r.AgreeToPhoto(ctx, dbgen.AgreeToPhotoParams{TenantID: r.Tenant, MembershipID: r.me.ID})
}

func (r *room) running(ctx context.Context) (x dbgen.FindOpenAttendanceRow, found bool, err error) {
	x, err = r.FindOpenAttendance(ctx, dbgen.FindOpenAttendanceParams{TenantID: r.Tenant, BusinessID: r.Business.ID, MembershipID: r.me.ID, After: time.Now().Add(-forgotten)})
	if errors.Is(err, pgx.ErrNoRows) {
		return x, false, nil
	}
	return x, err == nil, err
}

func (r *room) clockIn(ctx context.Context, p proof) (id uuid.UUID, err error) {
	if _, found, err := r.running(ctx); err != nil {
		return id, err
	} else if found {
		return id, problem.Rule("ALREADY_CLOCKED", "Kamu udah absen masuk.")
	}
	b, err := r.branch(ctx, *r.me.OutletID)
	if err != nil {
		return id, err
	}
	if b.RestingAt != nil {
		return id, problem.Rule("OUTLET_RESTING", "Cabang ini lagi diistirahatin.")
	}
	now := time.Now()
	day := b.day(now)
	if x, found, err := r.on(ctx, r.me.ID, day); err != nil {
		return id, err
	} else if found {
		switch x.Kind {
		case "leave":
			return id, problem.Rule("ALREADY_CLOCKED", "Kamu udah ngajuin izin buat hari ini.")
		case "sick":
			return id, problem.Rule("ALREADY_CLOCKED", "Kamu udah ngajuin sakit buat hari ini.")
		}
		return id, problem.Rule("ALREADY_CLOCKED", "Absen hari ini udah beres. Kalau salah, minta dibetulin.")
	}
	id = uuid.New()
	row := dbgen.InsertAttendanceParams{TenantID: r.Tenant, BusinessID: r.Business.ID, OutletID: b.ID, ID: id, MembershipID: r.me.ID, Day: day, Kind: "present", ClockIn: &now, LateMinutes: late(*r.me, now.In(b.zone), r.tolerance), NoPhotoIn: p.reason, Status: "ok"}
	// Tanpa foto padahal wajib berarti belum sah sampai ada atasan yang menyetujui. Jamnya tetap jam ini.
	if p.reason != nil {
		row.Status = "pending"
	}
	return id, r.InsertAttendance(ctx, row)
}

func (r *room) clockOut(ctx context.Context, p proof) (id uuid.UUID, err error) {
	x, found, err := r.running(ctx)
	if err != nil {
		return id, err
	}
	if !found {
		return id, problem.Rule("NOT_CLOCKED_IN", "Kamu belum absen masuk.")
	}
	now := time.Now()
	return x.ID, workspace.Changed(r.ClockOut(ctx, dbgen.ClockOutParams{TenantID: r.Tenant, ID: x.ID, ClockOut: &now, NoPhotoOut: p.reason}))
}

// Photo cuma untuk orangnya sendiri dan yang mengatur absensi di cabangnya. Yang cuma boleh melihat jam tidak termasuk.
func (s Service) Photo(ctx context.Context, c workspace.Caller, tenant, business, id uuid.UUID, moment string) (out contract.AttendancePhoto, err error) {
	if moment != "in" && moment != "out" {
		return out, access.ErrNotFound
	}
	err = s.open(ctx, s.DB, c, tenant, business, workspace.Read(access.AttendanceRead), func(ctx context.Context, r *room) error {
		x, err := r.FindAttendance(ctx, dbgen.FindAttendanceParams{TenantID: tenant, BusinessID: business, ID: id})
		if errors.Is(err, pgx.ErrNoRows) {
			return access.ErrNotFound
		}
		if err != nil {
			return err
		}
		who, err := r.find(x.MembershipID)
		if err != nil {
			return err
		}
		if who.ID != r.Me() && !r.manages(who) {
			return problem.Forbidden
		}
		sealed, err := r.FindAttendancePhoto(ctx, dbgen.FindAttendancePhotoParams{TenantID: tenant, RecordID: id, Moment: moment})
		if errors.Is(err, pgx.ErrNoRows) {
			return access.ErrNotFound
		}
		if err != nil {
			return err
		}
		plain, err := s.Box.Open(sealedFor(tenant, id, moment), sealed)
		out.Jpeg = base64.StdEncoding.EncodeToString(plain)
		return err
	})
	return out, err
}
