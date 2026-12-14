package main

import (
	"database/sql"
	"log"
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

func getLaporan(db *sql.DB) gin.HandlerFunc {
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
			awal.After(akhir) {

			c.JSON(400, gin.H{
				"message": "Rentang tanggal tidak valid",
			})
			return
		}

		ctx := c.Request.Context()

		tx, err := db.BeginTx(ctx, &sql.TxOptions{
			Isolation: sql.LevelRepeatableRead,
			ReadOnly:  true,
		})

		if err != nil {
			laporanError(c, err)
			return
		}

		defer tx.Rollback()

		// 1. Ringkasan penjualan.
		var ringkasan RingkasanLaporan

		err = tx.QueryRowContext(
			ctx,
			`SELECT
				COUNT(*),
				COALESCE(SUM(total), 0),
				COALESCE(SUM(jumlah), 0),
				COALESCE(ROUND(AVG(total), 2), 0)
			FROM penjualan
			WHERE status = 'Selesai'
			AND tanggal BETWEEN ? AND ?`,
			tanggalAwal,
			tanggalAkhir,
		).Scan(
			&ringkasan.JumlahTransaksi,
			&ringkasan.TotalPendapatan,
			&ringkasan.BarangTerjual,
			&ringkasan.RataRataTransaksi,
		)

		if err != nil {
			laporanError(c, err)
			return
		}

		// 2. Laporan pendapatan per bulan.
		rows, err := tx.QueryContext(
			ctx,
			`SELECT
				DATE_FORMAT(tanggal, '%Y-%m'),
				COUNT(*),
				SUM(total)
			FROM penjualan
			WHERE status = 'Selesai'
			AND tanggal BETWEEN ? AND ?
			GROUP BY DATE_FORMAT(tanggal, '%Y-%m')
			ORDER BY DATE_FORMAT(tanggal, '%Y-%m')`,
			tanggalAwal,
			tanggalAkhir,
		)

		if err != nil {
			laporanError(c, err)
			return
		}

		bulanan := make([]LaporanBulanan, 0)

		for rows.Next() {
			var laporan LaporanBulanan

			err := rows.Scan(
				&laporan.Bulan,
				&laporan.JumlahTransaksi,
				&laporan.TotalPendapatan,
			)

			if err != nil {
				rows.Close()
				laporanError(c, err)
				return
			}

			bulanan = append(bulanan, laporan)
		}

		err = rows.Err()
		rows.Close()

		if err != nil {
			laporanError(c, err)
			return
		}

		// 3. Top 10 produk terlaris.
		rows, err = tx.QueryContext(
			ctx,
			`SELECT
				p.id_produk,
				p.nama_produk,
				SUM(j.jumlah) AS total_terjual,
				SUM(j.total) AS pendapatan
			FROM penjualan j
			JOIN produk p
				ON j.id_produk = p.id_produk
			WHERE j.status = 'Selesai'
			AND j.tanggal BETWEEN ? AND ?
			GROUP BY p.id_produk, p.nama_produk
			ORDER BY total_terjual DESC, p.id_produk
			LIMIT 10`,
			tanggalAwal,
			tanggalAkhir,
		)

		if err != nil {
			laporanError(c, err)
			return
		}

		terlaris := make([]ProdukTerlaris, 0)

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

		if err := tx.Commit(); err != nil {
			laporanError(c, err)
			return
		}

		c.JSON(200, gin.H{
			"status":          "success",
			"tanggal_awal":    tanggalAwal,
			"tanggal_akhir":   tanggalAkhir,
			"ringkasan":       ringkasan,
			"laporan_bulanan": bulanan,
			"produk_terlaris": terlaris,
		})
	}
}

func laporanError(c *gin.Context, err error) {

	log.Println("Laporan error:", err)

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
