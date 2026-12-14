package main

import (
	"log"

	"github.com/gin-gonic/gin"
)

func main() {
	db, err := connectDatabase()

	if err != nil {
		log.Fatal("Koneksi database gagal: ", err)
	}

	defer db.Close()

	log.Println("Database MySQL berhasil terhubung")

	router := gin.Default()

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
	registerProdukRoutes(router, db)
	registerPelangganRoutes(router, db)
	registerPenjualanRoutes(router, db)
	registerCheckoutRoutes(router, db)
	registerLaporanRoutes(router, db)

	router.Run("127.0.0.1:8080")
}
