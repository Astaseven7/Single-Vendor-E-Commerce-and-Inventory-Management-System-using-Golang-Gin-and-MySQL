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

type Pelanggan struct {
	IDPelanggan int     `json:"id_pelanggan"`
	Nama        string  `json:"nama"`
	Alamat      *string `json:"alamat"`
	Email       *string `json:"email"`
	Telepon     *string `json:"telepon"`
}

type PelangganRequest struct {
	IDPelanggan int    `json:"id_pelanggan"`
	Nama        string `json:"nama" binding:"required,max=100"`
	Alamat      string `json:"alamat" binding:"max=255"`
	Email       string `json:"email" binding:"omitempty,email,max=150"`
	Telepon     string `json:"telepon" binding:"max=30"`
}

func getPelanggan(db *sql.DB) gin.HandlerFunc {
	return func(c *gin.Context) {

		page, err := strconv.Atoi(
			c.DefaultQuery("page", "1"),
		)

		if err != nil || page < 1 || page > 100000 {
			c.JSON(400, gin.H{
				"message": "Page tidak valid",
			})
			return
		}

		limit := 20
		offset := (page - 1) * limit

		search := strings.TrimSpace(c.Query("search"))
		pattern := "%" + search + "%"

		var searchID any

		if id, err := strconv.Atoi(search); err == nil && id > 0 {
			searchID = id
		}

		rows, err := db.QueryContext(
			c.Request.Context(),
			`SELECT id_pelanggan, nama, alamat, email, telepon
     FROM pelanggan
     WHERE nama LIKE ?
        OR email LIKE ?
        OR id_pelanggan = ?
     ORDER BY
        CASE
            WHEN ? = '' THEN 0
            WHEN id_pelanggan = ? THEN 0
            WHEN nama = ? THEN 1
            WHEN nama LIKE ? THEN 2
            WHEN email = ? THEN 3
            ELSE 4
        END,
        id_pelanggan ASC
     LIMIT ? OFFSET ?`,
			pattern,
			pattern,
			searchID,
			search,
			searchID,
			search,
			search+"%",
			search,
			limit+1,
			offset,
		)

		if err != nil {
			pelangganError(c, err)
			return
		}

		defer rows.Close()

		data := make([]Pelanggan, 0)

		for rows.Next() {
			var p Pelanggan

			err := rows.Scan(
				&p.IDPelanggan,
				&p.Nama,
				&p.Alamat,
				&p.Email,
				&p.Telepon,
			)

			if err != nil {
				pelangganError(c, err)
				return
			}

			if p.Telepon != nil {

				decrypted, err := decryptPhone(*p.Telepon)

				if err != nil {
					pelangganError(c, err)
					return
				}

				p.Telepon = &decrypted
			}

			data = append(data, p)
		}

		if err := rows.Err(); err != nil {
			pelangganError(c, err)
			return
		}

		more := len(data) > limit
		if more {
			data = data[:limit]
		}
		c.JSON(200, gin.H{
			"has_next": more,
			"status":   "success",
			"page":     page,
			"limit":    limit,
			"data":     data,
		})
	}
}

