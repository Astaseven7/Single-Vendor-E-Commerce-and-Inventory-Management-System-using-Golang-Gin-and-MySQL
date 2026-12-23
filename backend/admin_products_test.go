package main

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/csv"
	"encoding/json"
	"errors"
	"fmt"
	"math/rand/v2"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func TestProductWritePermissions(t *testing.T) {
	r := gin.New()
	registerProdukRoutes(r, nil)
	for _, method := range []string{"POST", "PUT", "DELETE"} {
		path := "/api/produk"
		if method != "POST" {
			path += "/1"
		}
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(method, path, nil))
		if w.Code != 401 {
			t.Errorf("%s guest: %d", method, w.Code)
		}
	}
}

// Opt-in only. Uses a disposable product and the local JMeter test accounts.
// The normal INSERT, UPDATE and DELETE audit records are retained.
func TestAdminProductsBrowser(t *testing.T) {
	if os.Getenv("MONO_TEST_PRODUCTS") != "1" {
		t.Skip("requires local MySQL, test users, Chrome and Playwright")
	}
	env, err := godotenv.Read(".env")
	if err != nil || env["DB_HOST"] != "127.0.0.1" {
		t.Fatal("requires loopback MySQL")
	}
	db, err := connectDatabase()
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	id := 1000000000 + rand.IntN(1000000000)
	name := fmt.Sprintf("MonoTest%d", id)
	var existing int
	if err := db.QueryRow("SELECT COUNT(*) FROM produk WHERE id_produk=? OR nama_produk LIKE ?", id, name+"%").Scan(&existing); err != nil || existing != 0 {
		t.Fatal("cannot reserve test ID", err)
	}
	var total int
	if err := db.QueryRow("SELECT COUNT(*) FROM produk").Scan(&total); err != nil {
		t.Fatal(err)
	}
	t.Log("products before", total, "test ID", id)
	input := map[string]any{"id": id, "name": name, "total": total}
	for _, role := range []string{"admin", "pelanggan"} {
		f, err := os.Open("../testing/data/users_" + role + ".csv")
		if err != nil {
			t.Fatal(err)
		}
		reader := csv.NewReader(f)
		_, err = reader.Read()
		if err != nil {
			f.Close()
			t.Fatal(err)
		}
		record, err := reader.Read()
		f.Close()
		if err != nil || len(record) != 2 {
			t.Fatal("missing test credentials", role)
		}
		input[role] = LoginRequest{Username: record[0], Password: record[1]}
	}
	mux := http.NewServeMux()
	server := httptest.NewUnstartedServer(mux)
	origin := "http://" + server.Listener.Addr().String()
	t.Setenv("FRONTEND_ORIGIN", origin)
	input["origin"] = origin
	r := gin.New()
	r.Use(corsMiddleware(), authThrottle(), func(c *gin.Context) {
		c.Next()
		if c.Writer.Status() >= 300 || c.Request.Method == "GET" || c.FullPath() == "/api/login" {
			return
		}
		var n string
		var price float64
		var stock int
		err := db.QueryRow("SELECT nama_produk,harga,stok FROM produk WHERE id_produk=?", id).Scan(&n, &price, &stock)
		switch c.Request.Method {
		case "POST":
			if err != nil || n != name+" <A>" || price != 1234.56 || stock != 7 {
				t.Error("insert not persisted", err)
			}
		case "PUT":
			if err != nil || n != name+" edited" || price != 5678.9 || stock != 0 {
				t.Error("update not persisted", err)
			}
		case "DELETE":
			if !errors.Is(err, sql.ErrNoRows) {
				t.Error("product not removed", err)
			}
		}
	})
	registerAuthRoutes(r, db)
	registerProdukRoutes(r, db)
	mux.Handle("/api/", r)
	mux.Handle("/", http.FileServer(http.Dir("../frontend")))
	server.Start()
	defer server.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	cmd := exec.CommandContext(ctx, "node", "testdata/admin-products.cjs")
	data, err := json.Marshal(input)
	if err != nil {
		t.Fatal(err)
	}
	cmd.Stdin = bytes.NewReader(data)
	output, runErr := cmd.CombinedOutput()
	t.Log(string(output))
	if runErr != nil {
		t.Error(runErr)
	}
	var left int
	if err := db.QueryRow("SELECT COUNT(*) FROM produk WHERE id_produk=?", id).Scan(&left); err != nil || left != 0 {
		t.Error("check test product", id, err)
	}
}
