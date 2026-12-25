package backoffice

import (
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"

	"github.com/google/uuid"

	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/catalog"
	"bantuumkm/api/internal/hardware"
	"bantuumkm/api/internal/money"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/settings"
)

func isAbility(k string) bool { return catalog.IsAbility(k) }

var hardwareNote = hardware.Note

var orderStatus = map[string]string{"requested": "diminta", "quoted": "menunggu", "paid": "dibayar", "preparing": "disiapkan", "shipped": "dikirim", "received": "diterima", "done": "selesai", "cancelled": "batal"}

func (d *Desk) orders(id *uuid.UUID) ([]Order, error) {
	rows, err := d.TeamOrders(d.ctx, id)
	if err != nil {
		return nil, err
	}
	devices, bundles := settings.Items[Device](d.set, "perangkat"), settings.Items[Bundle](d.set, "set")
	out := make([]Order, 0, len(rows))
	for _, r := range rows {
		o := r.HardwareOrder
		x := Order{ID: o.ID, Number: o.Number, Tenant: o.TenantID, Created: o.CreatedAt, Lines: []OrderLine{}, Shipping: o.Shipping, Status: orderStatus[o.Status], Courier: o.Courier, Tracking: o.Tracking, Serials: []Serial{}, Warranties: []Warranty{}, Claims: []Claim{}, History: []OrderStep{}}
		address, err := d.svc.Box.Open(hardware.SealAddress, o.SealedAddress)
		if err != nil {
			return nil, err
		}
		if x.Address = string(address); o.Note != "" {
			x.Address += "\nCatatan: " + o.Note
		}
		if o.Total != nil {
			x.Total = *o.Total
		}
		if r.InvoiceID != uuid.Nil {
			x.Invoice = &r.InvoiceID
		}
		if err = errors.Join(json.Unmarshal(o.Devices, &x.devices), json.Unmarshal(o.Prices, &x.Lines), json.Unmarshal(o.Serials, &x.Serials), json.Unmarshal(r.History, &x.History), json.Unmarshal(r.Warranties, &x.Warranties), json.Unmarshal(r.Claims, &x.Claims)); err != nil {
			return nil, err
		}
		for i := range x.History {
			h := &x.History[i]
			if h.Status = orderStatus[h.Status]; h.By == "" {
				h.By = "Pelanggan"
				if h.Status == "dibayar" {
					h.By = "Sistem"
				}
			}
		}
		if len(x.Lines) == 0 {
			// Belum ada harganya, jadi isinya masih permintaan pemiliknya.
			var asked []hardware.Line
			if err = json.Unmarshal(o.Lines, &asked); err != nil {
				return nil, err
			}
			x.Wish = &Wish{Items: map[string]int{}, Bundles: map[string]int{}}
			for _, l := range asked {
				if i := slices.IndexFunc(bundles, func(b Bundle) bool { return b.ID == l.Key || (l.Key == "" && b.Name == l.Name) }); i >= 0 {
					x.Wish.Bundles[bundles[i].ID] += l.Qty
				} else if i := slices.IndexFunc(devices, func(p Device) bool { return p.ID == l.Key || (l.Key == "" && p.Name == l.Name) }); i >= 0 {
					x.Wish.Items[devices[i].ID] += l.Qty
				}
				x.Lines = append(x.Lines, OrderLine{Name: l.Name, Qty: l.Qty, Items: map[string]int{}})
			}
		}
		out = append(out, x)
	}
	return out, nil
}

func (d *Desk) order(id uuid.UUID) (Order, error) {
	rows, err := d.orders(&id)
	if err != nil {
		return Order{}, err
	}
	if len(rows) != 1 {
		return Order{}, noThing
	}
	return rows[0], nil
}

