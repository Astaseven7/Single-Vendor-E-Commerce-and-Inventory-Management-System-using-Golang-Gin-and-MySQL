package main

import (
	"context"
	"log"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	// Process override (including 0 for rollback) takes priority over local config.
	if _, set := os.LookupEnv("MONO_SALES_SUMMARY"); !set {
		if cfg, err := godotenv.Read(".env"); err == nil && cfg["MONO_SALES_SUMMARY"] == "1" {
			if err := os.Setenv("MONO_SALES_SUMMARY", "1"); err != nil {
				log.Fatal("Cannot configure dashboard mode")
			}
		}
	}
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

	if os.Getenv("MONO_DOCKER") == "1" {
		if err := prepareDocker(db); err != nil {
			log.Fatal("Persiapan data Docker gagal: ", err)
		}
	}

	router := gin.New()
	var proxies []string
	if os.Getenv("TRUST_LOCAL_PROXY") == "true" {
		proxies = []string{"127.0.0.1"}
		router.RemoteIPHeaders = []string{"X-Real-IP"}
	}
	if gin.Mode() == gin.ReleaseMode && os.Getenv("FRONTEND_ORIGIN") == "" {
		log.Fatal("FRONTEND_ORIGIN required in release mode")
	}
	if err := router.SetTrustedProxies(proxies); err != nil {
		log.Fatal(err)
	}
	router.Use(func(c *gin.Context) {
		start := time.Now()
		defer func() {
			if recover() != nil {
				c.AbortWithStatusJSON(500, gin.H{"message": "Internal server error"})
			}
			slog.Info("http", "method", c.Request.Method, "route", c.FullPath(), "status", c.Writer.Status(), "duration_ms", time.Since(start).Milliseconds())
		}()
		c.Next()
	})
	router.Use(corsMiddleware(), authThrottle(), invalidateDashboard)
	router.GET("/readyz", func(c *gin.Context) {
		ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
		defer cancel()
		if db.PingContext(ctx) != nil {
			c.Status(503)
			return
		}
		c.Status(204)
	})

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
	registerStaffRoutes(router, db)

	listenAddr := "127.0.0.1:8080"
	if os.Getenv("MONO_DOCKER") == "1" {
		listenAddr = ":8080"
	}
	if configuredAddr := os.Getenv("LISTEN_ADDR"); configuredAddr != "" {
		listenAddr = configuredAddr
	}

	server := &http.Server{
		Addr:              listenAddr,
		Handler:           router,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      120 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	done := make(chan error, 1)
	go func() { done <- server.ListenAndServe() }()
	select {
	case err := <-done:
		log.Fatal(err)
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 120*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdown); err != nil {
			log.Print(err)
			server.Close()
		}
	}
}
