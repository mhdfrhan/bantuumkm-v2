// Package picture menerima gambar dari layar. Gambarnya selalu digambar ulang, jadi yang tersimpan cuma titik-titiknya.
package picture

import (
	"bytes"
	"encoding/base64"
	"errors"
	"image/jpeg"
)

// ErrBad berarti berkasnya bukan JPEG yang utuh atau ukurannya di luar batas.
var ErrBad = errors.New("gambar tidak bisa dipakai")

const quality = 80

// Clean membuang lokasi, jenis HP, dan isi lain yang menempel di berkasnya. Sisi gambarnya harus di antara least dan most titik.
func Clean(s string, least, most int) ([]byte, error) {
	raw, err := base64.StdEncoding.DecodeString(s)
	if err != nil {
		return nil, ErrBad
	}
	// Ukurannya diperiksa sebelum dibuka, supaya berkas kecil yang mengaku raksasa tidak menghabiskan memori.
	size, err := jpeg.DecodeConfig(bytes.NewReader(raw))
	if err != nil || size.Width < least || size.Height < least || size.Width > most || size.Height > most {
		return nil, ErrBad
	}
	img, err := jpeg.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, ErrBad
	}
	var out bytes.Buffer
	if err := jpeg.Encode(&out, img, &jpeg.Options{Quality: quality}); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}