// lacking menjawab barang mana yang stoknya kurang. Stok kosong berarti tidak dihitung.
// Yang sudah dibayar orang lain tapi belum disiapkan ikut dikurangi, supaya satu barang tidak terjual dua kali.
func (d *Desk) lacking(need map[string]int, except uuid.UUID) (string, error) {
	rows, err := d.orders(nil)
	if err != nil {
		return "", err
	}
	promised := map[string]int{}
	for _, o := range rows {
		if o.Status == "dibayar" && o.ID != except {
			for k, n := range o.devices {
				promised[k] += n
			}
		}
	}
	devices := settings.Items[Device](d.set, "perangkat")
	for _, k := range slices.Sorted(maps.Keys(need)) {
		i := slices.IndexFunc(devices, func(p Device) bool { return p.ID == k })
		if i < 0 {
			return "Ada barang yang udah dihapus.", nil
		}
		if p := devices[i]; p.Stock != nil && *p.Stock-promised[k] < need[k] {
			return fmt.Sprintf("%s sisa %d, butuh %d.", p.Name, max(*p.Stock-promised[k], 0), need[k]), nil
		}
	}
	return "", nil
}

func (d *Desk) enoughFor(order uuid.UUID) error {
	o, err := d.order(order)
	if err != nil {
		return err
	}
	short, err := d.lacking(o.devices, order)
	if err == nil && short != "" {
		err = forbid(short)
	}
	return err
}

func (d *Desk) moveStock(devices map[string]int, sign int) error {
	for _, k := range slices.Sorted(maps.Keys(devices)) {
		for _, p := range settings.Items[Device](d.set, "perangkat") {
			if p.ID != k || p.Stock == nil {
				continue
			}
			left := *p.Stock + sign*devices[k]
			if left < 0 {
				return forbid(fmt.Sprintf("%s sisa %d, butuh %d.", p.Name, *p.Stock, devices[k]))
			}
			p.Stock = &left
			if err := d.store("perangkat", k, &p); err != nil {
				return err
			}
		}
	}
	return nil
}

type orderInput struct {
	Tenant   uuid.UUID      `json:"usaha_id"`
	Items    map[string]int `json:"barang"`
	Bundles  map[string]int `json:"set"`
	Address  string         `json:"alamat"`
	Shipping string         `json:"ongkir"`
	Due      string         `json:"jatuh_tempo"`
	Sure     bool           `json:"yakin"`
}

func bundlePrice(devices []Device, b Bundle) *money.Rupiah {
	if b.Price != nil {
		return b.Price
	}
	var sum money.Rupiah
	for k, n := range b.Items {
		i := slices.IndexFunc(devices, func(p Device) bool { return p.ID == k })
		if i < 0 || devices[i].Price == nil || *devices[i].Price == 0 {
			return nil
		}
		sum += *devices[i].Price * money.Rupiah(n)
	}
	return &sum
}

