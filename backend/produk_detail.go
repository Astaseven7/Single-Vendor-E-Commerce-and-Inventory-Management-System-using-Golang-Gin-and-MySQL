package main

import (
	"database/sql"
	"errors"
	"strconv"

	"github.com/gin-gonic/gin"
)

func getProdukByID(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := strconv.ParseInt(c.Param("id"), 10, 32)

		if err != nil || id <= 0 {
			c.JSON(400, gin.H{
				"message": "ID produk tidak valid",
			})
			return
		}

		var p Produk

		err = db.QueryRowContext(
			c.Request.Context(),
			`SELECT id_produk, nama_produk, kategori, harga, stok
             FROM produk
             WHERE id_produk = ?`,
			id,
		).Scan(
			&p.IDProduk,
			&p.NamaProduk,
			&p.Kategori,
			&p.Harga,
			&p.Stok,
		)

		if errors.Is(err, sql.ErrNoRows) {
			c.JSON(404, gin.H{
				"message": "Produk tidak ditemukan",
			})
			return
		}

		if err != nil {
			produkError(c, err)
			return
		}

		c.JSON(200, gin.H{
			"status": "success",
			"data":   p,
		})
	}
}
