// Perintah ai-lokal menjawab layar data contoh dengan AI asli, tanpa database. Hanya untuk laptop sendiri: cuma mendengar di 127.0.0.1 dan cuma menerima dashboard lokal.
package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"

	"bantuumkm/api/internal/ai"
	"bantuumkm/api/internal/contract"
)

const origin = "http://localhost:3001"

func handle[In, Out any](run func(context.Context, In) (Out, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Origin") != origin {
			http.Error(w, "", http.StatusForbidden)
			return
		}
		h := w.Header()
		h.Set("Access-Control-Allow-Origin", origin)
		h.Set("Access-Control-Allow-Credentials", "true")
		h.Set("Access-Control-Allow-Headers", "Content-Type")
		h.Set("Vary", "Origin")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		var in In
		if r.Method != http.MethodPost || json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&in) != nil {
			http.Error(w, "", http.StatusBadRequest)
			return
		}
		out, err := run(r.Context(), in)
		if err != nil {
			log.Print("ai gagal: ", err)
			http.Error(w, "", http.StatusBadGateway)
			return
		}
		h.Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(out)
	}
}

func main() {
	key := os.Getenv("NVIDIA_API_KEY")
	if key == "" {
		log.Fatal("NVIDIA_API_KEY belum diisi")
	}
	s := ai.New(nil, ai.NewClient("https://integrate.api.nvidia.com/v1", key))
	mux := http.NewServeMux()
	mux.HandleFunc("/v1/onboarding/assist", handle(func(ctx context.Context, in contract.StoryRequest) (contract.StoryResult, error) {
		return s.Story(ctx, "lokal", in)
	}))
	mux.HandleFunc("/coba/tanya", handle(func(ctx context.Context, in struct {
		Question string                `json:"question"`
		Before   []string              `json:"before"`
		Period   string                `json:"period"`
		Report   contract.ReportDetail `json:"report"`
	}) (contract.AskReportResult, error) {
		return s.AskAbout(ctx, in.Report, in.Period, in.Question, in.Before)
	}))
	log.Print("AI lokal siap")
	server := http.Server{Addr: "127.0.0.1:8080", Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(server.ListenAndServe())
}
