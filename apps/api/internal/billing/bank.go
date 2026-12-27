package billing

import (
	_ "embed"
	"encoding/json"
)

// bank.json salinan contracts/bank.json, daftar yang juga dipakai tampilan. Dijaga sama oleh uji.
//
//go:embed bank.json
var rawBanks []byte

var banks = func() map[string]bool {
	var list []struct {
		Name string `json:"nama"`
	}
	if err := json.Unmarshal(rawBanks, &list); err != nil {
		panic(err)
	}
	out := make(map[string]bool, len(list))
	for _, b := range list {
		out[b.Name] = true
	}
	return out
}()
