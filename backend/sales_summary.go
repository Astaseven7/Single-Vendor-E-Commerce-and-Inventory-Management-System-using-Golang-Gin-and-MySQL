package main

// Enable only after transactional triggers and full reconciliation are in place.
const summaryTotals = `/* opt-in sales summary */
    SELECT (SELECT COUNT(*) FROM produk), (SELECT COUNT(*) FROM pelanggan),
           COALESCE(SUM(orders_count),0),
           COALESCE(SUM(IF(status_key='Diproses',orders_count,0)),0),
           COALESCE(SUM(IF(status_key='Selesai',orders_count,0)),0),
           COALESCE(SUM(IF(status_key='Dibatalkan',orders_count,0)),0),
           CAST(COALESCE(SUM(IF(status_key IN ('Diproses','Selesai'),revenue,0)),0) AS CHAR)
    FROM mono_sales_daily`

const summaryCalendar = `/* opt-in sales summary */
            WITH RECURSIVE days AS (
                SELECT CURDATE() - INTERVAL 6 DAY AS hari

                UNION ALL

                SELECT hari + INTERVAL 1 DAY
                FROM days
                WHERE hari < CURDATE()
            )
            SELECT
                DATE_FORMAT(d.hari, '%Y-%m-%d'),
                CAST(COALESCE(SUM(p.revenue), 0) AS CHAR)
            FROM days d
            LEFT JOIN mono_sales_daily p
                ON p.tanggal = d.hari
                AND p.status_key IN ('Diproses', 'Selesai')
                AND p.tanggal BETWEEN CURDATE() - INTERVAL 6 DAY AND CURDATE()
            GROUP BY d.hari
            ORDER BY d.hari
        `

const summaryActive = `/* opt-in sales summary */
    SELECT DATE_FORMAT(tanggal,'%Y-%m-%d'), CAST(SUM(revenue) AS CHAR)
    FROM mono_sales_daily
    WHERE status_key IN ('Diproses','Selesai') AND tanggal<=CURDATE()
    GROUP BY tanggal HAVING SUM(revenue)>0 ORDER BY tanggal DESC LIMIT 7`

const summaryPopular = `/* opt-in sales summary */
    SELECT t.id_produk,p.nama_produk,t.units
    FROM (SELECT id_produk,units FROM mono_product_sales WHERE units>0
          ORDER BY units DESC,id_produk LIMIT 5) t
    JOIN produk p ON p.id_produk=t.id_produk
    ORDER BY t.units DESC,t.id_produk`
