package main

import (
	"log"
	"os"

	"github.com/gin-gonic/gin"
)

func main() {
	db, err := connectDatabase()

	if err != nil {
		log.Fatal("Koneksi database gagal: ", err)
	}

	defer db.Close()

	log.Println("Database MySQL berhasil terhubung")

	if err := initEncryption(); err != nil {
		log.Fatal("Inisialisasi AES gagal: ", err)
	}

	log.Println("Enkripsi AES berhasil diinisialisasi")

	if len(os.Args) > 1 && os.Args[1] == "-encrypt-telepon" {

		if err := migratePhoneEncryption(db); err != nil {
			log.Fatal("Migrasi enkripsi gagal: ", err)
		}

		return
	}

	router := gin.Default()
	router.Use(corsMiddleware())

	router.GET("/", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"message": "Backend Tubes SBD berjalan",
		})
	})

	router.GET("/api/health", func(c *gin.Context) {
		var total int64

		err := db.QueryRowContext(
			c.Request.Context(),
			"SELECT COUNT(*) FROM penjualan",
		).Scan(&total)

		if err != nil {
			c.JSON(500, gin.H{
				"status":  "error",
				"message": "Gagal membaca database",
			})
			return
		}

		c.JSON(200, gin.H{
			"status":          "success",
			"backend":         "Golang Gin",
			"database":        "MySQL",
			"total_penjualan": total,
		})
	})

	registerAuthRoutes(router, db)
	registerRecovery(router, db)
	profile := router.Group("/api/profile", requireAuth(db), requireRole("pelanggan"))
	profile.GET("", customerProfileHandler(db))
	profile.PUT("", customerProfileHandler(db))
	registerProdukRoutes(router, db)
	registerDashboardRoutes(router, db)
	registerPelangganRoutes(router, db)
	registerPenjualanRoutes(router, db)
	registerCheckoutRoutes(router, db)
	registerLaporanRoutes(router, db)

	router.Run("127.0.0.1:8080")
}
