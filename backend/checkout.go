package main

import (
	"database/sql"
	"log"

	"github.com/gin-gonic/gin"
)

type CheckoutRequest struct {
	IDProduk         int32  `json:"id_produk" binding:"required,gt=0"`
	Jumlah           int32  `json:"jumlah" binding:"required,gt=0"`
	MetodePembayaran string `json:"metode_pembayaran" binding:"required"`
}

func checkout(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {

		var req CheckoutRequest

		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(400, gin.H{
				"message": "Data checkout tidak valid",
			})
			return
		}

		switch req.MetodePembayaran {
		case "Tunai", "Transfer", "QRIS", "Kartu Debit":
		default:
			c.JSON(400, gin.H{
				"message": "Metode pembayaran tidak valid",
			})
			return
		}

		user := c.MustGet("user").(User)

		if user.IDPelanggan == nil {
			c.JSON(403, gin.H{
				"message": "Akun pelanggan tidak valid",
			})
			return
		}

		ctx := c.Request.Context()

		tx, err := db.BeginTx(ctx, nil)

		if err != nil {
			checkoutError(c, err)
			return
		}

		defer tx.Rollback()

		// Mengurangi stok produk.
		result, err := tx.ExecContext(
			ctx,
			`UPDATE produk
			SET stok = stok - ?
			WHERE id_produk = ?
			AND stok >= ?`,
			req.Jumlah,
			req.IDProduk,
			req.Jumlah,
		)

		if err != nil {
			checkoutError(c, err)
			return
		}

		affected, err := result.RowsAffected()

		if err != nil {
			checkoutError(c, err)
			return
		}

		if affected == 0 {
			c.JSON(409, gin.H{
				"message": "Stok tidak mencukupi atau produk tidak ditemukan",
			})
			return
		}

		// Menambahkan data penjualan.
		result, err = tx.ExecContext(
			ctx,
			`INSERT INTO penjualan
			(
				id_pelanggan,
				id_produk,
				tanggal,
				jumlah,
				harga_satuan,
				total,
				status,
				metode_pembayaran
			)
			SELECT
				?,
				id_produk,
				CURDATE(),
				?,
				harga,
				harga * ?,
				'Diproses',
				?
			FROM produk
			WHERE id_produk = ?`,
			*user.IDPelanggan,
			req.Jumlah,
			req.Jumlah,
			req.MetodePembayaran,
			req.IDProduk,
		)

		if err != nil {
			checkoutError(c, err)
			return
		}

		idPenjualan, err := result.LastInsertId()

		if err != nil {
			checkoutError(c, err)
			return
		}

		// Mencatat audit log.
		_, err = tx.ExecContext(
			ctx,
			`INSERT INTO audit_log
			(id_user, aktivitas, nama_tabel, id_record, detail)
			VALUES (?, ?, ?, ?, ?)`,
			user.ID,
			"CHECKOUT",
			"penjualan",
			idPenjualan,
			"Checkout dan pengurangan stok",
		)

		if err != nil {
			checkoutError(c, err)
			return
		}

		// Commit seluruh perubahan.
		if err := tx.Commit(); err != nil {
			checkoutError(c, err)
			return
		}

		c.JSON(201, gin.H{
			"status":       "success",
			"message":      "Checkout berhasil",
			"id_penjualan": idPenjualan,
			"id_produk":    req.IDProduk,
			"jumlah":       req.Jumlah,
		})
	}
}

func checkoutError(c *gin.Context, err error) {
	log.Println("Checkout error:", err)

	c.JSON(500, gin.H{
		"message": "Transaksi checkout gagal",
	})
}

func registerCheckoutRoutes(
	router *gin.Engine,
	db *sql.DB,
) {
	router.POST(
		"/api/checkout",
		requireAuth(db),
		requireRole("pelanggan"),
		checkout(db),
	)
}
