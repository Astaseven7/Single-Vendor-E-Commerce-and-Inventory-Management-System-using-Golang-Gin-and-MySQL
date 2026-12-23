package main

import (
	"encoding/json"
	"github.com/gin-gonic/gin"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"
)

func TestHTTPControls(t *testing.T) {
	t.Setenv("FRONTEND_ORIGIN", "https://shop.example")
	t.Setenv("COOKIE_SECURE", "true")
	r := gin.New()
	r.Use(corsMiddleware(), authThrottle())
	registerAuthRoutes(r, nil)
	registerProdukRoutes(r, nil)
	registerDashboardRoutes(r, nil)
	registerCheckoutRoutes(r, nil)
	send := func(method, path, origin string, want int) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, path, nil)
		req.Header.Set("Origin", origin)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != want || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("%s: got %d, want %d", path, w.Code, want)
		}
		return w
	}
	for _, path := range []string{"/api/produk", "/api/produk/1", "/api/dashboard"} {
		send("GET", path, "", 401)
	}
	send("POST", "/api/checkout", "", 401)
	send("POST", "/api/logout", "https://other.example", 403)
	send("OPTIONS", "/api/login", "null", 403)
	w := send("POST", "/api/logout", "https://shop.example", 200)
	cookies := w.Result().Cookies()
	if len(cookies) != 1 || !cookies[0].Secure || !cookies[0].HttpOnly || cookies[0].SameSite != http.SameSiteStrictMode || cookies[0].MaxAge >= 0 {
		t.Fatal("logout cookie")
	}
	for i := 0; i < 20; i++ {
		send("POST", "/api/login", "", 415)
	}
	send("POST", "/api/login", "", 429)
}

func TestDashboardLocal(t *testing.T) {
	if os.Getenv("MONO_TEST_DB") != "1" {
		t.Skip("local MySQL")
	}
	db, err := connectDatabase()
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	router := gin.New()
	userID := 1
	router.Use(invalidateDashboard, func(c *gin.Context) { c.Set("user", User{ID: userID, Role: "admin"}) })
	router.GET("/", getDashboard(db))
	router.POST("/change", func(c *gin.Context) { c.Status(204) })
	w := httptest.NewRecorder()
	start := time.Now()
	router.ServeHTTP(w, httptest.NewRequest("GET", "/", nil))
	t.Log("dashboard", time.Since(start))
	if w.Code != 200 {
		t.Fatalf("dashboard status %d", w.Code)
	}
	var response struct {
		Data struct{ Sales []struct{ Tanggal string } }
	}
	if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil || len(response.Data.Sales) != 7 {
		t.Fatal("dashboard must return seven days", err)
	}

	cached := httptest.NewRecorder()
	start = time.Now()
	router.ServeHTTP(cached, httptest.NewRequest("GET", "/", nil))
	t.Log("dashboard cached", time.Since(start))
	if cached.Body.String() != w.Body.String() {
		t.Fatal("cached response changed")
	}
	if err := db.Close(); err != nil {
		t.Fatal(err)
	}
	userID = 2
	other := httptest.NewRecorder()
	router.ServeHTTP(other, httptest.NewRequest("GET", "/", nil))
	if other.Code != 500 {
		t.Fatal("reused another admin's cached response")
	}
	userID = 1
	before := dashboardRevision.Load()
	router.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("POST", "/change", nil))
	if before == dashboardRevision.Load() {
		t.Fatal("change did not invalidate dashboard")
	}
	after := httptest.NewRecorder()
	router.ServeHTTP(after, httptest.NewRequest("GET", "/", nil))
	if after.Code != 500 {
		t.Fatal("served invalidated data")
	}
}

func TestCatalogRoleHeaders(t *testing.T) {
	t.Setenv("FRONTEND_ORIGIN", "http://127.0.0.1:5500")
	r := gin.New()
	r.Use(corsMiddleware())
	r.GET("/", func(c *gin.Context) { c.Set("user", User{Role: "pelanggan"}) }, catalogRole, func(c *gin.Context) { c.Status(200) })
	w := httptest.NewRecorder()
	req := httptest.NewRequest("GET", "/", nil)
	req.Header.Set("Origin", "http://127.0.0.1:5500")
	r.ServeHTTP(w, req)
	if w.Code != 200 || w.Header().Get("X-Mono-Role") != "pelanggan" || w.Header().Get("Access-Control-Expose-Headers") != "X-Mono-Role" || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("catalog headers", w.Header())
	}
}
