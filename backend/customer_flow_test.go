package main

import (
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestCustomerGuestFlow(t *testing.T) {
	r := gin.New()
	r.Use(corsMiddleware())
	registerAuthRoutes(r, nil)
	for _, tc := range []struct {
		method, path, body string
		status             int
	}{
		{"OPTIONS", "register", "", 204},
		{"POST", "register", "{}", 400},
		{"POST", "register", `{"name":"Test","email":"bad","password":"temporary-test"}`, 400},
		{"POST", "register", `{"name":"Test","email":"test@example.invalid","password":"short"}`, 400},
		{"POST", "login", "{}", 400},
		{"GET", "me", "", 401},
		{"POST", "logout", "", 200},
	} {
		req := httptest.NewRequest(tc.method, "/api/"+tc.path, strings.NewReader(tc.body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Origin", "http://127.0.0.1:5500")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != tc.status || w.Header().Get("Access-Control-Allow-Credentials") != "true" {
			t.Errorf("%s: %d %s", tc.path, w.Code, w.Body.String())
		}
	}
}
