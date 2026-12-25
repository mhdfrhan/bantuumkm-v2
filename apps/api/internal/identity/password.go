package identity

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"

	"golang.org/x/crypto/argon2"
)

// Biaya awal. Ukur ulang di server produksi sebelum rilis.
const (
	argonMemory  = 64 * 1024
	argonTime    = 2
	argonThreads = 1
	keyLen       = 32
	saltLen      = 16
)

// Tiap hitungan memakai 64 MB, jadi jumlah yang berjalan bersamaan dibatasi.
var slots = make(chan struct{}, 4)

func derive(ctx context.Context, password string, salt []byte, time, memory uint32, threads uint8) ([]byte, error) {
	select {
	case slots <- struct{}{}:
		defer func() { <-slots }()
		return argon2.IDKey([]byte(password), salt, time, memory, threads, keyLen), nil
	case <-ctx.Done():
		return nil, ctx.Err()
	}
}

func HashPassword(ctx context.Context, password string) (string, error) {
	if n := len([]rune(password)); n < 8 || len(password) > 512 {
		return "", errors.New("panjang kata sandi di luar batas")
	}
	salt := make([]byte, saltLen)
	rand.Read(salt)
	key, err := derive(ctx, password, salt, argonTime, argonMemory, argonThreads)
	if err != nil {
		return "", err
	}
	b := base64.RawStdEncoding.EncodeToString
	return fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s", argon2.Version, argonMemory, argonTime, argonThreads, b(salt), b(key)), nil
}

// DummyHash dipakai saat akunnya tidak terdaftar, supaya lama jawabannya mirip.
var DummyHash = fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s", argon2.Version, argonMemory, argonTime, argonThreads,
	base64.RawStdEncoding.EncodeToString(make([]byte, saltLen)), base64.RawStdEncoding.EncodeToString(make([]byte, keyLen)))

func VerifyPassword(ctx context.Context, password, encoded string) (bool, error) {
	parts := strings.Split(encoded, "$")
	if len(parts) != 6 || parts[1] != "argon2id" || parts[2] != fmt.Sprintf("v=%d", argon2.Version) {
		return false, errors.New("bentuk hash tidak dikenal")
	}
	var memory, time uint32
	var threads uint8
	if _, err := fmt.Sscanf(parts[3], "m=%d,t=%d,p=%d", &memory, &time, &threads); err != nil || time < 1 || threads < 1 || memory > 1<<20 {
		return false, errors.New("biaya hash tidak sah")
	}
	salt, err1 := base64.RawStdEncoding.DecodeString(parts[4])
	want, err2 := base64.RawStdEncoding.DecodeString(parts[5])
	if err1 != nil || err2 != nil || len(want) != keyLen {
		return false, errors.New("isi hash rusak")
	}
	got, err := derive(ctx, password, salt, time, memory, threads)
	if err != nil {
		return false, err
	}
	return subtle.ConstantTimeCompare(got, want) == 1, nil
}
