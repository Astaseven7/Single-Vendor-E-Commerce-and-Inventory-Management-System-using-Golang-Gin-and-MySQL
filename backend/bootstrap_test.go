package main

import (
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func throttledAfter(t *testing.T, env string, requests int) int {
	t.Helper()
	t.Setenv("AUTH_RATE_LIMIT", env)
	router := gin.New()
	router.Use(authThrottle())
	router.POST("/api/login", func(c *gin.Context) { c.Status(200) })
	for i := 0; i < requests; i++ {
		w := httptest.NewRecorder()
		router.ServeHTTP(w, httptest.NewRequest("POST", "/api/login", nil))
		if w.Code == 429 {
			return i
		}
	}
	return requests
}

func TestAuthRateLimitOverride(t *testing.T) {
	for env, want := range map[string]int{"": 20, "0": 20, "invalid": 20, "30": 30} {
		if got := throttledAfter(t, env, 40); got != want {
			t.Errorf("AUTH_RATE_LIMIT=%q: limited after %d, want %d", env, got, want)
		}
	}
}

func TestDemoAccountsOptIn(t *testing.T) {
	if err := createDemoAccounts(nil, ""); err != nil {
		t.Fatal("empty password must skip account creation")
	}
	if createDemoAccounts(nil, "short") == nil {
		t.Fatal("short password must be rejected")
	}
}
