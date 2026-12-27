package ai

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func yes(b bool) *bool { return &b }

// Yang dikirim ke AI bersih dari nomor, dan jawabannya tidak pernah dipercaya mentah-mentah.
func TestRefundSummary(t *testing.T) {
	answer, sent := "", ""
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		var in struct{ Messages []message }
		_ = json.Unmarshal(raw, &in)
		sent = in.Messages[1].Content
		_ = json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{"message": map[string]string{"content": answer}}}})
	}))
	defer srv.Close()
	c := NewClient(srv.URL, "kunci")
	in := RefundCase{Reason: "Berubah pikiran", Story: "Kirim ke BCA 1234567890 atau 081234567890, email a@b.com, https://jahat.example/x ya. Aku bayar Rp159.000", Facts: []RefundFact{{"Dibayar", "Rp159.000", nil}, {"Batas berubah pikiran", "3 hari, diajukan hari ke-5", yes(false)}}}
	answer = `{"ringkas":"Dia minta Rp159.000 balik. Jumlahnya harusnya Rp900.000. Diajukan hari ke-5. Kalimat ini lebih. Yang ini juga.","mendukung":["Dibayar Rp159.000","Ada di https://jahat.example/x","Rugi 40%"],"perlu_dicek":["Udah lewat 3 hari"],"tanya":["Kenapa berubah pikiran?","b","c","d"],"saran":"layak"}`
	out, err := c.Refund(context.Background(), in)
	if err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{"1234567890", "081234567890", "a@b.com", "jahat.example"} {
		if strings.Contains(sent, bad) {
			t.Error("terkirim ke AI:", bad)
		}
	}
	if !strings.Contains(sent, "159.000") || !strings.Contains(sent, "nggak cocok") {
		t.Error("faktanya hilang:", sent)
	}
	if out.Advice != "cek" {
		t.Error("catatan yang nggak cocok tetap dibilang", out.Advice)
	}
	if strings.Contains(out.Short, "900.000") || strings.Count(out.Short, ".") > 5 || strings.Contains(out.Short, "Yang ini juga") {
		t.Error("ringkasannya", out.Short)
	}
	if len(out.Support) != 1 || len(out.Questions) != 3 || len(out.Check) != 1 {
		t.Error(out.Support, out.Questions, out.Check)
	}
	for _, bad := range []string{`{}`, `{"ringkas":"","mendukung":[],"perlu_dicek":[],"tanya":[],"saran":"layak"}`, `{"ringkas":"Oke.","mendukung":[],"perlu_dicek":[],"tanya":[],"saran":"setuju"}`, `bukan json`} {
		if answer = bad; true {
			if _, err := c.Refund(context.Background(), in); err == nil {
				t.Error("diterima:", bad)
			}
		}
	}
	if (*Client)(nil).Ready() {
		t.Error("tanpa AI dibilang siap")
	}
}