// price menghitung pesanan dari harga di server. asked berarti barangnya diminta pelanggan waktu masih dijual, jadi tetap dilayani.
func (d *Desk) price(in orderInput, asked bool, order uuid.UUID) (lines []OrderLine, all map[string]int, shipping, total money.Rupiah, err error) {
	devices, bundles := settings.Items[Device](d.set, "perangkat"), settings.Items[Bundle](d.set, "set")
	fail := func(field, text string) ([]OrderLine, map[string]int, money.Rupiah, money.Rupiah, error) {
		return nil, nil, 0, 0, wrong(field, text)
	}
	all = map[string]int{}
	for _, k := range slices.Sorted(maps.Keys(in.Bundles)) {
		n, i := in.Bundles[k], slices.IndexFunc(bundles, func(b Bundle) bool { return b.ID == k })
		if i < 0 || (!bundles[i].OnSale && !asked) || !within(n, 1, 1000) {
			return fail("barang", "Ada set yang nggak dijual atau jumlahnya salah.")
		}
		each := bundlePrice(devices, bundles[i])
		if each == nil || *each == 0 {
			return fail("barang", "Harga "+bundles[i].Name+" belum lengkap.")
		}
		lines, total = append(lines, OrderLine{bundles[i].Name, n, *each, bundles[i].Items}), total+*each*money.Rupiah(n)
		for x, m := range bundles[i].Items {
			all[x] += m * n
		}
	}
	for _, k := range slices.Sorted(maps.Keys(in.Items)) {
		n, i := in.Items[k], slices.IndexFunc(devices, func(p Device) bool { return p.ID == k })
		if i < 0 || (!devices[i].OnSale && !asked) || !within(n, 1, 1000) {
			return fail("barang", "Ada barang yang nggak dijual atau jumlahnya salah.")
		}
		each := devices[i].Price
		if each == nil || *each == 0 {
			return fail("barang", "Isi dulu harga "+devices[i].Name+" di daftar perangkat.")
		}
		lines, total = append(lines, OrderLine{devices[i].Name, n, *each, map[string]int{k: 1}}), total+*each*money.Rupiah(n)
		all[k] += n
	}
	if len(lines) == 0 {
		return fail("barang", "Pilih barangnya dulu.")
	}
	short, err := d.lacking(all, order)
	if err != nil {
		return nil, nil, 0, 0, err
	}
	if short != "" {
		return fail("barang", short)
	}
	for _, p := range devices {
		if all[p.ID] == 0 || len(p.Fits) == 0 || in.Sure || slices.ContainsFunc(p.Fits, func(k string) bool { return all[k] > 0 }) {
			continue
		}
		names := []string{}
		for _, k := range p.Fits {
			if i := slices.IndexFunc(devices, func(y Device) bool { return y.ID == k }); i >= 0 {
				names = append(names, devices[i].Name)
			}
		}
		return fail("yakin", p.Name+" cuma jalan sama "+strings.Join(names, " atau ")+", yang nggak ada di pesanan ini.")
	}
	if len([]rune(strings.TrimSpace(in.Address))) < 10 {
		return fail("alamat", "Tulis alamat lengkapnya.")
	}
	if shipping, err = money.ParseRupiah(in.Shipping); err != nil || shipping < 0 || shipping > 999_999_999 {
		return fail("ongkir", "Isi pakai angka. Kalau gratis, isi 0.")
	}
	if in.Due < d.today() {
		return fail("jatuh_tempo", "Pilih hari ini atau setelahnya.")
	}
	return lines, all, shipping, total + shipping, nil
}

func (d *Desk) step(o Order, status, note string) error {
	return d.InsertTeamHistory(d.ctx, dbgen.InsertTeamHistoryParams{TenantID: o.Tenant, OrderID: o.ID, Status: reversed(orderStatus, status), ByName: d.me.Name, Note: cut(note, 200)})
}

// bill memasang harganya dan membuat tagihannya sekaligus.
func (d *Desk) bill(o Order, lines []OrderLine, shipping, total money.Rupiah, due string) error {
	raw, err := json.Marshal(lines)
	if err != nil {
		return err
	}
	n, err := d.PriceOrder(d.ctx, dbgen.PriceOrderParams{TenantID: o.Tenant, ID: o.ID, Total: &total, Prices: raw, Shipping: shipping})
	if err != nil || n != 1 {
		return errors.Join(err, noThing)
	}
	if err = d.step(o, "menunggu", ""); err != nil {
		return err
	}
	_, err = d.money().Issue(d.ctx, o.Tenant, billing.Issue{Request: billing.Request{Kind: "hardware", Order: &o.ID}, Due: money.Day(due)})
	return err
}

func (d *Desk) logOrder(was *Order, id uuid.UUID, text func(Order) string, why string) (any, error) {
	now, err := d.order(id)
	if err != nil {
		return nil, err
	}
	l := line{menu: "perangkat", collection: "pesanan", item: id.String(), action: "ubah", text: text(now), reason: why, after: now}
	if was == nil {
		l.action = "tambah"
	} else {
		l.before = *was
	}
	_, err = d.log(l)
	return now, err
}

