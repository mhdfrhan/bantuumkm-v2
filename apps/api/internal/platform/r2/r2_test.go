package r2

import (
	"net/http"
	"strings"
	"testing"
	"time"
)

// Contoh resmi di dokumen AWS, jadi tanda tangannya tidak cuma cocok dengan pemeriksaan buatan sendiri.
func TestSignMatchesPublishedExample(t *testing.T) {
	r, _ := http.NewRequest("GET", "https://examplebucket.s3.amazonaws.com/test.txt", nil)
	r.Header.Set("Range", "bytes=0-9")
	Sign(r, "AKIA"+"IOSFODNN7EXAMPLE", "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", "us-east-1", EmptyHash, time.Date(2013, 5, 24, 0, 0, 0, 0, time.UTC))
	if want := "Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41"; !strings.HasSuffix(r.Header.Get("Authorization"), want) {
		t.Error(r.Header.Get("Authorization"))
	}
}
