package main

import (
	"github.com/gin-gonic/gin"
	"net/http/httptest"
	"os"
	"testing"
)

func TestStaffGuestAccess(t *testing.T) {
	r := gin.New()
	registerAuthRoutes(r, nil)
	for _, path := range []string{"/api/admin/check", "/api/super-admin/check"} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != 401 {
			t.Errorf("%s: got %d", path, w.Code)
		}
	}
}

func TestStaffRoleAccess(t *testing.T) {
	for _, tc := range []struct {
		role         string
		admin, super int
	}{
		{"pelanggan", 403, 403}, {"admin", 200, 403}, {"super_admin", 200, 200},
	} {
		t.Run(tc.role, func(t *testing.T) {
			r := gin.New()
			r.Use(func(c *gin.Context) { c.Set("user", User{Role: tc.role}) })
			ok := func(c *gin.Context) { c.Status(200) }
			r.GET("/admin", requireRole("admin", "super_admin"), ok)
			r.GET("/super-admin", requireRole("super_admin"), ok)
			for path, want := range map[string]int{"/admin": tc.admin, "/super-admin": tc.super} {
				w := httptest.NewRecorder()
				r.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
				if w.Code != want {
					t.Errorf("%s: got %d want %d", path, w.Code, want)
				}
			}
		})
	}
}

func TestStaffAccounts(t *testing.T) {
	if os.Getenv("MONO_TEST_DB") != "1" {
		t.Skip("Set MONO_TEST_DB=1 for local MySQL")
	}
	db, err := connectDatabase()
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	for _, role := range []string{"admin", "super_admin"} {
		var n int
		if err := db.QueryRow("SELECT COUNT(*) FROM users WHERE role=? AND is_active=1", role).Scan(&n); err != nil {
			t.Fatal(err)
		}
		t.Logf("%s: %d active", role, n)
		if n == 0 {
			t.Errorf("No active %s", role)
		}
	}
}
