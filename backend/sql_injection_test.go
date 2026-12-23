package main

import (
	"context"
	"fmt"
	"os"
	"testing"
)

func TestSQLInjectionDemo(t *testing.T) {
	if os.Getenv("MONO_TEST_DB") != "1" {
		t.Skip("Set MONO_TEST_DB=1 on an isolated MySQL fixture")
	}

	db, err := connectDatabase()

	if err != nil {
		t.Fatal(err)
	}

	defer db.Close()

	ctx := context.Background()

	baseQuery := `
		SELECT COUNT(*)
		FROM (
			SELECT 'demo_pelanggan' AS username
			UNION ALL
			SELECT 'demo_admin' AS username
		) AS akun_demo
		WHERE username = `

	input := "' OR '1'='1"

	var hasilRentan int
	var hasilAman int
	var hasilNormal int

	queryRentan := baseQuery + "'" + input + "'"

	err = db.QueryRowContext(
		ctx,
		queryRentan,
	).Scan(&hasilRentan)

	if err != nil {
		t.Fatal(err)
	}

	fmt.Println("=== SEBELUM PERBAIKAN ===")
	fmt.Println("Input:", input)
	fmt.Println("Jumlah data ditemukan:", hasilRentan)

	queryAman := baseQuery + "?"

	stmt, err := db.PrepareContext(
		ctx,
		queryAman,
	)

	if err != nil {
		t.Fatal(err)
	}

	defer stmt.Close()

	err = stmt.QueryRowContext(
		ctx,
		input,
	).Scan(&hasilAman)

	if err != nil {
		t.Fatal(err)
	}

	fmt.Println("=== SESUDAH PERBAIKAN ===")
	fmt.Println("Input:", input)
	fmt.Println("Jumlah data ditemukan:", hasilAman)

	err = stmt.QueryRowContext(
		ctx,
		"demo_pelanggan",
	).Scan(&hasilNormal)

	if err != nil {
		t.Fatal(err)
	}

	fmt.Println("=== INPUT NORMAL ===")
	fmt.Println("Jumlah data ditemukan:", hasilNormal)

	if hasilRentan != 2 ||
		hasilAman != 0 ||
		hasilNormal != 1 {

		t.Fatal("Pengujian SQL Injection gagal")
	}

	fmt.Println("KESIMPULAN:")
	fmt.Println("Prepared statement berhasil mencegah SQL Injection pada query pengujian.")
}
