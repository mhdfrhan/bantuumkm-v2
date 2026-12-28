package money

// Charge adalah satu tambahan di nota: biaya layanan, ongkir, pajak, atau pembulatan tunai.
// Rate dalam per seratus persen dan ikut tersimpan, jadi mengganti aturan tidak mengubah nota lama.
type Charge struct {
	Kind   string `json:"kind"`
	Name   string `json:"name"`
	Rate   int    `json:"rate"`
	Amount Rupiah `json:"amount"`
}

type Charges []Charge

const (
	Service  = "service"
	Delivery = "delivery"
	Tax      = "tax"
	Rounding = "rounding"
)

// ChargeRules adalah aturan satu usaha. Angka nol berarti tidak dipakai.
type ChargeRules struct {
	Service, Tax int
	TaxName      string
	Round        Rupiah
	Nearest      bool
}

// Apply menghitung tambahannya. Pajak dari barang dan layanannya, bukan dari ongkir. Baris berpersen tetap ada walau nilainya nol, supaya persennya tidak hilang.
func (r ChargeRules) Apply(goods, delivery Rupiah) (Charges, error) {
	out := Charges{}
	service, err := MulDiv(int64(goods), int64(r.Service), 10_000)
	if err != nil {
		return nil, err
	}
	if r.Service > 0 {
		out = append(out, Charge{Service, "Biaya layanan", r.Service, Rupiah(service)})
	}
	if delivery > 0 {
		out = append(out, Charge{Delivery, "Ongkir", 0, delivery})
	}
	if r.Tax > 0 {
		tax, err := MulDiv(int64(goods)+service, int64(r.Tax), 10_000)
		if err != nil {
			return nil, err
		}
		out = append(out, Charge{Tax, r.TaxName, r.Tax, Rupiah(tax)})
	}
	if goods+out.Sum("") > Max {
		return nil, ErrTooLarge
	}
	return out, nil
}

// Again menghitung ulang memakai persen, ongkir, dan pembulatan yang sudah tercatat. Dipakai kerjaan yang harganya berubah.
func (c Charges) Again(goods Rupiah) (Charges, error) {
	var r ChargeRules
	for _, x := range c {
		switch x.Kind {
		case Service:
			r.Service = x.Rate
		case Tax:
			r.Tax, r.TaxName = x.Rate, x.Name
		}
	}
	out, err := r.Apply(goods, c.Sum(Delivery))
	if err != nil {
		return nil, err
	}
	// Pembulatan yang sudah terjadi ikut tetap, asal totalnya tidak jadi habis.
	if n := c.Sum(Rounding); goods+out.Sum("")+n > 0 {
		out = out.Round(n)
	}
	return out, nil
}

// Deliver mengganti ongkirnya.
func (c Charges) Deliver(n Rupiah) Charges {
	out := Charges{}
	for _, x := range c {
		if x.Kind != Delivery {
			out = append(out, x)
		}
	}
	if n > 0 {
		out = append(out, Charge{Delivery, "Ongkir", 0, n})
	}
	return out
}

// Rounded adalah selisih pembulatannya, minus kalau turun. Yang bakal jadi gratis tidak dibulatkan.
func (r ChargeRules) Rounded(total Rupiah) Rupiah {
	if r.Round <= 0 || total <= 0 {
		return 0
	}
	to := total
	if r.Nearest {
		to += r.Round / 2
	}
	if to -= to % r.Round; to <= 0 {
		return 0
	}
	return to - total
}

// Round menambah baris pembulatannya kalau memang ada selisihnya.
func (c Charges) Round(n Rupiah) Charges {
	if n == 0 {
		return c
	}
	return append(c, Charge{Rounding, "Pembulatan", 0, n})
}

// Sum menjumlahkan satu jenis, atau semuanya kalau jenisnya kosong.
func (c Charges) Sum(kind string) (sum Rupiah) {
	for _, x := range c {
		if kind == "" || x.Kind == kind {
			sum += x.Amount
		}
	}
	return sum
}

// Solid membuang yang nilainya nol.
func (c Charges) Solid() Charges {
	out := Charges{}
	for _, x := range c {
		if x.Amount != 0 {
			out = append(out, x)
		}
	}
	return out
}

// back adalah tambahan yang ikut balik kalau barangnya sudah balik senilai gone dari goods.
func (c Charges) back(goods, gone Rupiah, all bool) (Charges, error) {
	out := append(Charges{}, c...)
	if all {
		return out, nil
	}
	whole, given := goods, gone
	for i, x := range out {
		if x.Kind == Rounding {
			continue
		}
		whole += x.Amount
		out[i].Amount = 0
		if x.Kind != Delivery && goods > 0 {
			n, err := MulDiv(int64(x.Amount), int64(gone), int64(goods))
			if err != nil {
				return nil, err
			}
			out[i].Amount = Rupiah(n)
			given += Rupiah(n)
		}
	}
	for i, x := range out {
		if x.Kind == Rounding {
			n, err := MulDiv(int64(x.Amount), int64(given), int64(whole))
			if err != nil {
				return nil, err
			}
			out[i].Amount = Rupiah(n)
		}
	}
	return out, nil
}

// Refund adalah tambahan yang balik kali ini. Dihitung menumpuk seperti barangnya, jadi retur sedikit-sedikit habis pas.
// Ongkir baru balik kalau semuanya balik. Pembulatan ikut sebanding, supaya uang baliknya tidak pernah minus.
func (c Charges) Refund(goods, before, after Rupiah, all bool) (Charges, error) {
	was, err := c.back(goods, before, false)
	if err != nil {
		return nil, err
	}
	now, err := c.back(goods, after, all)
	if err != nil {
		return nil, err
	}
	for i := range now {
		now[i].Amount -= was[i].Amount
	}
	return now.Solid(), nil
}
