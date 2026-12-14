package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"errors"
	"fmt"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

const phonePrefix = "enc:v1:"

var phoneCipher cipher.AEAD

func initEncryption() error {
	keyText := os.Getenv("AES_KEY")

	if keyText == "" {
		env, err := godotenv.Read(".env")
		if err != nil {
			return err
		}
		keyText = env["AES_KEY"]
	}

	key, err := base64.StdEncoding.DecodeString(keyText)

	if err != nil || len(key) != 32 {
		return errors.New("AES_KEY harus berupa 32 byte dalam Base64")
	}

	block, err := aes.NewCipher(key)

	if err != nil {
		return err
	}

	phoneCipher, err = cipher.NewGCM(block)

	return err
}

func encryptPhone(plaintext string) (string, error) {

	if phoneCipher == nil {
		return "", errors.New("AES belum diinisialisasi")
	}

	nonce := make([]byte, phoneCipher.NonceSize())

	if _, err := rand.Read(nonce); err != nil {
		return "", err
	}

	encrypted := phoneCipher.Seal(
		nil,
		nonce,
		[]byte(plaintext),
		nil,
	)

	result := append(nonce, encrypted...)

	return phonePrefix +
		base64.StdEncoding.EncodeToString(result), nil
}

func decryptPhone(ciphertext string) (string, error) {

	if phoneCipher == nil {
		return "", errors.New("AES belum diinisialisasi")
	}

	if !strings.HasPrefix(ciphertext, phonePrefix) {
		return "", errors.New("Data telepon belum terenkripsi")
	}

	raw, err := base64.StdEncoding.DecodeString(
		strings.TrimPrefix(ciphertext, phonePrefix),
	)

	if err != nil {
		return "", err
	}

	nonceSize := phoneCipher.NonceSize()

	if len(raw) < nonceSize+phoneCipher.Overhead() {
		return "", errors.New("Ciphertext tidak valid")
	}

	nonce := raw[:nonceSize]
	encrypted := raw[nonceSize:]

	plaintext, err := phoneCipher.Open(
		nil,
		nonce,
		encrypted,
		nil,
	)

	if err != nil {
		return "", err
	}

	return string(plaintext), nil
}


func migratePhoneEncryption(db *sql.DB) error {

	tx, err := db.Begin()

	if err != nil {
		return err
	}

	defer tx.Rollback()

	rows, err := tx.Query(`
		SELECT id_pelanggan, telepon
		FROM pelanggan
		WHERE telepon IS NOT NULL
		FOR UPDATE
	`)

	if err != nil {
		return err
	}

	type PhoneData struct {
		ID      int
		Telepon string
	}

	data := make([]PhoneData, 0)

	for rows.Next() {
		var p PhoneData

		if err := rows.Scan(&p.ID, &p.Telepon); err != nil {
			rows.Close()
			return err
		}

		data = append(data, p)
	}

	err = rows.Err()
	rows.Close()

	if err != nil {
		return err
	}

	total := 0

	for _, p := range data {

		if strings.HasPrefix(p.Telepon, phonePrefix) {

			if _, err := decryptPhone(p.Telepon); err != nil {
				return fmt.Errorf(
					"Data pelanggan %d gagal diverifikasi: %w",
					p.ID, err,
				)
			}

			continue
		}

		encrypted, err := encryptPhone(p.Telepon)

		if err != nil {
			return err
		}

		decoded, err := decryptPhone(encrypted)

		if err != nil || decoded != p.Telepon {
			return errors.New("Verifikasi enkripsi gagal")
		}

		_, err = tx.Exec(
			`UPDATE pelanggan
			SET telepon = ?
			WHERE id_pelanggan = ?`,
			encrypted,
			p.ID,
		)

		if err != nil {
			return err
		}

		total++
	}

	if err := tx.Commit(); err != nil {
		return err
	}

	fmt.Printf(
		"Enkripsi berhasil: %d nomor telepon\n",
		total,
	)

	return nil
}
