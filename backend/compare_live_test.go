package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

func TestCompareLive(t *testing.T) {
	if os.Getenv("MONO_TEST_DB") != "1" {
		t.Skip("requires explicit opt-in to a configured MySQL database")
	}
	db, e := connectDatabase()
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	for _, q := range []string{"SELECT DATABASE(),CURRENT_USER()", "SHOW GRANTS", "SELECT table_name,group_concat(concat(column_name,':',column_type,' ',extra) order by ordinal_position) FROM information_schema.columns WHERE table_schema=database() AND table_name IN ('users','pelanggan','produk','penjualan','audit_log') GROUP BY table_name", "SELECT table_name,column_name,referenced_table_name FROM information_schema.key_column_usage WHERE table_schema=database() AND referenced_table_name IS NOT NULL", "SELECT COUNT(*) AS overflow_risk FROM produk WHERE harga*stok>9999999999999.99", "SELECT COUNT(*) AS duplicate_login_email FROM (SELECT p.email FROM users u JOIN pelanggan p USING(id_pelanggan) WHERE u.is_active=1 GROUP BY p.email HAVING COUNT(*)>1) x", "SELECT COUNT(*) AS missing_customer FROM users u LEFT JOIN pelanggan p USING(id_pelanggan) WHERE role='pelanggan' AND p.id_pelanggan IS NULL"} {
		r, e := db.Query(q)
		if e != nil {
			t.Error(e)
			continue
		}
		cols, _ := r.Columns()
		fmt.Println(cols)
		for r.Next() {
			s := make([]string, len(cols))
			p := make([]any, len(cols))
			for i := range p {
				p[i] = &s[i]
			}
			if e := r.Scan(p...); e != nil {
				t.Error(e)
			}
			fmt.Println(s)
		}
		r.Close()
	}
	if e := initEncryption(); e != nil {
		t.Fatal(e)
	}
	r, e := db.Query("SELECT telepon FROM pelanggan WHERE telepon IS NOT NULL")
	if e != nil {
		t.Fatal(e)
	}
	bad, n := 0, 0
	for r.Next() {
		var v string
		if e := r.Scan(&v); e != nil {
			t.Fatal(e)
		}
		n++
		if _, e := decryptPhone(v); e != nil {
			bad++
		}
	}
	if r.Err() != nil {
		t.Fatal(r.Err())
	}
	r.Close()
	fmt.Println("phones", n, "invalid", bad)
	if bad > 0 {
		t.Errorf("%d phone values could not be decrypted", bad)
	}
	queries := []string{loginSQL}
	files, _ := filepath.Glob("*.go")
	for _, file := range files {
		if strings.HasSuffix(file, "_test.go") {
			continue
		}
		f, _ := parser.ParseFile(token.NewFileSet(), file, nil, 0)
		ast.Inspect(f, func(n ast.Node) bool {
			l, ok := n.(*ast.BasicLit)
			if !ok || l.Kind != token.STRING {
				return true
			}
			s, _ := strconv.Unquote(l.Value)
			s = strings.TrimSpace(s)
			if strings.HasSuffix(s, " OR (") &&
				strings.HasPrefix(loginSQL, s) {
				return true
			}
			// penjualan.go wraps its paged query at runtime, so this fragment is not a statement.
			if strings.HasSuffix(s, " FROM (") {
				return true
			}
			if strings.HasPrefix(s, "SELECT EXISTS(") && strings.HasSuffix(s, "(") {
				s += legacyAliasSQL + "))"
			}
			if strings.HasPrefix(s, "SELECT ") || strings.HasPrefix(s, "SELECT\n") || strings.HasPrefix(s, "UPDATE ") || strings.HasPrefix(s, "INSERT INTO ") || strings.HasPrefix(s, "DELETE FROM ") {
				queries = append(queries, s)
			}
			return true
		})
	}
	for _, q := range queries {
		s, e := db.Prepare(q)
		if e != nil {
			t.Error(q, e)
		} else {
			s.Close()
		}
	}
	fmt.Println("queries checked", len(queries))
}
