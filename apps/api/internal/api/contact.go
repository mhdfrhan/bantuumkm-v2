package api

import (
	"encoding/json"
	"net/http"
	"net/mail"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/google/uuid"

	. "bantuumkm/api/internal/contract"
	"bantuumkm/api/internal/platform/dbgen"
	"bantuumkm/api/internal/platform/problem"
)

// letterPurpose sama dengan backoffice.LetterPurpose. Dijaga sama oleh uji.
const letterPurpose = "site.letter"

var phoneLike = regexp.MustCompile(`^\+?[0-9][0-9 ()\-]{7,24}$`)

// clean membuang huruf kendali, termasuk pembalik arah tulisan, supaya yang dibaca tim sama dengan yang dikirim.
func clean(s string) string {
	s = strings.ReplaceAll(s, "\r\n", "\n")
	return strings.TrimSpace(strings.Map(func(r rune) rune {
		if r != '\n' && (unicode.IsControl(r) || unicode.Is(unicode.Cf, r)) {
			return -1
		}
		return r
	}, s))
}

// SendLetter menaruh pesan dari situs ke kotak surat admin. Tidak ada balasan otomatis, jadi formulirnya tidak bisa dipakai mengirim surat ke orang lain.
func (s server) SendLetter(w http.ResponseWriter, r *http.Request) {
	var in LetterRequest
	if !decode(w, r, &in) {
		return
	}
	business, wrong := "", map[string]string{}
	if in.Business != nil {
		business = clean(*in.Business)
	}
	name, reply, message := clean(in.Name), clean(in.Reply), clean(in.Message)
	check := func(key, value string, most int, empty string) {
		if n := utf8.RuneCountInString(value); n == 0 && empty != "" {
			wrong[key] = empty
		} else if n > most {
			wrong[key] = "Kepanjangan, singkatin dikit ya."
		}
	}
	check("name", name, 80, "Namanya belum diisi.")
	check("reply", reply, 120, "Nomor HP atau emailnya belum diisi.")
	check("business", business, 120, "")
	check("message", message, 2000, "Pesannya belum diisi.")
	if in.Topic != "umum" && in.Topic != "modul" {
		wrong["topic"] = "Pilihannya nggak dikenal."
	}
	if wrong["reply"] == "" && !phoneLike.MatchString(reply) {
		if a, err := mail.ParseAddress(reply); err != nil || a.Address != reply {
			wrong["reply"] = "Kayaknya nomor HP atau emailnya belum lengkap."
		}
	}
	if len(wrong) > 0 {
		respond(w, r, problem.Input(wrong), nil)
		return
	}
	// Robot yang mengisi isian tersembunyi dijawab sama, supaya tidak tahu pesannya dibuang.
	if in.Website != nil && *in.Website != "" {
		respondAs(w, r, http.StatusNoContent, nil, nil)
		return
	}
	if _, err := s.identity.Attempt(r.Context(), "letter", "", ClientIP(r, s.cfg.TrustedProxies)); err != nil {
		respond(w, r, err, nil)
		return
	}
	body, err := json.Marshal(map[string]string{"nama": name, "balas": reply, "usaha": business, "pesan": message})
	if err == nil {
		err = s.db.Identity(r.Context(), func(q *dbgen.Queries) error {
			return q.InsertLetter(r.Context(), dbgen.InsertLetterParams{ID: uuid.New(), Topic: string(in.Topic), Sealed: s.cfg.Box.Seal(letterPurpose, body)})
		})
	}
	respondAs(w, r, http.StatusNoContent, err, nil)
}
