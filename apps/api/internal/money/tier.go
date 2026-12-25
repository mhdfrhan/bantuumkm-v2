package money

// MaxTiers sama dengan batas di fungsi valid_tiers di database.
const MaxTiers = 5

// Tier adalah harga satuan kalau belinya paling sedikit Min.
type Tier struct {
	Min   Qty    `json:"min"`
	Price Rupiah `json:"price"`
}

// Tiers diurutkan dari jumlah paling sedikit. Makin banyak belinya makin murah.
type Tiers []Tier

// At mengembalikan harga tingkat tertinggi yang jumlahnya sudah cukup.
func (t Tiers) At(n Qty) (price Rupiah, ok bool) {
	for _, x := range t {
		if n < x.Min {
			break
		}
		price, ok = x.Price, true
	}
	return price, ok
}
