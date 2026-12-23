package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"log"
	"os"
	"time"

	"github.com/gin-gonic/gin"
)

type RingkasanLaporan struct {
	JumlahTransaksi   int64  `json:"jumlah_transaksi"`
	TotalPendapatan   string `json:"total_pendapatan"`
	BarangTerjual     int64  `json:"barang_terjual"`
	RataRataTransaksi string `json:"rata_rata_transaksi"`
}

type LaporanBulanan struct {
	Bulan           string `json:"bulan"`
	JumlahTransaksi int64  `json:"jumlah_transaksi"`
	TotalPendapatan string `json:"total_pendapatan"`
}

type ProdukTerlaris struct {
	IDProduk     int    `json:"id_produk"`
	NamaProduk   string `json:"nama_produk"`
	TotalTerjual int64  `json:"total_terjual"`
	Pendapatan   string `json:"pendapatan"`
}

// All orders includes every status. Financial metrics keep the original
// completed-only definition. Divide totals once, never average daily averages.
const reportSummarySQL = `
    SELECT DATE_FORMAT(tanggal,'%Y-%m') AS bulan,
           SUM(IF(status_key='Selesai',orders_count,0)),
           SUM(IF(status_key='Selesai',revenue,0)),
           SUM(IF(status_key='Selesai',units,0)),
           COALESCE(ROUND(SUM(IF(status_key='Selesai',revenue,0)) /
                    NULLIF(SUM(IF(status_key='Selesai',orders_count,0)),0),2),0),
           SUM(orders_count)
    FROM mono_sales_daily
    WHERE tanggal BETWEEN ? AND ? AND orders_count>0
    GROUP BY bulan WITH ROLLUP ORDER BY bulan`

const reportSourceSQL = `
    SELECT DATE_FORMAT(tanggal,'%Y-%m') AS bulan,
           COUNT(IF(status='Selesai',1,NULL)),
           SUM(IF(status='Selesai',total,0)),
           SUM(IF(status='Selesai',jumlah,0)),
           COALESCE(ROUND(AVG(IF(status='Selesai',total,NULL)),2),0),
           COUNT(*)
    FROM penjualan
    WHERE tanggal BETWEEN ? AND ?
    GROUP BY bulan WITH ROLLUP ORDER BY bulan`

const reportProductsSQL = `
    SELECT p.id_produk,p.nama_produk,t.qty,t.revenue
    FROM (
        SELECT id_produk, SUM(jumlah) AS qty, SUM(total) AS revenue
        FROM penjualan IGNORE INDEX (id_produk)
        WHERE status='Selesai' AND tanggal BETWEEN ? AND ?
        GROUP BY id_produk ORDER BY qty DESC,id_produk LIMIT 10
    ) t JOIN produk p ON p.id_produk=t.id_produk
    ORDER BY t.qty DESC,t.id_produk`

