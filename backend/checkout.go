package main

import (
	"bytes"
	"crypto/sha256"
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/gin-gonic/gin"
	"github.com/go-sql-driver/mysql"
	"regexp"
	"sort"
)

type saleLine struct {
	Product  int32 `json:"id_produk"`
	Quantity int32 `json:"jumlah"`
}
type checkoutBody struct {
	saleLine
	Items    []saleLine `json:"items"`
	Payment  string     `json:"metode_pembayaran"`
	Customer *int64     `json:"id_pelanggan"`
}

var requestKey = regexp.MustCompile("^[a-zA-Z0-9_-]{16,80}$")

func (b *checkoutBody) normalize() bool {
	switch b.Payment {
	case "Tunai", "Transfer", "QRIS", "Kartu Debit":
	default:
		return false
	}
	if b.Items == nil {
		b.Items = []saleLine{b.saleLine}
	} else if b.Product != 0 || b.Quantity != 0 {
		return false
	}
	b.saleLine = saleLine{}
	if len(b.Items) == 0 || len(b.Items) > 100 {
		return false
	}
	// All baskets acquire product locks in the same order.
	sort.Slice(b.Items, func(i, j int) bool { return b.Items[i].Product < b.Items[j].Product })
	for i, line := range b.Items {
		if line.Product <= 0 || line.Quantity <= 0 || i > 0 && b.Items[i-1].Product == line.Product {
			return false
		}
	}
	return true
}
func checkout(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var b checkoutBody
		key := c.GetHeader("Idempotency-Key")
		if !requestKey.MatchString(key) || c.ShouldBindJSON(&b) != nil || !b.normalize() {
			c.JSON(400, gin.H{"message": "Invalid checkout or Idempotency-Key"})
			return
		}
		u := c.MustGet("user").(User)
		if u.IDPelanggan == nil || b.Customer != nil && *b.Customer != *u.IDPelanggan {
			c.JSON(403, gin.H{"message": "Customer session changed"})
			return
		}
		b.Customer = u.IDPelanggan
		raw, _ := json.Marshal(b)
		digest := sha256.Sum256(raw)
		ctx := c.Request.Context()
		fail := func() { c.JSON(503, gin.H{"message": "Checkout unavailable. Retry with the same key."}) }
		tx, err := db.BeginTx(ctx, nil)
		if err != nil {
			fail()
			return
		}
		defer tx.Rollback()
		// A conflicting insert waits until the original transaction commits or rolls back.
		_, err = tx.ExecContext(ctx, "INSERT INTO checkout_requests(id_pelanggan,request_key,fingerprint) VALUES(?,?,?)", *u.IDPelanggan, key, digest[:])
		if err != nil {
			var e *mysql.MySQLError
			if !errors.As(err, &e) || e.Number != 1062 {
				fail()
				return
			}
			var prev, reply []byte
			err = tx.QueryRowContext(ctx, "SELECT fingerprint,response_json FROM checkout_requests WHERE id_pelanggan=? AND request_key=?", *u.IDPelanggan, key).Scan(&prev, &reply)
			if err != nil || !json.Valid(reply) {
				fail()
				return
			}
			if !bytes.Equal(prev, digest[:]) {
				c.JSON(409, gin.H{"message": "Key already used for another order"})
				return
			}
			c.Header("Idempotency-Replayed", "true")
			c.Data(200, "application/json", reply)
			return
		}
		ids := make([]int64, 0, len(b.Items))
		for _, line := range b.Items {
			var stock int64
			var overflow bool
			err = tx.QueryRowContext(ctx, "SELECT stok,harga * ? > 9999999999999.99 FROM produk WHERE id_produk=? FOR UPDATE", line.Quantity, line.Product).Scan(&stock, &overflow)
			if errors.Is(err, sql.ErrNoRows) || err == nil && stock < int64(line.Quantity) {
				c.JSON(409, gin.H{"message": "Product unavailable or insufficient stock"})
				return
			}
			if err != nil {
				fail()
				return
			}
			if overflow {
				c.JSON(422, gin.H{"message": "Line total exceeds limit"})
				return
			}
			r, err := tx.ExecContext(ctx, "UPDATE produk SET stok=stok-? WHERE id_produk=? AND stok>=?", line.Quantity, line.Product, line.Quantity)
			if err != nil {
				fail()
				return
			}
			if n, e := r.RowsAffected(); e != nil || n != 1 {
				fail()
				return
			}
			r, err = tx.ExecContext(ctx, `INSERT INTO penjualan (id_pelanggan,id_produk,tanggal,jumlah,harga_satuan,total,status,metode_pembayaran)
 SELECT ?,id_produk,CURDATE(),?,harga,harga*?,'Diproses',? FROM produk WHERE id_produk=?`, *u.IDPelanggan, line.Quantity, line.Quantity, b.Payment, line.Product)
			if err != nil {
				fail()
				return
			}
			id, err := r.LastInsertId()
			if err != nil || id == 0 {
				fail()
				return
			}
			if _, err = tx.ExecContext(ctx, "INSERT INTO audit_log(id_user,aktivitas,nama_tabel,id_record,detail) VALUES(?,'CHECKOUT','penjualan',?,'Checkout committed')", u.ID, id); err != nil {
				fail()
				return
			}
			ids = append(ids, id)
		}
		reply := gin.H{"status": "success", "sale_ids": ids}
		if len(ids) == 1 {
			reply["id_penjualan"] = ids[0]
			reply["id_produk"] = b.Items[0].Product
			reply["jumlah"] = b.Items[0].Quantity
		}
		data, _ := json.Marshal(reply)
		_, err = tx.ExecContext(ctx, "UPDATE checkout_requests SET response_json=? WHERE id_pelanggan=? AND request_key=?", string(data), *u.IDPelanggan, key)
		if err != nil || tx.Commit() != nil {
			fail()
			return
		}
		c.Data(201, "application/json", data)
	}
}
func registerCheckoutRoutes(router *gin.Engine, db *sql.DB) {
	router.POST("/api/checkout", requireAuth(db), requireRole("pelanggan"), checkout(db))
}
