package main

import (
    "database/sql"
    "log"

    "github.com/gin-gonic/gin"
)

func getDashboard(db *sql.DB) gin.HandlerFunc {
    return func(c *gin.Context) {
        ctx := c.Request.Context()

        var totalProduk, totalPelanggan int64
        var totalOrders, diproses, selesai, dibatalkan int64
        var totalRevenue string

        fail := func(err error) {
            log.Println("Dashboard error:", err)
            c.JSON(500, gin.H{"message": "Database error"})
        }

        err := db.QueryRowContext(ctx, `
            SELECT
                (SELECT COUNT(*) FROM produk),
                (SELECT COUNT(*) FROM pelanggan)
        `).Scan(&totalProduk, &totalPelanggan)

        if err != nil {
            fail(err)
            return
        }

        err = db.QueryRowContext(ctx, `
            SELECT
                COUNT(*),
                COALESCE(SUM(status = 'Diproses'), 0),
                COALESCE(SUM(status = 'Selesai'), 0),
                COALESCE(SUM(status = 'Dibatalkan'), 0),
                CAST(COALESCE(SUM(CASE
                    WHEN status IN ('Diproses', 'Selesai')
                    THEN total ELSE 0 END), 0) AS CHAR)
            FROM penjualan
        `).Scan(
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

        readRows := func(query string, scan func(*sql.Rows) error) error {
            rows, err := db.QueryContext(ctx, query)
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

        recentOrders := make([]gin.H, 0)

        err = readRows(`
            SELECT p.id_penjualan,
                   COALESCE(c.nama, '-'),
                   COALESCE(DATE_FORMAT(p.tanggal, '%Y-%m-%d'), ''),
                   p.total,
                   COALESCE(p.status, '-')
            FROM penjualan p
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
                "nama": nama,
                "tanggal": tanggal,
                "total": total,
                "status": status,
            })

            return nil
        })

        if err != nil {
            fail(err)
            return
        }

        sales := make([]gin.H, 0)

        err = readRows(`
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
            GROUP BY d.hari
            ORDER BY d.hari
        `, func(rows *sql.Rows) error {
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

        bestProducts := make([]gin.H, 0)

        err = readRows(`
            SELECT p.id_produk,
                   r.nama_produk,
                   SUM(p.jumlah) AS quantity
            FROM penjualan p
            JOIN produk r ON p.id_produk = r.id_produk
            WHERE p.status IN ('Diproses', 'Selesai')
            GROUP BY p.id_produk, r.nama_produk
            ORDER BY quantity DESC, p.id_produk ASC
            LIMIT 5
        `, func(rows *sql.Rows) error {
            var id, quantity int64
            var nama string

            if err := rows.Scan(&id, &nama, &quantity); err != nil {
                return err
            }

            bestProducts = append(bestProducts, gin.H{
                "id_produk": id,
                "nama_produk": nama,
                "quantity": quantity,
            })

            return nil
        })

        if err != nil {
            fail(err)
            return
        }

        c.JSON(200, gin.H{
            "status": "success",
            "data": gin.H{
                "total_produk": totalProduk,
                "total_pelanggan": totalPelanggan,
                "total_orders": totalOrders,
                "diproses": diproses,
                "selesai": selesai,
                "dibatalkan": dibatalkan,
                "total_revenue": totalRevenue,
                "recent_orders": recentOrders,
                "sales": sales,
                "best_products": bestProducts,
            },
        })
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
