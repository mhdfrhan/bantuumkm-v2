package backoffice

import (
	_ "embed"
	"encoding/json"

	"bantuumkm/api/internal/money"
)

// modal-awal.json salinan contracts/modal-awal.json, dijaga sama oleh contracts/cek-peta-server.mjs.
//
//go:embed modal-awal.json
var firstCosts []byte

// floor adalah perkiraan modal satu fitur tambahan, dipakai sampai tim mengisi angka aslinya. Hitungannya di docs/rancangan/rencana-template-dan-harga.md.
type floor struct {
	Cost money.Rupiah `json:"modal"`
	// Reserve adalah cadangan waktu membantu pelanggan. Bukan modal, karena gajinya sudah dicatat di pengeluaran.
	Reserve money.Rupiah `json:"cadangan"`
	// Least adalah untung paling sedikit dalam persen, dan Pack isi yang dihitung di Cost.
	Least int `json:"untung"`
	Pack  int `json:"isi"`
}

var floors map[string]floor

func init() {
	if err := json.Unmarshal(firstCosts, &floors); err != nil {
		panic("modal awal rusak: " + err.Error())
	}
}

func roundUp(a, b money.Rupiah) money.Rupiah { return (a + b - 1) / b }

// guess menyesuaikan perkiraan modalnya dengan isi yang dijual sekarang.
func (f floor) guess(pack int) money.Rupiah {
	return roundUp(f.Cost*money.Rupiah(max(pack, 1)), money.Rupiah(max(f.Pack, 1)))
}

const qrisFlat money.Rupiah = 300

// saleCost adalah potongan QRIS paling besar yang kita tanggung: 0,7% dibulatkan ke atas ditambah Rp300.
func saleCost(price money.Rupiah) money.Rupiah { return roundUp(price*7, 1000) + qrisFlat }

// safe adalah harga paling murah supaya untungnya tetap cukup sesudah modal, bantuan, dan QRIS. Dibulatkan ke atas tiap Rp500.
func (f floor) safe(cost money.Rupiah) money.Rupiah {
	return roundUp(roundUp((cost+f.Reserve+qrisFlat)*1000, money.Rupiah(1000-f.Least*10-7)), 500) * 500
}
