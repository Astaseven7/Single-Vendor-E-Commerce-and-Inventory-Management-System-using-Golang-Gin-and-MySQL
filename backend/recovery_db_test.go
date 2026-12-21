package main

import (
	"fmt"
	"golang.org/x/crypto/bcrypt"
	"os"
	"testing"
	"time"
)

func TestRecoveryDatabase(t *testing.T) {
	if os.Getenv("MONO_TEST_DB") != "1" {
		t.Skip("Local MySQL only")
	}
	db, err := connectDatabase()
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	tx, err := db.Begin()
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback()
	name := fmt.Sprintf("probe%d", time.Now().UnixNano())
	var id int64
	if err = tx.QueryRow("SELECT COALESCE(MAX(id_pelanggan),0)+1 FROM pelanggan").Scan(&id); err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec("INSERT INTO pelanggan(id_pelanggan,nama,email) VALUES(?,?,?)", id, name, name+"@example.invalid"); err != nil {
		t.Fatal(err)
	}
	old, err := bcrypt.GenerateFromPassword([]byte("test-before"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	result, err := tx.Exec("INSERT INTO users(id_pelanggan,username,password_hash,role) VALUES(?,?,?,'pelanggan')", id, name, string(old))
	if err != nil {
		t.Fatal(err)
	}
	uid, err := result.LastInsertId()
	if err != nil {
		t.Fatal(err)
	}
	next, err := bcrypt.GenerateFromPassword([]byte("test-after"), bcrypt.DefaultCost)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec("UPDATE users SET password_hash=? WHERE id_user=? AND role=? AND is_active=1 AND BINARY password_hash=?", string(next), uid, "pelanggan", string(old)); err != nil {
		t.Fatal(err)
	}
	var stored []byte
	if err = tx.QueryRow("SELECT password_hash FROM users WHERE id_user=?", uid).Scan(&stored); err != nil {
		t.Fatal(err)
	}
	if bcrypt.CompareHashAndPassword(stored, []byte("test-after")) != nil || bcrypt.CompareHashAndPassword(stored, []byte("test-before")) == nil {
		t.Fatal("Unexpected password after reset")
	}
	if err = tx.Rollback(); err != nil {
		t.Fatal(err)
	}
}
