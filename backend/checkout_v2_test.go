package main

import (
	"encoding/json"
	"github.com/gin-gonic/gin"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestCheckoutCanonicalBasket(t *testing.T) {
	for _, input := range []string{`{"id_produk":4,"jumlah":2,"metode_pembayaran":"Transfer"}`, `{"items":[{"id_produk":4,"jumlah":2}],"metode_pembayaran":"Transfer"}`} {
		var b checkoutBody
		if json.Unmarshal([]byte(input), &b) != nil || !b.normalize() || b.Items[0].Quantity != 2 {
			t.Fatal("single product")
		}
	}
	b := checkoutBody{Items: []saleLine{{6, 1}, {2, 1}}, Payment: "QRIS"}
	if !b.normalize() || b.Items[0].Product != 2 {
		t.Fatal("lock order")
	}
	for _, bad := range [][]saleLine{{}, {{1, 1}, {1, 2}}, {{0, 1}}, {{1, -1}}, make([]saleLine, 101)} {
		b.Items = bad
		if b.normalize() {
			t.Fatal("invalid items accepted")
		}
	}
}
func TestExpiredSessionRejected(t *testing.T) {
	const key = "expired-test-session"
	sessionMu.Lock()
	sessions[key] = Session{UserID: 1, ExpiresAt: time.Now().Add(-time.Minute)}
	sessionMu.Unlock()
	r := gin.New()
	r.GET("/", requireAuth(nil))
	req := httptest.NewRequest("GET", "/", nil)
	req.AddCookie(&http.Cookie{Name: "session_token", Value: key})
	out := httptest.NewRecorder()
	r.ServeHTTP(out, req)
	sessionMu.Lock()
	_, exists := sessions[key]
	sessionMu.Unlock()
	if out.Code != 401 || exists {
		t.Fatal("expired session accepted or retained")
	}
}
