package main

import (
	"database/sql"
	"log"
	"strconv"

	"github.com/gin-gonic/gin"
)

type CustomerOrder struct {
	IDPenjualan      int     `json:"id_penjualan"`
	IDProduk         int     `json:"id_produk"`
	NamaProduk       string  `json:"nama_produk"`
	Tanggal          *string `json:"tanggal"`
	Jumlah           int     `json:"jumlah"`
	HargaSatuan      float64 `json:"harga_satuan"`
	Total            float64 `json:"total"`
	Status           *string `json:"status"`
	MetodePembayaran *string `json:"metode_pembayaran"`
}

func getCustomerOrders(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		user := c.MustGet("user").(User)

		if user.IDPelanggan == nil {
			c.JSON(403, gin.H{
				"message": "Akun pelanggan tidak valid",
			})
			return
		}

		page, err := strconv.Atoi(c.DefaultQuery("page", "1"))
		if err != nil || page < 1 || page > 100000 {
			c.JSON(400, gin.H{"message": "Page tidak valid"})
			return
		}

		limit := 20
		offset := (page - 1) * limit
		ctx := c.Request.Context()

		var total int64

		err = db.QueryRowContext(ctx,
			`SELECT COUNT(*)
             FROM penjualan
             WHERE id_pelanggan = ?`,
			*user.IDPelanggan,
		).Scan(&total)

		if err != nil {
			log.Printf("Customer orders error: %T", err)
			c.JSON(500, gin.H{"message": "Database error"})
			return
		}

		rows, err := db.QueryContext(ctx,
			`SELECT p.id_penjualan, p.id_produk,
                    r.nama_produk,
                    DATE_FORMAT(p.tanggal, '%Y-%m-%d'),
                    p.jumlah, p.harga_satuan,
                    p.total, p.status, p.metode_pembayaran
             FROM penjualan p
             JOIN produk r ON p.id_produk = r.id_produk
             WHERE p.id_pelanggan = ?
             ORDER BY p.tanggal DESC, p.id_penjualan DESC
             LIMIT ? OFFSET ?`,
			*user.IDPelanggan, limit, offset,
		)

		if err != nil {
			log.Printf("Customer orders error: %T", err)
			c.JSON(500, gin.H{"message": "Database error"})
			return
		}

		defer rows.Close()

		data := make([]CustomerOrder, 0)

		for rows.Next() {
			var order CustomerOrder

			err := rows.Scan(
				&order.IDPenjualan,
				&order.IDProduk,
				&order.NamaProduk,
				&order.Tanggal,
				&order.Jumlah,
				&order.HargaSatuan,
				&order.Total,
				&order.Status,
				&order.MetodePembayaran,
			)

			if err != nil {
				log.Printf("Customer orders error: %T", err)
				c.JSON(500, gin.H{"message": "Database error"})
				return
			}

			data = append(data, order)
		}

		if err := rows.Err(); err != nil {
			c.JSON(500, gin.H{"message": "Database error"})
			return
		}

		c.JSON(200, gin.H{
			"status":      "success",
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": (total + int64(limit) - 1) / int64(limit),
			"data":        data,
		})
	}
}
