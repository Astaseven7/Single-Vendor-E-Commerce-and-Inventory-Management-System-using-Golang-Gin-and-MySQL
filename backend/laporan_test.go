package main

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestReportInvalidDates(t *testing.T) {
	r := gin.New()
	r.GET("/", getLaporan(nil))
	for _, query := range []string{"tanggal_awal=2026-02-29", "tanggal_awal=0000-01-01", "tanggal_awal=2025-02-01&tanggal_akhir=2025-01-31", "tanggal_akhir=invalid"} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest("GET", "/?"+query, nil))
		if w.Code != 400 {
			t.Fatalf("unexpected status %d", w.Code)
		}
	}
}

func TestReportSourcesAndStream(t *testing.T) {
	if os.Getenv("MONO_TEST_REPORTS") != "1" {
		t.Skip("requires reconciled summary fixture")
	}
	db, err := connectDatabase()
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	r := gin.New()
	r.Use(func(c *gin.Context) { c.Set("user", User{ID: 1, Role: "admin"}) })
	for _, mode := range []string{"0", "1"} {
		t.Setenv("MONO_SALES_SUMMARY", mode)
		r.GET("/"+mode, getLaporan(db))
	}
	read := func(path string) []byte {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != 200 {
			t.Fatalf("%s status %d", path, w.Code)
		}
		return w.Body.Bytes()
	}
	for _, dates := range []string{"2026-01-01&tanggal_akhir=2026-12-31", "2024-12-31&tanggal_akhir=2025-01-01", "2026-12-23&tanggal_akhir=2026-12-23", "2030-01-01&tanggal_akhir=2030-01-01"} {
		suffix := "?tanggal_awal=" + dates
		raw := read("/0" + suffix)
		streamed := bytes.Split(bytes.TrimSpace(read("/1"+suffix+"&stream=1")), []byte("\n"))
		if len(streamed) != 2 || !bytes.Equal(raw, streamed[1]) || !bytes.Equal(raw, read("/1"+suffix)) {
			t.Fatalf("source, stream or cache mismatch for %s", dates)
		}
		var first, full map[string]json.RawMessage
		if json.Unmarshal(streamed[0], &first) != nil || json.Unmarshal(raw, &full) != nil {
			t.Fatal("invalid JSON")
		}
		for _, key := range []string{"ringkasan", "laporan_bulanan", "total_orders"} {
			if len(first[key]) == 0 || !bytes.Equal(first[key], full[key]) {
				t.Fatalf("mismatch %s", key)
			}
		}
	}
}