func getLaporan(db *sql.DB) gin.HandlerFunc {
	totalsSQL := reportSourceSQL
	if os.Getenv("MONO_SALES_SUMMARY") == "1" {
		totalsSQL = reportSummarySQL
	}
	cache := newStatsCache()
	return func(c *gin.Context) {

		tahun := time.Now().Format("2006")

		tanggalAwal := c.DefaultQuery(
			"tanggal_awal", tahun+"-01-01",
		)

		tanggalAkhir := c.DefaultQuery(
			"tanggal_akhir", tahun+"-12-31",
		)

		awal, errAwal := time.Parse("2006-01-02", tanggalAwal)
		akhir, errAkhir := time.Parse("2006-01-02", tanggalAkhir)

		if errAwal != nil || errAkhir != nil ||
			awal.Year() < 1000 || awal.After(akhir) {

			c.JSON(400, gin.H{
				"message": "Rentang tanggal tidak valid",
			})
			return
		}

		ctx, cancel := context.WithTimeout(c.Request.Context(), 45*time.Second)
		defer cancel()
		user := c.MustGet("user").(User)
		result, finish, err := cache.acquire(ctx, statsKey{user.ID, user.Role, tanggalAwal + "/" + tanggalAkhir})
		if err != nil {
			c.Status(503)
			return
		}
		if finish == nil {
			c.JSON(200, result)
			return
		}
		defer func() { finish(result) }()

		tx, err := db.BeginTx(ctx, &sql.TxOptions{
			Isolation: sql.LevelRepeatableRead,
			ReadOnly:  true,
		})

		if err != nil {
			laporanError(c, err)
			return
		}

		defer tx.Rollback()

		ringkasan := RingkasanLaporan{TotalPendapatan: "0.00", RataRataTransaksi: "0.00"}

		var totalOrders int64
		rows, err := tx.QueryContext(ctx, totalsSQL, tanggalAwal, tanggalAkhir)
		if err != nil {
			laporanError(c, err)
			return
		}

		bulanan := make([]LaporanBulanan, 0)

		for rows.Next() {
			var laporan LaporanBulanan
			var month sql.NullString
			var sold, orders int64
			var average string

			err := rows.Scan(
				&month,
				&laporan.JumlahTransaksi,
				&laporan.TotalPendapatan, &sold, &average, &orders,
			)

			if err != nil {
				rows.Close()
				laporanError(c, err)
				return
			}

			if !month.Valid {
				totalOrders = orders
				ringkasan = RingkasanLaporan{laporan.JumlahTransaksi, laporan.TotalPendapatan, sold, average}
				continue
			}
			if laporan.JumlahTransaksi == 0 {
				continue
			}
			laporan.Bulan = month.String
			bulanan = append(bulanan, laporan)
		}

		err = rows.Err()
		rows.Close()

		if err != nil {
			laporanError(c, err)
			return
		}

		// Stream the cheap overview first without opening a second snapshot.
		stream := c.Query("stream") == "1"
		payload := gin.H{"tanggal_awal": tanggalAwal, "tanggal_akhir": tanggalAkhir,
			"total_orders": totalOrders, "ringkasan": ringkasan, "laporan_bulanan": bulanan}
		if stream {
			c.Header("Content-Type", "application/x-ndjson")
			c.Header("X-Accel-Buffering", "no")
			if err := json.NewEncoder(c.Writer).Encode(payload); err != nil {
				return
			}
			c.Writer.Flush()
		}
		terlaris := make([]ProdukTerlaris, 0, 10)
		if ringkasan.JumlahTransaksi > 0 {
			rows, err = tx.QueryContext(ctx, reportProductsSQL, tanggalAwal, tanggalAkhir)
			if err != nil {
				laporanError(c, err)
				return
			}

			for rows.Next() {
				var produk ProdukTerlaris

				err := rows.Scan(
					&produk.IDProduk,
					&produk.NamaProduk,
					&produk.TotalTerjual,
					&produk.Pendapatan,
				)

				if err != nil {
					rows.Close()
					laporanError(c, err)
					return
				}

				terlaris = append(terlaris, produk)
			}

			err = rows.Err()
			rows.Close()

			if err != nil {
				laporanError(c, err)
				return
			}

		}
		if err := tx.Commit(); err != nil {
			laporanError(c, err)
			return
		}

		payload["status"] = "success"
		payload["produk_terlaris"] = terlaris
		result = payload
		if stream {
			json.NewEncoder(c.Writer).Encode(result)
			return
		}
		c.JSON(200, result)
	}
}

func laporanError(c *gin.Context, err error) {

	log.Printf("Laporan error: %T", err)

	if c.Writer.Written() {
		return
	}
	c.JSON(500, gin.H{
		"message": "Gagal mengambil laporan penjualan",
	})
}

func registerLaporanRoutes(
	router *gin.Engine,
	db *sql.DB,
) {
	router.GET(
		"/api/laporan",
		requireAuth(db),
		requireRole("admin", "super_admin"),
		getLaporan(db),
	)
}