func ubahPelanggan(db *sql.DB, aktivitas string) gin.HandlerFunc {
	return func(c *gin.Context) {

		var req PelangganRequest
		var id int
		var encryptedPhone string

		if aktivitas != "DELETE" {
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(400, gin.H{
					"message": "Data pelanggan tidak valid",
				})
				return
			}

			req.Nama = strings.TrimSpace(req.Nama)

			if req.Nama == "" {
				c.JSON(400, gin.H{
					"message": "Nama wajib diisi",
				})
				return
			}
		}

		if aktivitas == "INSERT" {
			id = req.IDPelanggan
		} else {
			var err error
			id, err = strconv.Atoi(c.Param("id"))

			if err != nil {
				c.JSON(400, gin.H{
					"message": "ID tidak valid",
				})
				return
			}
		}

		if id <= 0 || int64(id) > 2147483647 {
			c.JSON(400, gin.H{
				"message": "ID tidak valid",
			})
			return
		}

		if aktivitas != "DELETE" {

			var err error

			encryptedPhone, err = encryptPhone(req.Telepon)

			if err != nil {
				pelangganError(c, err)
				return
			}
		}

		ctx := c.Request.Context()

		tx, err := db.BeginTx(ctx, nil)

		if err != nil {
			pelangganError(c, err)
			return
		}

		defer tx.Rollback()

		if aktivitas != "INSERT" {

			var found int

			err = tx.QueryRowContext(
				ctx,
				`SELECT id_pelanggan
				FROM pelanggan
				WHERE id_pelanggan = ?
				FOR UPDATE`,
				id,
			).Scan(&found)

			if err == sql.ErrNoRows {
				c.JSON(404, gin.H{
					"message": "Pelanggan tidak ditemukan",
				})
				return
			}

			if err != nil {
				pelangganError(c, err)
				return
			}
		}

		switch aktivitas {

		case "INSERT":

			_, err = tx.ExecContext(
				ctx,
				`INSERT INTO pelanggan
				(id_pelanggan, nama, alamat, email, telepon)
				VALUES (?, ?, ?, ?, ?)`,
				id,
				req.Nama,
				req.Alamat,
				req.Email,
				encryptedPhone,
			)

		case "UPDATE":

			_, err = tx.ExecContext(
				ctx,
				`UPDATE pelanggan
        SET nama = ?, alamat = ?,
        email = ?, telepon = ?
        WHERE id_pelanggan = ?`,
				req.Nama,
				req.Alamat,
				req.Email,
				encryptedPhone,
				id,
			)

		case "DELETE":

			_, err = tx.ExecContext(
				ctx,
				`DELETE FROM pelanggan
				WHERE id_pelanggan = ?`,
				id,
			)
		}

		if err != nil {
			pelangganError(c, err)
			return
		}

		user := c.MustGet("user").(User)

		_, err = tx.ExecContext(
			ctx,
			`INSERT INTO audit_log
			(id_user, aktivitas, nama_tabel, id_record)
			VALUES (?, ?, ?, ?)`,
			user.ID, aktivitas, "pelanggan", id,
		)

		if err != nil {
			pelangganError(c, err)
			return
		}

		if err := tx.Commit(); err != nil {
			pelangganError(c, err)
			return
		}

		status := 200

		if aktivitas == "INSERT" {
			status = 201
		}

		c.JSON(status, gin.H{
			"status":       "success",
			"message":      aktivitas + " pelanggan berhasil",
			"id_pelanggan": id,
		})
	}
}

func pelangganError(c *gin.Context, err error) {

	var mysqlErr *mysql.MySQLError

	if errors.As(err, &mysqlErr) {

		switch mysqlErr.Number {

		case 1062:
			message := "ID pelanggan sudah digunakan"

			if strings.Contains(mysqlErr.Message, "uq_pelanggan_email") {
				message = "Email pelanggan sudah digunakan"
			}

			c.JSON(409, gin.H{
				"message": message,
			})
			return

		case 1451:
			c.JSON(409, gin.H{
				"message": "Pelanggan masih terhubung dengan transaksi atau akun",
			})
			return
		}
	}

	log.Printf("Pelanggan error: %T", err)

	c.JSON(500, gin.H{
		"message": "Terjadi kesalahan database",
	})
}

func registerPelangganRoutes(router *gin.Engine, db *sql.DB) {

	router.GET("/api/pelanggan",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		getPelanggan(db),
	)

	router.POST("/api/pelanggan",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		ubahPelanggan(db, "INSERT"),
	)

	router.PUT("/api/pelanggan/:id",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		ubahPelanggan(db, "UPDATE"),
	)

	router.DELETE("/api/pelanggan/:id",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		ubahPelanggan(db, "DELETE"),
	)
}
