package main

import (
	"database/sql"
	"errors"
	"log"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/go-sql-driver/mysql"
)

type Produk struct {
	IDProduk   int     `json:"id_produk"`
	NamaProduk string  `json:"nama_produk"`
	Kategori   *string `json:"kategori"`
	Harga      float64 `json:"harga"`
	Stok       int     `json:"stok"`
}

type ProdukRequest struct {
	IDProduk   int      `json:"id_produk"`
	NamaProduk string   `json:"nama_produk" binding:"required,max=100"`
	Kategori   string   `json:"kategori" binding:"max=100"`
	Harga      *float64 `json:"harga" binding:"required,gte=0,lte=9999999999999.99"`
	Stok       *int32   `json:"stok" binding:"required,gte=0"`
}

func getProduk(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		page, err := strconv.Atoi(c.DefaultQuery("page", "1"))

		if err != nil || page < 1 || page > 100000 {
			c.JSON(400, gin.H{"message": "Page tidak valid"})
			return
		}

		limit := 20
		offset := (page - 1) * limit

		rows, err := db.QueryContext(
			c.Request.Context(),
			`SELECT id_produk, nama_produk, kategori, harga, stok
			FROM produk
			ORDER BY id_produk
			LIMIT ? OFFSET ?`,
			limit, offset,
		)

		if err != nil {
			produkError(c, err)
			return
		}

		defer rows.Close()

		data := make([]Produk, 0)

		for rows.Next() {
			var p Produk

			err := rows.Scan(
				&p.IDProduk,
				&p.NamaProduk,
				&p.Kategori,
				&p.Harga,
				&p.Stok,
			)

			if err != nil {
				produkError(c, err)
				return
			}

			data = append(data, p)
		}

		if err := rows.Err(); err != nil {
			produkError(c, err)
			return
		}

		c.JSON(200, gin.H{
			"status": "success",
			"page":   page,
			"limit":  limit,
			"data":   data,
		})
	}
}

func ubahProduk(db *sql.DB, aktivitas string) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req ProdukRequest
		var id int

		if aktivitas != "DELETE" {
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(400, gin.H{
					"message": "Data produk tidak valid",
				})
				return
			}

			req.NamaProduk = strings.TrimSpace(req.NamaProduk)

			if req.NamaProduk == "" {
				c.JSON(400, gin.H{
					"message": "Nama produk wajib diisi",
				})
				return
			}
		}

		if aktivitas == "INSERT" {
			id = req.IDProduk
		} else {
			var err error
			id, err = strconv.Atoi(c.Param("id"))

			if err != nil {
				c.JSON(400, gin.H{"message": "ID tidak valid"})
				return
			}
		}

		if id <= 0 || int64(id) > 2147483647 {
			c.JSON(400, gin.H{"message": "ID tidak valid"})
			return
		}

		ctx := c.Request.Context()

		tx, err := db.BeginTx(ctx, nil)

		if err != nil {
			produkError(c, err)
			return
		}

		defer tx.Rollback()

		if aktivitas != "INSERT" {
			var found int

			err = tx.QueryRowContext(
				ctx,
				`SELECT id_produk FROM produk
				WHERE id_produk = ? FOR UPDATE`,
				id,
			).Scan(&found)

			if err == sql.ErrNoRows {
				c.JSON(404, gin.H{
					"message": "Produk tidak ditemukan",
				})
				return
			}

			if err != nil {
				produkError(c, err)
				return
			}
		}

		switch aktivitas {

		case "INSERT":
			_, err = tx.ExecContext(
				ctx,
				`INSERT INTO produk
				(id_produk, nama_produk, kategori, harga, stok)
				VALUES (?, ?, ?, ?, ?)`,
				id,
				req.NamaProduk,
				req.Kategori,
				*req.Harga,
				*req.Stok,
			)

		case "UPDATE":
			_, err = tx.ExecContext(
				ctx,
				`UPDATE produk
				SET nama_produk = ?, kategori = ?,
				harga = ?, stok = ?
				WHERE id_produk = ?`,
				req.NamaProduk,
				req.Kategori,
				*req.Harga,
				*req.Stok,
				id,
			)

		case "DELETE":
			_, err = tx.ExecContext(
				ctx,
				"DELETE FROM produk WHERE id_produk = ?",
				id,
			)
		}

		if err != nil {
			produkError(c, err)
			return
		}

		user := c.MustGet("user").(User)

		_, err = tx.ExecContext(
			ctx,
			`INSERT INTO audit_log
			(id_user, aktivitas, nama_tabel, id_record)
			VALUES (?, ?, ?, ?)`,
			user.ID, aktivitas, "produk", id,
		)

		if err != nil {
			produkError(c, err)
			return
		}

		if err := tx.Commit(); err != nil {
			produkError(c, err)
			return
		}

		status := 200

		if aktivitas == "INSERT" {
			status = 201
		}

		c.JSON(status, gin.H{
			"status":    "success",
			"message":   aktivitas + " produk berhasil",
			"id_produk": id,
		})
	}
}

func produkError(c *gin.Context, err error) {
	var mysqlErr *mysql.MySQLError

	if errors.As(err, &mysqlErr) {
		switch mysqlErr.Number {
		case 1062:
			c.JSON(409, gin.H{
				"message": "ID produk sudah digunakan",
			})
			return

		case 1451:
			c.JSON(409, gin.H{
				"message": "Produk masih terhubung dengan transaksi",
			})
			return
		}
	}

	log.Println("Produk error:", err)

	c.JSON(500, gin.H{
		"message": "Terjadi kesalahan database",
	})
}

func registerProdukRoutes(router *gin.Engine, db *sql.DB) {
	router.GET("/api/produk",
		requireAuth(db),
		getProduk(db),
	)

	router.POST("/api/produk",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		ubahProduk(db, "INSERT"),
	)

	router.PUT("/api/produk/:id",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		ubahProduk(db, "UPDATE"),
	)

	router.DELETE("/api/produk/:id",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		ubahProduk(db, "DELETE"),
	)
}
