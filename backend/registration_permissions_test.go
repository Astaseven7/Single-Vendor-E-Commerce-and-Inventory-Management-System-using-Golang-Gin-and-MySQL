package main

import (
	"fmt"
	"golang.org/x/crypto/bcrypt"
	"os"
	"testing"
	"time"
)

func TestRegistrationPermissions(t *testing.T) {
	if os.Getenv("MONO_TEST_DB") != "1" {
		t.Skip("Set MONO_TEST_DB=1 to test MySQL registration permissions")
	}
	db, err := connectDatabase()
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	username := fmt.Sprintf("probe%d", time.Now().UnixNano())
	email := username + "@example.invalid"
	hash, err := bcrypt.GenerateFromPassword([]byte("test-only"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	tx, err := db.Begin()
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback()
	var id int64
	if err = tx.QueryRow("SELECT COALESCE(MAX(id_pelanggan),0) FROM pelanggan").Scan(&id); err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec("INSERT INTO pelanggan (id_pelanggan,nama,email) VALUES (?,?,?)", id+1, "Rollback Test", email); err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec("INSERT INTO users (id_pelanggan,username,password_hash,role) VALUES (?,?,?,'pelanggan')", id+1, username, string(hash)); err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{username, email} {
		var u User
		var stored string
		err = tx.QueryRow(loginSQL, key, key, key, key).Scan(&u.ID, &u.IDPelanggan, &u.Username, &stored, &u.Role, &u.IsActive)
		if err != nil || u.Username != username || bcrypt.CompareHashAndPassword([]byte(stored), []byte("test-only")) != nil {
			t.Fatal("login lookup failed", err)
		}
	}
	if err = tx.Rollback(); err != nil {
		t.Fatal(err)
	}
}
