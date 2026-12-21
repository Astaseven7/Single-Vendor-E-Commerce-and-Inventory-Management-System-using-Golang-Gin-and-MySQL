package main

import (
	"database/sql"
	"log"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type Penjualan struct {
	IDPenjualan      int     `json:"id_penjualan"`
	IDPelanggan      int     `json:"id_pelanggan"`
	IDProduk         int     `json:"id_produk"`
	Tanggal          string  `json:"tanggal"`
	Jumlah           int     `json:"jumlah"`
	HargaSatuan      float64 `json:"harga_satuan"`
	Total            float64 `json:"total"`
	Status           *string `json:"status"`
	MetodePembayaran *string `json:"metode_pembayaran"`
}

func getPenjualan(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		user := c.MustGet("user").(User)

		page, err := strconv.Atoi(
			c.DefaultQuery("page", "1"),
		)

		if err != nil || page < 1 || page > 100000 {
			c.JSON(400, gin.H{
				"message": "Page tidak valid",
			})
			return
		}

		limit, err := strconv.Atoi(
			c.DefaultQuery("limit", "20"),
		)

		if err != nil || limit < 1 || limit > 100 {
			c.JSON(400, gin.H{
				"message": "Limit tidak valid",
			})
			return
		}

		offset := (page - 1) * limit

		search := strings.TrimSpace(c.Query("search"))
		idPelanggan := c.Query("id_pelanggan")
		idProduk := c.Query("id_produk")
		status := c.Query("status")
		tanggalAwal := c.Query("tanggal_awal")
		tanggalAkhir := c.Query("tanggal_akhir")

		query := `
            SELECT
                id_penjualan,
                id_pelanggan,
                id_produk,
                DATE_FORMAT(tanggal, '%Y-%m-%d'),
                jumlah,
                harga_satuan,
                total,
                status,
                metode_pembayaran
            FROM penjualan
            WHERE 1 = 1
        `

		args := make([]interface{}, 0)

		if user.Role == "pelanggan" {
			if user.IDPelanggan == nil {
				c.JSON(403, gin.H{
					"message": "Akun pelanggan tidak valid",
				})
				return
			}

			query += " AND id_pelanggan = ?"
			args = append(args, *user.IDPelanggan)
		}

		if search != "" {
			id, err := strconv.ParseInt(search, 10, 32)

			if err != nil || id <= 0 {
				c.JSON(400, gin.H{
					"message": "ID penjualan tidak valid",
				})
				return
			}

			query += " AND id_penjualan = ?"
			args = append(args, id)
		}

		if idPelanggan != "" {
			id, err := strconv.ParseInt(idPelanggan, 10, 32)

			if err != nil || id <= 0 {
				c.JSON(400, gin.H{
					"message": "ID pelanggan tidak valid",
				})
				return
			}

			query += " AND id_pelanggan = ?"
			args = append(args, id)
		}

		if idProduk != "" {
			id, err := strconv.ParseInt(idProduk, 10, 32)

			if err != nil || id <= 0 {
				c.JSON(400, gin.H{
					"message": "ID produk tidak valid",
				})
				return
			}

			query += " AND id_produk = ?"
			args = append(args, id)
		}

		if status != "" {
			if len([]rune(status)) > 50 {
				c.JSON(400, gin.H{
					"message": "Status tidak valid",
				})
				return
			}

			query += " AND status = ?"
			args = append(args, status)
		}

		if tanggalAwal != "" {
			_, err := time.Parse("2006-01-02", tanggalAwal)

			if err != nil {
				c.JSON(400, gin.H{
					"message": "Tanggal awal tidak valid",
				})
				return
			}

			query += " AND tanggal >= ?"
			args = append(args, tanggalAwal)
		}

		if tanggalAkhir != "" {
			_, err := time.Parse("2006-01-02", tanggalAkhir)

			if err != nil {
				c.JSON(400, gin.H{
					"message": "Tanggal akhir tidak valid",
				})
				return
			}

			query += " AND tanggal <= ?"
			args = append(args, tanggalAkhir)
		}

		if tanggalAwal != "" && tanggalAkhir != "" &&
			tanggalAwal > tanggalAkhir {

			c.JSON(400, gin.H{
				"message": "Rentang tanggal tidak valid",
			})
			return
		}

		query += `
            ORDER BY id_penjualan DESC
            LIMIT ? OFFSET ?
        `

		args = append(args, limit+1, offset)

		rows, err := db.QueryContext(
			c.Request.Context(),
			query,
			args...,
		)

		if err != nil {
			log.Println("Penjualan error:", err)

			c.JSON(500, gin.H{
				"message": "Gagal mengambil data penjualan",
			})
			return
		}

		defer rows.Close()

		data := make([]Penjualan, 0)

		for rows.Next() {
			var p Penjualan

			err := rows.Scan(
				&p.IDPenjualan,
				&p.IDPelanggan,
				&p.IDProduk,
				&p.Tanggal,
				&p.Jumlah,
				&p.HargaSatuan,
				&p.Total,
				&p.Status,
				&p.MetodePembayaran,
			)

			if err != nil {
				log.Println("Scan error:", err)

				c.JSON(500, gin.H{
					"message": "Gagal membaca data",
				})
				return
			}

			data = append(data, p)
		}

		if err := rows.Err(); err != nil {
			c.JSON(500, gin.H{
				"message": "Terjadi kesalahan database",
			})
			return
		}

		hasNext := len(data) > limit

		if hasNext {
			data = data[:limit]
		}

		c.JSON(200, gin.H{
			"status":   "success",
			"page":     page,
			"limit":    limit,
			"has_next": hasNext,
			"data":     data,
		})
	}
}

func registerPenjualanRoutes(router *gin.Engine, db *sql.DB) {

	router.GET(
		"/api/orders",
		requireAuth(db),
		requireRole("pelanggan"),
		getCustomerOrders(db),
	)

	router.GET(
		"/api/penjualan",
		requireAuth(db),
		requireRole("pelanggan", "admin", "super_admin"),
		getPenjualan(db),
	)
}
