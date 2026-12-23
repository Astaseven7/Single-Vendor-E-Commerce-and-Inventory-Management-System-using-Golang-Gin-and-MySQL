package main

import (
	"github.com/gin-gonic/gin"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestRecoveryCodes(t *testing.T) {
	var code string
	r := &recovery{pending: map[string]challenge{}, send: func(to, s string) error { code = s; return nil }}
	ch := challenge{id: 9, role: "pelanggan"}
	r.issue("a", ch, "test@example.invalid")
	if len(code) != 6 {
		t.Fatal("code length")
	}
	if _, ok := r.take("a"); ok {
		t.Fatal("unverified ticket accepted")
	}
	for i := 0; i < 5; i++ {
		if r.verify("a", "wrong") != "" {
			t.Fatal("wrong code accepted")
		}
	}
	if r.verify("a", code) != "" {
		t.Fatal("attempt limit")
	}
	r.issue("b", ch, "test@example.invalid")
	expired := r.pending["b"]
	expired.expires = time.Now().Add(-time.Minute)
	r.pending["b"] = expired
	if r.verify("b", code) != "" {
		t.Fatal("expired code")
	}
	r.issue("c", ch, "test@example.invalid")
	token := r.verify("c", code)
	if token == "" || r.verify("c", code) != "" {
		t.Fatal("verification failed")
	}
	if got, ok := r.take(token); !ok || got.id != 9 {
		t.Fatal("reset failed")
	}
	if _, ok := r.take(token); ok {
		t.Fatal("replay")
	}
}

func TestRecoveryGuards(t *testing.T) {
	router := gin.New()
	registerRecovery(router, nil)
	for _, tc := range []struct {
		path, body string
		want       int
	}{
		{"admin", "{}", 401},
		{"request", `{"role":"admin","email":"test@example.invalid"}`, 400},
		{"verify", `{"ticket":"invalid","code":"000000"}`, 400},
		{"reset", `{"token":"invalid","password":"new-test-password"}`, 400},
	} {
		req := httptest.NewRequest("POST", "/api/recovery/"+tc.path, strings.NewReader(tc.body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)
		if w.Code != tc.want {
			t.Fatalf("%s: %d", tc.path, w.Code)
		}
	}
}
