// Package r2 bicara dengan Cloudflare R2 memakai cara S3. Dipakai cadangan dan foto, masing-masing dengan ember dan kuncinya sendiri.
package r2

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"
)

// Client memegang satu ember. Bucket dan ID boleh dibandingkan, rahasianya tidak pernah keluar.
type Client struct {
	Bucket, ID         string
	base, secret, what string
	http               *http.Client
}

var (
	bucketForm = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$`)
	host       = regexp.MustCompile(`^[0-9a-f]{32}(\.(eu|fedramp))?\.r2\.cloudflarestorage\.com$`)
	// EmptyHash adalah sidik permintaan yang tidak membawa isi.
	EmptyHash = hex.EncodeToString(sha256.New().Sum(nil))
)

// New cuma mau alamat resmi R2, supaya kuncinya tidak bisa terkirim ke tempat lain. Semua kosong berarti tidak dipasang.
// name awalan isian di environment, what sebutannya di pesan kesalahan.
func New(name, what, endpoint, bucket, id, secret string) (*Client, error) {
	if endpoint == "" && bucket == "" && id == "" && secret == "" {
		return nil, nil
	}
	if endpoint == "" || bucket == "" || id == "" || secret == "" {
		return nil, fmt.Errorf("%s_URL, %s_BUCKET, %s_ID, dan %s_SECRET harus diisi semua", name, name, name, name)
	}
	u, err := url.Parse(endpoint)
	if err != nil || u.Path != "" || u.RawQuery != "" || u.User != nil || u.Fragment != "" {
		return nil, errors.New(name + "_URL tidak sah")
	}
	local := u.Scheme == "http" && u.Hostname() == "127.0.0.1"
	if !local && (u.Scheme != "https" || !host.MatchString(u.Host)) {
		return nil, errors.New(name + "_URL harus alamat R2 dari Cloudflare")
	}
	if !bucketForm.MatchString(bucket) {
		return nil, errors.New(name + "_BUCKET tidak sah")
	}
	return &Client{base: u.Scheme + "://" + u.Host, Bucket: bucket, ID: id, secret: secret, what: what, http: &http.Client{
		// Pengalihan tidak pernah diikuti, karena tanda tangannya ikut terbawa.
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}, nil
}

func hmacOf(key []byte, s string) []byte {
	h := hmac.New(sha256.New, key)
	h.Write([]byte(s))
	return h.Sum(nil)
}

// Sign menandatangani dengan AWS Signature V4. Semua kepala yang sudah terpasang ikut ditandatangani.
func Sign(r *http.Request, id, secret, region, hash string, at time.Time) {
	stamp := at.UTC().Format("20060102T150405Z")
	r.Header.Set("X-Amz-Date", stamp)
	r.Header.Set("X-Amz-Content-Sha256", hash)
	names, head := []string{"host"}, map[string]string{"host": r.URL.Host}
	for k, v := range r.Header {
		k = strings.ToLower(k)
		names, head[k] = append(names, k), strings.TrimSpace(strings.Join(v, ","))
	}
	slices.Sort(names)
	var lines strings.Builder
	for _, n := range names {
		lines.WriteString(n + ":" + head[n] + "\n")
	}
	signed := strings.Join(names, ";")
	// Encode sudah mengurutkan, dan nama berkas serta tandanya tidak pernah memuat spasi.
	request := strings.Join([]string{r.Method, r.URL.EscapedPath(), r.URL.Query().Encode(), lines.String(), signed, hash}, "\n")
	sum := sha256.Sum256([]byte(request))
	scope := stamp[:8] + "/" + region + "/s3/aws4_request"
	key := []byte("AWS4" + secret)
	for _, s := range []string{stamp[:8], region, "s3", "aws4_request"} {
		key = hmacOf(key, s)
	}
	mark := hex.EncodeToString(hmacOf(key, "AWS4-HMAC-SHA256\n"+stamp+"\n"+scope+"\n"+hex.EncodeToString(sum[:])))
	r.Header.Set("Authorization", "AWS4-HMAC-SHA256 Credential="+id+"/"+scope+",SignedHeaders="+signed+",Signature="+mark)
}

// Do mengirim satu permintaan. path kosong berarti embernya sendiri. hash sidik isi yang dikirim.
func (c *Client) Do(ctx context.Context, method, path string, query url.Values, body io.Reader, size int64, hash string, head map[string]string) (*http.Response, error) {
	at := c.base + "/" + c.Bucket + path
	if len(query) > 0 {
		at += "?" + query.Encode()
	}
	r, err := http.NewRequestWithContext(ctx, method, at, body)
	if err != nil {
		return nil, errors.New("permintaan ke " + c.what + " tidak sah")
	}
	r.ContentLength = size
	for k, v := range head {
		r.Header.Set(k, v)
	}
	Sign(r, c.ID, c.secret, "auto", hash, time.Now())
	res, err := c.http.Do(r)
	if err != nil {
		if ctx.Err() != nil {
			return nil, errors.New(c.what + " kelamaan menjawab")
		}
		return nil, errors.New(c.what + " tidak bisa dihubungi")
	}
	return res, nil
}

// Refused tidak pernah membawa isi jawabannya, karena bisa memuat potongan permintaan kita.
func (c *Client) Refused(what string, status int) error {
	why := ""
	switch status {
	case http.StatusForbidden, http.StatusUnauthorized:
		why = ". Kuncinya salah, dicabut, atau tidak boleh menulis di ember itu"
	case http.StatusNotFound:
		why = ". Embernya atau berkasnya tidak ada"
	}
	return fmt.Errorf("%s ditolak %s (%d)%s", what, c.what, status, why)
}

// Drain menghabiskan sisa jawabannya, supaya sambungannya bisa dipakai lagi.
func Drain(res *http.Response) {
	_, _ = io.CopyN(io.Discard, res.Body, 64<<10)
	_ = res.Body.Close()
}
