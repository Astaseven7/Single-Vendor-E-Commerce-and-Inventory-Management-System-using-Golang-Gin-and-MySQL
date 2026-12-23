package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func TestCatalogSample(t *testing.T) {
	if os.Getenv("MONO_TEST_DB") != "1" {
		t.Skip("local MySQL")
	}
	db, e := connectDatabase()
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	var plan string
	if e = db.QueryRow("EXPLAIN FORMAT=JSON SELECT id_produk,nama_produk,kategori,harga,stok FROM produk ORDER BY id_produk LIMIT 4").Scan(&plan); e != nil {
		t.Fatal(e)
	}
	t.Log(plan)
	r := gin.New()
	r.GET("/api/produk", getProduk(db))
	for _, path := range []string{"/api/produk?page=1", "/api/produk?page=1&view=featured", "/api/produk?page=1&categories=omit"} {
		var samples []time.Duration
		var size int
		for i := 0; i < 55; i++ {
			w := httptest.NewRecorder()
			req := httptest.NewRequest("GET", path, nil)
			start := time.Now()
			r.ServeHTTP(w, req)
			elapsed := time.Since(start)
			if w.Code != 200 {
				t.Fatal(w.Code)
			}
			var result struct {
				Data       []Produk
				Categories []string
			}
			if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
				t.Fatal(err)
			}
			if strings.Contains(path, "featured") && len(result.Data) > 4 {
				t.Fatal("too many featured products")
			}
			if (path == "/api/produk?page=1") != (result.Categories != nil) {
				t.Fatal("unexpected categories", path)
			}
			size = w.Body.Len()
			if i >= 5 {
				samples = append(samples, elapsed)
			}
		}
		sort.Slice(samples, func(i, j int) bool { return samples[i] < samples[j] })
		t.Log(path, "p95", samples[47], "bytes", size)
	}
}

func TestDashboardPlans(t *testing.T) {
	if os.Getenv("MONO_TEST_DB") != "1" {
		t.Skip()
	}
	db, err := connectDatabase()
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	src, err := os.ReadFile("dashboard.go")
	if err != nil {
		t.Fatal(err)
	}
	for i, q := range strings.Split(string(src), "`") {
		if i%2 == 0 || !strings.HasPrefix(strings.TrimSpace(q), "SELECT") && !strings.HasPrefix(strings.TrimSpace(q), "WITH") {
			continue
		}
		rows, err := db.Query("EXPLAIN " + q)
		if err != nil {
			t.Fatal(err)
		}
		cols, _ := rows.Columns()
		for rows.Next() {
			values := make([]any, len(cols))
			ptrs := make([]any, len(cols))
			for j := range values {
				ptrs[j] = &values[j]
			}
			if err := rows.Scan(ptrs...); err != nil {
				t.Fatal(err)
			}
			for j, v := range values {
				if b, ok := v.([]byte); ok {
					values[j] = string(b)
				}
			}
			t.Log(i, values)
		}
		if err := rows.Err(); err != nil {
			t.Fatal(err)
		}
		rows.Close()
	}
}
