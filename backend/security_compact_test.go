package main

import (
	"os"
	"testing"
)

func TestPythonEncryption(t *testing.T) {
	if err := initEncryption(); err != nil {
		t.Fatal(err)
	}

	ciphertext := os.Getenv("PYTHON_TEST_CIPHERTEXT")

	if ciphertext == "" {
		t.Skip("Ciphertext pengujian Python belum disiapkan")
	}

	hasil, err := decryptPhone(ciphertext)
	if err != nil {
		t.Fatal(err)
	}

	if hasil != "081234567890" {
		t.Fatal("Hasil dekripsi tidak sesuai")
	}

	t.Log("Kompatibilitas Python dan Golang berhasil")
}