func (d *Desk) makeOrder(in orderInput) (any, error) {
	s, err := d.standing(in.Tenant)
	if errors.Is(err, noThing) || (err == nil && s.Removed != nil) {
		return nil, wrong("usaha_id", "Pilih usahanya.")
	}
	if err != nil {
		return nil, err
	}
	lines, all, shipping, total, err := d.price(in, false, uuid.Nil)
	if err != nil {
		return nil, err
	}
	n, err := d.CountHardwareOrders(d.ctx, in.Tenant)
	if err != nil {
		return nil, err
	}
	short := make([]hardware.Line, 0, len(lines))
	for _, l := range lines {
		short = append(short, hardware.Line{Name: l.Name, Qty: l.Qty})
	}
	a, bad := json.Marshal(short)
	b, worse := json.Marshal(all)
	if err = errors.Join(bad, worse); err != nil {
		return nil, err
	}
	o := Order{ID: uuid.New(), Tenant: in.Tenant}
	if err = d.InsertTeamOrder(d.ctx, dbgen.InsertTeamOrderParams{TenantID: in.Tenant, ID: o.ID, BusinessID: s.business, Number: fmt.Sprintf("P-%04d", n.Total+1), Lines: a, Devices: b, SealedAddress: d.svc.Box.Seal(hardware.SealAddress, []byte(cut(in.Address, 300)))}); err != nil {
		return nil, err
	}
	if err = d.bill(o, lines, shipping, total, in.Due); err != nil {
		return nil, err
	}
	return d.logOrder(nil, o.ID, func(o Order) string { return "Bikin pesanan " + o.Number + " buat " + s.Profile.Name }, "")
}

func (d *Desk) quote(id uuid.UUID, in orderInput) (any, error) {
	o, err := d.order(id)
	if err != nil {
		return nil, err
	}
	if o.Status != "diminta" || o.Wish == nil {
		return nil, forbid("Pesanannya udah ada harganya.")
	}
	in.Items, in.Bundles, in.Address = o.Wish.Items, o.Wish.Bundles, o.Address
	lines, _, shipping, total, err := d.price(in, true, id)
	if err != nil {
		return nil, err
	}
	if err = d.bill(o, lines, shipping, total, in.Due); err != nil {
		return nil, err
	}
	return d.logOrder(&o, id, func(o Order) string { return "Kasih harga pesanan " + o.Number }, "")
}

func (d *Desk) shift(o Order, to string) error {
	serials, err := json.Marshal(o.Serials)
	if err != nil {
		return err
	}
	n, err := d.MoveOrder(d.ctx, dbgen.MoveOrderParams{TenantID: o.Tenant, ID: o.ID, Serials: serials, Courier: o.Courier, Tracking: o.Tracking, Status: reversed(orderStatus, to), OldStatus: reversed(orderStatus, o.Status)})
	if err == nil && n != 1 {
		err = noThing
	}
	return err
}

func (d *Desk) refuseOrder(id uuid.UUID, why string) (any, error) {
	o, err := d.order(id)
	if err != nil {
		return nil, err
	}
	if o.Status != "diminta" {
		return nil, forbid("Yang udah ada tagihannya dibatalin dari halaman Tagihan.")
	}
	if err = needReason(why); err != nil {
		return nil, err
	}
	if err = errors.Join(d.shift(o, "batal"), d.step(o, "batal", why)); err != nil {
		return nil, err
	}
	return d.logOrder(&o, id, func(o Order) string { return "Tolak pesanan " + o.Number }, why)
}

// cancelOrder ikut membatalkan pesanannya waktu tagihannya batal atau uangnya dibalikin. Barang yang sudah keluar dari stok masuk lagi.
func (d *Desk) cancelOrder(id uuid.UUID, why string) error {
	o, err := d.order(id)
	if err != nil || o.Status == "batal" {
		return err
	}
	if slices.Contains([]string{"disiapkan", "dikirim", "diterima", "selesai"}, o.Status) {
		if err = d.moveStock(o.devices, 1); err != nil {
			return err
		}
	}
	return errors.Join(d.shift(o, "batal"), d.step(o, "batal", why))
}

type orderStep struct {
	Serials  []Serial `json:"seri"`
	Courier  string   `json:"kurir"`
	Tracking string   `json:"resi"`
	Note     string   `json:"ket"`
}

