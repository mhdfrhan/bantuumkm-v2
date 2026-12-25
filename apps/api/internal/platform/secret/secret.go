// Package secret mengunci data yang harus bisa dibaca lagi dan membuat sidik untuk yang cukup dicocokkan.
package secret

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
)

const version = 1

// Box memakai kunci turunan yang berbeda untuk mengunci dan untuk membuat sidik.
type Box struct {
	aead cipher.AEAD
	mac  []byte
}

// New menerima kunci base64 sepanjang 32 byte. Pesan kesalahannya tidak pernah memuat kuncinya.
func New(key string) (*Box, error) {
	raw, err := base64.StdEncoding.DecodeString(key)
	if err != nil || len(raw) != 32 {
		return nil, errors.New("SECRET_KEY harus 32 byte acak dalam base64")
	}
	enc, err := hkdf.Key(sha256.New, raw, nil, "bantu:seal:v1", 32)
	if err != nil {
		return nil, err
	}
	mac, err := hkdf.Key(sha256.New, raw, nil, "bantu:mac:v1", 32)
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(enc)
	if err != nil {
		return nil, err
	}
	aead, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	return &Box{aead, mac}, nil
}

// Seal mengikat isinya ke purpose, jadi rahasia satu orang tidak bisa ditukar ke orang lain di database.
func (b *Box) Seal(purpose string, plain []byte) []byte {
	nonce := make([]byte, b.aead.NonceSize())
	rand.Read(nonce)
	return b.aead.Seal(append([]byte{version}, nonce...), nonce, plain, []byte(purpose))
}

func (b *Box) Open(purpose string, sealed []byte) ([]byte, error) {
	n := 1 + b.aead.NonceSize()
	if len(sealed) < n || sealed[0] != version {
		return nil, errors.New("isi terkunci tidak dikenal")
	}
	return b.aead.Open(nil, sealed[1:n], sealed[n:], []byte(purpose))
}

// Fingerprint tidak bisa ditebak balik tanpa kunci server, walau kodenya pendek.
func (b *Box) Fingerprint(purpose, value string) []byte {
	h := hmac.New(sha256.New, b.mac)
	h.Write([]byte(purpose))
	h.Write([]byte{0})
	h.Write([]byte(value))
	return h.Sum(nil)
}

const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

// Code dibaca dan diketik orang, jadi tanpa huruf yang mirip angka. Tiap huruf bernilai 5 bit.
func Code(length int) string {
	b := make([]byte, length)
	rand.Read(b)
	for i := range b {
		b[i] = letters[int(b[i])%len(letters)]
	}
	return string(b)
}

// Derive membuat kode yang selalu sama untuk nilai yang sama, jadi kodenya tidak perlu disimpan. Paling panjang 32 huruf.
func (b *Box) Derive(purpose, value string, length int) string {
	out := b.Fingerprint(purpose, value)[:length]
	for i := range out {
		out[i] = letters[int(out[i])%len(letters)]
	}
	return string(out)
}

// Digits membuang nilai yang membuat peluangnya tidak rata.
func Digits(length int) string {
	out := make([]byte, 0, length)
	b := make([]byte, 1)
	for len(out) < length {
		if rand.Read(b); b[0] < 250 {
			out = append(out, '0'+b[0]%10)
		}
	}
	return string(out)
}
