package main

import (
	"context"
	"github.com/gin-gonic/gin"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func TestProfileIsolation(t *testing.T) {
	id := int64(1)
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Set("user", User{IDPelanggan: &id})
	c.Request = httptest.NewRequest("PUT", "/api/profile", strings.NewReader(`{"id_pelanggan":2}`))
	c.Request.Header.Set("Content-Type", "application/json")
	customerProfileHandler(nil)(c)
	if c.Writer.Status() != 409 {
		t.Fatal(c.Writer.Status())
	}
}
func TestProfileRoundTrip(t *testing.T) {
	if os.Getenv("MONO_TEST_DB") != "1" {
		t.Skip()
	}
	db, e := connectDatabase()
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	if e = initEncryption(); e != nil {
		t.Fatal(e)
	}
	tx, e := db.Begin()
	if e != nil {
		t.Fatal(e)
	}
	defer tx.Rollback()
	var id int64
	if e = tx.QueryRow("SELECT COALESCE(MAX(id_pelanggan),0)+1 FROM pelanggan").Scan(&id); e != nil {
		t.Fatal(e)
	}
	p := customerProfile{ID: id, Name: "Test", Email: "test@example.invalid", Phone: "081234567890", Address: "Line one\nLine two", City: "Test City", Postal: "01234"}
	if _, e = tx.Exec("INSERT INTO pelanggan(id_pelanggan,nama,email) VALUES(?,?,?)", id, "Before", p.Email); e != nil {
		t.Fatal(e)
	}
	ctx := context.Background()
	if e = saveCustomerProfile(ctx, tx, id, p); e != nil {
		t.Fatal(e)
	}
	got, e := loadCustomerProfile(ctx, tx, id)
	if e != nil || got != p {
		t.Fatal(e, got)
	}
}