func (d *Desk) wrongSerials(o Order) (string, error) {
	numbers := []string{}
	for _, s := range o.Serials {
		if o.devices[s.Device] == 0 {
			return "Ada nomor seri buat barang yang nggak dipesan.", nil
		}
		if slices.Contains(numbers, s.Number) {
			return "Ada nomor seri yang sama.", nil
		}
		numbers = append(numbers, s.Number)
	}
	for _, p := range settings.Items[Device](d.set, "perangkat") {
		n := countOf(o.Serials, func(s Serial) bool { return s.Device == p.ID })
		if p.Serial && int(n) != o.devices[p.ID] {
			return fmt.Sprintf("Isi %d nomor seri %s.", o.devices[p.ID], p.Name), nil
		}
	}
	return d.usedSerial(numbers, o.ID)
}

// usedSerial: satu nomor seri cuma boleh ada di satu pesanan.
func (d *Desk) usedSerial(numbers []string, except uuid.UUID) (string, error) {
	rows, err := d.SerialUsed(d.ctx, numbers)
	for _, r := range rows {
		if r.ID != except {
			return "Nomor serinya udah dipakai di pesanan " + r.Number + ".", err
		}
	}
	return "", err
}

func (d *Desk) advance(id uuid.UUID, in orderStep) (any, error) {
	o, err := d.order(id)
	if err != nil {
		return nil, err
	}
	was := o
	to := map[string]string{"dibayar": "disiapkan", "disiapkan": "dikirim", "dikirim": "diterima", "diterima": "selesai"}[o.Status]
	note := in.Note
	switch to {
	case "":
		if o.Status == "menunggu" || o.Status == "diminta" {
			return nil, forbid("Tunggu tagihannya lunas dulu.")
		}
		return nil, forbid("Pesanannya udah beres.")
	case "disiapkan":
		o.Serials = []Serial{}
		for _, s := range in.Serials {
			if n := cut(strings.ToUpper(s.Number), 40); n != "" {
				o.Serials = append(o.Serials, Serial{s.Device, n})
			}
		}
		if bad, err := d.wrongSerials(o); err != nil || bad != "" {
			return nil, errors.Join(err, wrong("seri", bad))
		}
		if err = d.moveStock(o.devices, -1); err != nil {
			return nil, err
		}
	case "dikirim":
		if o.Courier = cut(in.Courier, 40); o.Courier == "" {
			return nil, wrong("kurir", "Isi kurirnya.")
		}
		if o.Tracking = cut(in.Tracking, 60); o.Tracking == "" {
			return nil, wrong("resi", "Isi nomor resinya.")
		}
		if note == "" {
			note = o.Courier + ", " + o.Tracking
		}
	case "selesai":
		if err = d.warrant(o); err != nil {
			return nil, err
		}
	}
	if err = errors.Join(d.shift(o, to), d.step(o, to, note)); err != nil {
		return nil, err
	}
	return d.logOrder(&was, id, func(o Order) string {
		return map[string]string{"disiapkan": "Siapin", "dikirim": "Kirim", "diterima": "Udah diterima", "selesai": "Beresin"}[to] + " pesanan " + o.Number
	}, in.Note)
}

// warrant memulai garansinya, sama dengan waktu pemiliknya sendiri menekan alatnya sudah jalan.
func (d *Desk) warrant(o Order) error {
	b, err := d.business(o.Tenant)
	if err != nil {
		return err
	}
	for _, k := range slices.Sorted(maps.Keys(o.devices)) {
		if n := hardware.Warranty(k); n > 0 {
			if err = d.InsertWarranty(d.ctx, dbgen.InsertWarrantyParams{TenantID: o.Tenant, BusinessID: b.BusinessID, OrderID: o.ID, Device: k, Months: int32(n)}); err != nil {
				return err
			}
		}
	}
	return nil
}

type claimInput struct {
	Device  string `json:"perangkat"`
	Serial  string `json:"seri"`
	Problem string `json:"masalah"`
}

