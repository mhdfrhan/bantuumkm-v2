package ai

import (
	"cmp"
	"math"
	"slices"
	"strings"
	"unicode"
)

// Bahannya cuma ratusan, jadi dicari di ingatan. Tidak perlu indeks atau layanan lain.

var ignored = wordSet("yang di ke dari dan atau itu ini ada apa apakah aku saya kamu anda kak min gan bang pak bu mas mbak ya yah dong sih kok deh nih tuh kan aja saja juga lagi mau bisa gak nggak ga tidak enggak ngga gimana bagaimana kalau kalo jika untuk buat dengan sama pada dalam nya tolong mohon halo hai permisi tanya nanya bertanya info dah udah sudah belum masih jadi pakai pake punya tentang soal bantuumkm")

func wordSet(s string) map[string]bool {
	out := map[string]bool{}
	for _, w := range strings.Fields(s) {
		out[w] = true
	}
	return out
}

// alike menyamakan kata yang artinya sama. Kiri bentuk dasarnya, kanan cara orang menulisnya, termasuk yang sering disingkat dan bahasa daerah.
var alike = func() map[string]string {
	out := map[string]string{}
	for base, all := range map[string]string{
		"harga":     "hrg hrga biaya tarif ongkos bayaran rego regane pinten pira piro sabaraha price pricelist cost bayarnya berapa brp brapa",
		"murah":     "murmer terjangkau hemat",
		"sandi":     "password pass pw katasandi sandinya paswod pasword",
		"karyawan":  "pegawai staf staff kasirku anakbuah pekerja",
		"cabang":    "outlet gerai",
		"nota":      "struk receipt bon kuitansi invoice",
		"cetak":     "print ngeprint nyetak printer",
		"hp":        "handphone ponsel smartphone henpon android iphone ios",
		"wa":        "whatsapp whatsap wasap watsap",
		"unduh":     "download donlot ngunduh",
		"gratis":    "free trial cuma-cuma",
		"daftar":    "registrasi register signup ndaftar mendaftar",
		"internet":  "offline online wifi sinyal kuota luring",
		"laporan":   "rekap report laba omzet omset untung keuntungan rugi",
		"utang":     "hutang kasbon piutang ngutang",
		"barang":    "produk item dagangan",
		"stok":      "stock persediaan",
		"pemasok":   "supplier suplier kulakan",
		"refund":    "pengembalian dikembalikan uangbalik",
		"hapus":     "delete ngapus dihapus",
		"tim":       "cs admin operator manusia orangnya",
		"pelanggan": "customer konsumen",
		"laundry":   "londri laundri londry",
		"aman":      "keamanan privasi rahasia bocor",
		"paket":     "langganan subscribe berlangganan",
		"qris":      "qr",
	} {
		out[base] = base
		for _, w := range strings.Fields(all) {
			out[w] = base
		}
	}
	return out
}()

var (
	heads = []string{"meng", "meny", "mem", "men", "peng", "pem", "pen", "nge", "ber", "ter", "per", "di", "me", "se"}
	tails = []string{"nya", "kan", "lah", "kah", "ku", "mu", "in", "an", "i"}
)

// stem memotong imbuhan seperlunya. Tidak harus benar secara bahasa, asal bahan dan pertanyaannya dipotong dengan cara yang sama.
func stem(w string) string {
	if b, ok := alike[w]; ok {
		return b
	}
	for _, t := range tails {
		if len(w)-len(t) >= 4 && strings.HasSuffix(w, t) {
			w = w[:len(w)-len(t)]
			break
		}
	}
	if b, ok := alike[w]; ok {
		return b
	}
	for _, h := range heads {
		if len(w)-len(h) >= 4 && strings.HasPrefix(w, h) {
			w = w[len(h):]
			break
		}
	}
	return cmp.Or(alike[w], w)
}

func terms(s string) []string {
	out := []string{}
	for _, w := range strings.FieldsFunc(strings.ToLower(s), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) }) {
		if len(w) < 2 || ignored[w] {
			continue
		}
		if w = stem(w); !ignored[w] {
			out = append(out, w)
		}
	}
	return out
}

type shelf struct {
	facts []Fact
	// weight adalah seberapa sering tiap kata muncul di satu bahan. Kata di judul dihitung lebih berat daripada di isinya.
	weight []map[string]float64
	length []float64
	mean   float64
	rare   map[string]float64
}

func shelve(facts []Fact) *shelf {
	s := &shelf{facts: facts, rare: map[string]float64{}}
	for _, f := range facts {
		w, n := map[string]float64{}, 0.0
		for text, heavy := range map[string]float64{f.Title: 3, f.Ask: 2, f.Text: 1} {
			for _, t := range terms(text) {
				w[t] += heavy
				n += heavy
			}
		}
		for t := range w {
			s.rare[t]++
		}
		s.weight, s.length, s.mean = append(s.weight, w), append(s.length, n), s.mean+n
	}
	n := float64(len(facts))
	s.mean /= max(n, 1)
	for t, c := range s.rare {
		s.rare[t] = math.Log(1 + (n-c+0.5)/(c+0.5))
	}
	return s
}

// near mencari kata yang paling mirip di bahan, buat pertanyaan yang salah ketik.
func (s *shelf) near(w string) string {
	if _, ok := s.rare[w]; ok || len(w) < 4 {
		return w
	}
	best, score := w, 0.0
	for t := range s.rare {
		if x := similar(w, t); len(t) >= 4 && (x > score || (x == score && t < best)) {
			best, score = t, x
		}
	}
	if score >= 0.72 {
		return best
	}
	return w
}

// similar adalah 1 kalau sama persis, dihitung dari banyaknya huruf yang harus diganti.
func similar(a, b string) float64 {
	x, y := []rune(a), []rune(b)
	if d := len(x) - len(y); d > 2 || d < -2 {
		return 0
	}
	row := make([]int, len(y)+1)
	for j := range row {
		row[j] = j
	}
	for i := range x {
		last := row[0]
		row[0] = i + 1
		for j := range y {
			change := last
			if x[i] != y[j] {
				change++
			}
			last = row[j+1]
			row[j+1] = min(change, row[j]+1, last+1)
		}
	}
	return 1 - float64(row[len(y)])/float64(max(len(x), len(y)))
}

// find mengembalikan bahan yang paling cocok, dari yang paling dekat.
func (s *shelf) find(question string, most int) []Fact {
	type hit struct {
		at    int
		score float64
	}
	asked := map[string]bool{}
	for _, t := range terms(question) {
		asked[s.near(t)] = true
	}
	hits := []hit{}
	for i, w := range s.weight {
		score := 0.0
		for t := range asked {
			if n := w[t]; n > 0 {
				score += s.rare[t] * n * 2.2 / (n + 1.2*(0.4+0.6*s.length[i]/s.mean))
			}
		}
		if score > 0 {
			hits = append(hits, hit{i, score})
		}
	}
	slices.SortStableFunc(hits, func(a, b hit) int { return cmp.Compare(b.score, a.score) })
	out := []Fact{}
	for _, h := range hits[:min(len(hits), most)] {
		out = append(out, s.facts[h.at])
	}
	return out
}
