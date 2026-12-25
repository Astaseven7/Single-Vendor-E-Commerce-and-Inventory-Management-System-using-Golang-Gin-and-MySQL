package main

import (
	"database/sql"
	"errors"
	"log"
	"os"

	"golang.org/x/crypto/bcrypt"
)

// prepareDocker finishes a freshly seeded Docker database: seeded phone numbers
// are encrypted here because only the backend holds AES_KEY, and demo accounts
// are created only while the users table is still empty.
func prepareDocker(db *sql.DB) error {
	var plain bool
	if err := db.QueryRow("SELECT EXISTS(SELECT 1 FROM pelanggan WHERE telepon IS NOT NULL AND telepon NOT LIKE 'enc:v1:%')").Scan(&plain); err != nil {
		return err
	}
	if plain {
		if err := migratePhoneEncryption(db); err != nil {
			return err
		}
	}
	return createDemoAccounts(db, os.Getenv("MONO_DEMO_PASSWORD"))
}

func createDemoAccounts(db *sql.DB, password string) error {
	if password == "" {
		return nil
	}
	if len(password) < 12 || len(password) > 72 {
		return errors.New("MONO_DEMO_PASSWORD harus 12-72 byte")
	}
	var users, customers int
	if err := db.QueryRow("SELECT (SELECT COUNT(*) FROM users),(SELECT COUNT(*) FROM pelanggan WHERE id_pelanggan=1)").Scan(&users, &customers); err != nil {
		return err
	}
	if users > 0 {
		return nil
	}
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	accounts := []struct {
		name, role string
		customer   any
	}{{"admin01", "admin", nil}, {"superadmin01", "super_admin", nil}}
	if customers == 1 {
		accounts = append(accounts, struct {
			name, role string
			customer   any
		}{"pelanggan01", "pelanggan", 1})
	}
	for _, a := range accounts {
		hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
		if err != nil {
			return err
		}
		if _, err = tx.Exec("INSERT INTO users(id_pelanggan,username,password_hash,role) VALUES(?,?,?,?)", a.customer, a.name, string(hash), a.role); err != nil {
			return err
		}
	}
	if err := tx.Commit(); err != nil {
		return err
	}
	log.Printf("Akun demo dibuat: %d", len(accounts))
	return nil
}