func (d *Desk) claim(id uuid.UUID, in claimInput) (any, error) {
	o, err := d.order(id)
	if err != nil {
		return nil, err
	}
	if o.Status != "diterima" && o.Status != "selesai" {
		return nil, forbid("Barangnya belum diterima.")
	}
	i := slices.IndexFunc(o.Warranties, func(w Warranty) bool { return w.Device == in.Device })
	switch {
	case i < 0:
		return nil, wrong("perangkat", "Barang ini nggak ada garansinya.")
	case o.Warranties[i].Until < d.today():
		return nil, wrong("perangkat", "Garansinya udah habis.")
	case d.serialised(in.Device) && !slices.Contains(o.Serials, Serial{in.Device, in.Serial}):
		return nil, wrong("seri", "Pilih nomor serinya.")
	case len([]rune(cut(in.Problem, 300))) < 10:
		return nil, wrong("masalah", "Tulis masalahnya, minimal 10 huruf.")
	case slices.ContainsFunc(o.Claims, func(c Claim) bool { return c.Status == "dicek" && c.Device == in.Device }):
		return nil, wrong("perangkat", "Yang ini masih dicek. Jawab dulu klaim yang itu.")
	}
	if err = d.InsertTeamClaim(d.ctx, dbgen.InsertTeamClaimParams{TenantID: o.Tenant, OrderID: id, Device: in.Device, Problem: cut(in.Problem, 300), Serial: cut(in.Serial, 40)}); err != nil {
		return nil, err
	}
	return d.logOrder(&o, id, func(o Order) string { return "Catat klaim garansi " + o.Number }, "")
}

func (d *Desk) serialised(device string) bool {
	return slices.ContainsFunc(settings.Items[Device](d.set, "perangkat"), func(p Device) bool { return p.ID == device && p.Serial })
}

type claimAnswer struct {
	Status    string `json:"status"`
	Answer    string `json:"jawaban"`
	NewSerial string `json:"seri_baru"`
}

func (d *Desk) answerClaim(id, claim uuid.UUID, in claimAnswer) (any, error) {
	o, err := d.order(id)
	if err != nil {
		return nil, err
	}
	i := slices.IndexFunc(o.Claims, func(c Claim) bool { return c.ID == claim })
	if i < 0 {
		return nil, noThing
	}
	was, k := o, o.Claims[i]
	status := map[string]string{"diperbaiki": "repairing", "diganti": "replaced", "ditolak": "rejected"}[in.Status]
	switch {
	case k.Status != "dicek":
		return nil, forbid("Klaimnya udah dijawab.")
	case status == "":
		return nil, wrong("status", "Pilih hasilnya.")
	case cut(in.Answer, 300) == "":
		return nil, wrong("jawaban", "Tulis penjelasannya buat pelanggan.")
	}
	fresh := ""
	if in.Status == "diganti" {
		one := map[string]int{k.Device: 1}
		short, err := d.lacking(one, uuid.Nil)
		if err != nil {
			return nil, err
		}
		if short != "" {
			return nil, wrong("status", short)
		}
		if k.Serial != "" {
			if fresh = cut(strings.ToUpper(in.NewSerial), 40); fresh == "" {
				return nil, wrong("seri_baru", "Isi nomor seri penggantinya.")
			}
			used, err := d.usedSerial([]string{fresh}, uuid.Nil)
			if err != nil {
				return nil, err
			}
			if used != "" || fresh == k.Serial {
				return nil, wrong("seri_baru", "Nomor serinya udah pernah dipakai.")
			}
			o.Serials = slices.Clone(o.Serials)
			for j := range o.Serials {
				if o.Serials[j] == (Serial{k.Device, k.Serial}) {
					o.Serials[j].Number = fresh
				}
			}
			if err = d.shift(o, o.Status); err != nil {
				return nil, err
			}
		}
		if err = d.moveStock(one, -1); err != nil {
			return nil, err
		}
	}
	if n, err := d.AnswerClaim(d.ctx, dbgen.AnswerClaimParams{ID: claim, Status: status, Answer: cut(in.Answer, 300), NewSerial: fresh}); err != nil || n != 1 {
		return nil, errors.Join(err, noThing)
	}
	return d.logOrder(&was, id, func(o Order) string { return "Jawab klaim garansi " + o.Number }, "")
}
