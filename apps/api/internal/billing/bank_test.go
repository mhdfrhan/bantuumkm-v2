package billing

import (
	"bytes"
	"os"
	"testing"
)

// Kalau gagal, salin lagi contracts/bank.json ke folder ini.
func TestBanksSameAsContract(t *testing.T) {
	want, err := os.ReadFile("../../../../contracts/bank.json")
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(rawBanks, want) {
		t.Error("salinan daftar bank beda dari contracts/bank.json")
	}
	if len(banks) != 141 {
		t.Error("jumlah bank berubah:", len(banks))
	}
	// Nama yang sudah tersimpan di rekening orang tidak boleh hilang dari daftar.
	for _, n := range []string{"BCA", "BRI", "Mandiri", "BNI", "BSI", "CIMB Niaga", "Permata", "Danamon", "BTN", "SeaBank", "Bank Jago", "GoPay", "OVO", "DANA", "ShopeePay"} {
		if !banks[n] {
			t.Error("hilang:", n)
		}
	}
}
