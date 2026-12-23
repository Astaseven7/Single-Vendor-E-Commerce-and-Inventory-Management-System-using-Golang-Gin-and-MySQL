package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"log"
	"os"
	"sync/atomic"
	"time"

	"github.com/gin-gonic/gin"
)

// Auth and role checks run before this staff-only overview.
// Writes never wait for a refresh. A concurrent write invalidates that result.
var dashboardRevision atomic.Uint64

func invalidateDashboard(c *gin.Context) {
	c.Next()
	switch c.Request.Method {
	case "POST", "PUT", "PATCH", "DELETE":
		if c.FullPath() != "/api/login" && c.FullPath() != "/api/logout" && c.Writer.Status() < 400 {
			dashboardRevision.Add(1)
		}
	}
}

func getDashboard(db *sql.DB) gin.HandlerFunc {
	cacheSummary := os.Getenv("MONO_SALES_SUMMARY") == "1"
	totalsSQL := `
            SELECT
                (SELECT COUNT(*) FROM produk),
                (SELECT COUNT(*) FROM pelanggan),
                COUNT(*),
                COALESCE(SUM(status = 'Diproses'), 0),
                COALESCE(SUM(status = 'Selesai'), 0),
                COALESCE(SUM(status = 'Dibatalkan'), 0),
                CAST(COALESCE(SUM(CASE
                    WHEN status IN ('Diproses', 'Selesai')
                    THEN total ELSE 0 END), 0) AS CHAR)
            FROM penjualan
        `
	calendarSQL := `
            WITH RECURSIVE days AS (
                SELECT CURDATE() - INTERVAL 6 DAY AS hari

                UNION ALL

                SELECT hari + INTERVAL 1 DAY
                FROM days
                WHERE hari < CURDATE()
            )
            SELECT
                DATE_FORMAT(d.hari, '%Y-%m-%d'),
                CAST(COALESCE(SUM(p.total), 0) AS CHAR)
            FROM days d
            LEFT JOIN penjualan p
                ON p.tanggal = d.hari
                AND p.status IN ('Diproses', 'Selesai')
                AND p.tanggal BETWEEN CURDATE() - INTERVAL 6 DAY AND CURDATE()
            GROUP BY d.hari
            ORDER BY d.hari
        `
	activeSQL := `
            SELECT DATE_FORMAT(tanggal, '%Y-%m-%d'), CAST(SUM(revenue) AS CHAR)
            FROM (
                (SELECT tanggal, SUM(total) AS revenue FROM penjualan WHERE status = 'Diproses' AND tanggal <= CURDATE() GROUP BY tanggal HAVING SUM(total)>0 ORDER BY tanggal DESC LIMIT 7)
                UNION ALL
                (SELECT tanggal, SUM(total) AS revenue FROM penjualan WHERE status = 'Selesai' AND tanggal <= CURDATE() GROUP BY tanggal HAVING SUM(total)>0 ORDER BY tanggal DESC LIMIT 7)
            ) daily
            GROUP BY tanggal ORDER BY tanggal DESC LIMIT 7
        `
	popularSQL := `
            SELECT p.id_produk,
                   r.nama_produk,
                   p.quantity
            FROM (
                SELECT id_produk, SUM(jumlah) AS quantity
                FROM penjualan USE INDEX ()
                WHERE status IN ('Diproses', 'Selesai')
                GROUP BY id_produk
            ) p
            JOIN produk r ON p.id_produk = r.id_produk
            ORDER BY p.quantity DESC, p.id_produk ASC
            LIMIT 5
        `
	if cacheSummary {
		totalsSQL = summaryTotals
		calendarSQL = summaryCalendar
		activeSQL = summaryActive
		popularSQL = summaryPopular
	}
	cache := newStatsCache()
	return func(c *gin.Context) {
		ctx, cancel := context.WithTimeout(c.Request.Context(), 30*time.Second)
		defer cancel()
		user := c.MustGet("user").(User)
		cached, finish, err := cache.acquire(ctx, statsKey{user.ID, user.Role, time.Now().Format("2006-01-02")})
		if err != nil {
			c.Status(503)
			return
		}
		if finish == nil {
			c.JSON(200, cached)
			return
		}
		defer func() { finish(cached) }()
		stream := c.Query("stream") == "1"
		var totalProduk, totalPelanggan int64
		var totalOrders, diproses, selesai, dibatalkan int64
		var totalRevenue string

		fail := func(err error) {
			log.Printf("Dashboard error: %T", err)
			if c.Writer.Written() {
				return
			}
			c.JSON(500, gin.H{"message": "Database error"})
		}

		tx, err := db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
		if err != nil {
			fail(err)
			return
		}
		defer tx.Rollback()
		err = tx.QueryRowContext(ctx, totalsSQL).Scan(
			&totalProduk, &totalPelanggan,
			&totalOrders,
			&diproses,
			&selesai,
			&dibatalkan,
			&totalRevenue,
		)

		if err != nil {
			fail(err)
			return
		}

		if stream {
			c.Header("Content-Type", "application/x-ndjson")
			if err := json.NewEncoder(c.Writer).Encode(gin.H{"total_produk": totalProduk,
				"total_pelanggan": totalPelanggan,
				"total_orders":    totalOrders,
				"diproses":        diproses,
				"selesai":         selesai,
				"dibatalkan":      dibatalkan,
				"total_revenue":   totalRevenue,
			}); err != nil {
				return
			}
			c.Writer.Flush()
		}
		readRows := func(query string, scan func(*sql.Rows) error) error {
			rows, err := tx.QueryContext(ctx, query)
			if err != nil {
				return err
			}
			defer rows.Close()

			for rows.Next() {
				if err := scan(rows); err != nil {
					return err
				}
			}

			return rows.Err()
		}

		// Global top five must be among the top five of each disjoint status range.
		recentOrders := make([]gin.H, 0, 5)

		err = readRows(`
            SELECT p.id_penjualan,
                   COALESCE(c.nama, '-'),
                   COALESCE(DATE_FORMAT(p.tanggal, '%Y-%m-%d'), ''),
                   p.total,
                   COALESCE(p.status, '-')
            FROM (
                SELECT id_penjualan, tanggal FROM (
                (SELECT id_penjualan, tanggal FROM penjualan WHERE status = 'Diproses' ORDER BY tanggal DESC, id_penjualan DESC LIMIT 5)
                UNION ALL
                (SELECT id_penjualan, tanggal FROM penjualan WHERE status = 'Selesai' ORDER BY tanggal DESC, id_penjualan DESC LIMIT 5)
                UNION ALL
                (SELECT id_penjualan, tanggal FROM penjualan WHERE status = 'Dibatalkan' ORDER BY tanggal DESC, id_penjualan DESC LIMIT 5)
                UNION ALL
                (SELECT id_penjualan, tanggal FROM penjualan WHERE status IS NULL OR status NOT IN ('Diproses','Selesai','Dibatalkan') ORDER BY tanggal DESC, id_penjualan DESC LIMIT 5)
                ) candidates
                ORDER BY tanggal DESC, id_penjualan DESC LIMIT 5
            ) latest
            JOIN penjualan p ON p.id_penjualan = latest.id_penjualan
            LEFT JOIN pelanggan c
                ON p.id_pelanggan = c.id_pelanggan
            ORDER BY p.tanggal DESC, p.id_penjualan DESC
            LIMIT 5
        `, func(rows *sql.Rows) error {
			var id int64
			var nama, tanggal, total, status string

			if err := rows.Scan(
				&id, &nama, &tanggal, &total, &status,
			); err != nil {
				return err
			}

			recentOrders = append(recentOrders, gin.H{
				"id_penjualan": id,
				"nama":         nama,
				"tanggal":      tanggal,
				"total":        total,
				"status":       status,
			})

			return nil
		})

		if err != nil {
			fail(err)
			return
		}

		sales := make([]gin.H, 0, 7)

		err = readRows(calendarSQL, func(rows *sql.Rows) error {
			var tanggal, revenue string

			if err := rows.Scan(&tanggal, &revenue); err != nil {
				return err
			}

			sales = append(sales, gin.H{
				"tanggal": tanggal,
				"revenue": revenue,
			})

			return nil
		})

		if err != nil {
			fail(err)
			return
		}

		// Nonnegative totals allow limiting each status to its latest seven positive days.
		activeSales := make([]gin.H, 0, 7)
		err = readRows(activeSQL, func(rows *sql.Rows) error {
			var tanggal, revenue string
			if err := rows.Scan(&tanggal, &revenue); err != nil {
				return err
			}
			activeSales = append(activeSales, gin.H{"tanggal": tanggal, "revenue": revenue})
			return nil
		})
		if err != nil {
			fail(err)
			return
		}

		// Both sources return at most five products in the same tie-break order.
		bestProducts := make([]gin.H, 0, 5)

		err = readRows(popularSQL, func(rows *sql.Rows) error {
			var id, quantity int64
			var nama string

			if err := rows.Scan(&id, &nama, &quantity); err != nil {
				return err
			}

			bestProducts = append(bestProducts, gin.H{
				"id_produk":   id,
				"nama_produk": nama,
				"quantity":    quantity,
			})

			return nil
		})

		if err != nil {
			fail(err)
			return
		}

		if err := tx.Commit(); err != nil {
			fail(err)
			return
		}
		cached = gin.H{
			"status": "success",
			"data": gin.H{
				"total_produk":    totalProduk,
				"total_pelanggan": totalPelanggan,
				"total_orders":    totalOrders,
				"diproses":        diproses,
				"selesai":         selesai,
				"dibatalkan":      dibatalkan,
				"total_revenue":   totalRevenue,
				"recent_orders":   recentOrders,
				"sales":           sales,
				"active_sales":    activeSales,
				"best_products":   bestProducts,
			},
		}
		if stream {
			json.NewEncoder(c.Writer).Encode(cached)
			return
		}
		c.JSON(200, cached)
	}
}

func registerDashboardRoutes(router *gin.Engine, db *sql.DB) {
	router.GET(
		"/api/dashboard",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		getDashboard(db),
	)
}
