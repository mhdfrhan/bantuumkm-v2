// Perintah pay berpura-pura jadi penyedia bayar di komputer sendiri: go run ./cmd/pay BU261225-ABC123 settlement
// Tidak ada uang sungguhan. Server cuma menerimanya kalau PAYMENT_PROVIDER=fake atau penyedianya di mode uji, dan semuanya cuma bisa menyala di komputer sendiri.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/netip"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"bantuumkm/api/internal/billing"
	"bantuumkm/api/internal/money"
)

func main() {
	if len(os.Args) != 3 {
		log.Fatal("cara pakai: pay <nomor tagihan> <settlement|capture|deny|expire|cancel|refund|partial_refund>")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	cfg, err := pgx.ParseConfig(os.Getenv("SEED_DATABASE_URL"))
	if err != nil || (cfg.Host != "localhost" && cfg.Host != "127.0.0.1") {
		log.Fatal("SEED_DATABASE_URL harus database lokal")
	}
	addr := os.Getenv("LISTEN_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	if at, err := netip.ParseAddrPort(addr); err != nil || !at.Addr().IsLoopback() {
		log.Fatal("LISTEN_ADDR harus di komputer sendiri")
	}
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		log.Fatal("database tidak bisa dibuka")
	}
	defer conn.Close(ctx)
	var ref, name string
	var total, fee int64
	if err = conn.QueryRow(ctx, `SELECT i.order_ref, coalesce(r.provider, 'fake'), i.total, coalesce(r.fee, 0) FROM billing_invoices i LEFT JOIN billing_order_refs r ON r.order_ref = i.pay_ref WHERE i.number = $1`, os.Args[1]).Scan(&ref, &name, &total, &fee); err != nil {
		log.Fatal("tagihannya tidak ketemu")
	}
	build := map[string]func(string, int64, int64, string) ([]byte, map[string]string, error){"fake": asFake, "sumopod": asSumoPod, "midtrans": asMidtrans}[name]
	if mode := map[string]string{"sumopod": "SUMOPOD_MODE", "midtrans": "MIDTRANS_MODE"}[name]; mode != "" {
		if os.Getenv(mode) != "sandbox" {
			log.Fatal("cuma boleh waktu " + mode + "=sandbox")
		}
		if err = conn.QueryRow(ctx, `SELECT pay_ref FROM billing_invoices WHERE number = $1`, os.Args[1]).Scan(&ref); err != nil {
			log.Fatal("halaman bayarnya belum pernah dibuka")
		}
	}
	body, head, err := build(ref, total, fee, os.Args[2])
	if err != nil {
		log.Fatal(err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "http://"+addr+"/v1/webhooks/payments/"+name, bytes.NewReader(body))
	if err != nil {
		log.Fatal(err)
	}
	for k, v := range head {
		req.Header.Set(k, v)
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		log.Fatal(err)
	}
	defer res.Body.Close()
	fmt.Println("jawaban server:", res.Status)
}

func asFake(ref string, total, _ int64, status string) ([]byte, map[string]string, error) {
	return notice(ref, total, status, os.Getenv("PAYMENT_SIGNATURE_KEY"))
}

// asMidtrans: Midtrans mengabarkan yang dibayar pelanggan. fee cuma ada di kode lama, waktu biayanya masih dibayar pelanggan.
func asMidtrans(ref string, total, fee int64, status string) ([]byte, map[string]string, error) {
	key, _, _ := strings.Cut(os.Getenv("MIDTRANS_SIGNATURE_KEY"), ",")
	return notice(ref, total+fee, status, key)
}

func notice(ref string, gross int64, status, key string) ([]byte, map[string]string, error) {
	n := billing.Notice{OrderID: ref, GrossAmount: fmt.Sprintf("%d.00", gross), StatusCode: "200", Status: status, Method: "qris", Currency: "IDR", TransactionID: uuid.NewString()}
	if status == "deny" || status == "expire" || status == "cancel" {
		n.StatusCode = "202"
	}
	n.Signature = billing.Sign(n, key)
	body, err := json.Marshal(n)
	return body, nil, err
}

// asSumoPod meniru kabar SumoPod dengan kunci tanda tangan percobaan. SumoPod sendiri tidak bisa mengirim kabar ke komputer tanpa alamat umum.
func asSumoPod(ref string, total, extra int64, status string) ([]byte, map[string]string, error) {
	kind := map[string]string{"settlement": "completed", "deny": "failed", "expire": "expired"}[status]
	if kind == "" {
		return nil, nil, fmt.Errorf("sumopod tidak punya kabar %s", status)
	}
	fee, err := billing.SumoPod{}.Cost(money.Rupiah(total))
	if err != nil {
		return nil, nil, err
	}
	n := billing.SumoPodNotice{Type: "payment." + kind}
	n.Data.Payment, n.Data.Order, n.Data.Status, n.Data.Method = uuid.NewString(), ref, kind, "QRIS"
	n.Data.Amount, n.Data.Fee, n.Data.Net = total, int64(fee), total-int64(fee)
	if extra > 0 {
		n.Data.Amount, n.Data.Fee, n.Data.Net = total+extra, extra, total
	}
	body, err := json.Marshal(n)
	if err != nil {
		return nil, nil, err
	}
	key, _, _ := strings.Cut(os.Getenv("SUMOPOD_SIGNATURE_KEY"), ",")
	id, at := "msg_"+uuid.NewString(), strconv.FormatInt(time.Now().Unix(), 10)
	sign, err := billing.SignSumoPod(key, id, at, body)
	return body, map[string]string{"svix-id": id, "svix-timestamp": at, "svix-signature": sign}, err
}
