USE bisnis;

SELECT 'pelanggan' AS tabel, COUNT(*) AS jumlah FROM pelanggan
UNION ALL
SELECT 'produk', COUNT(*) FROM produk
UNION ALL
SELECT 'supplier', COUNT(*) FROM supplier
UNION ALL
SELECT 'pembelian', COUNT(*) FROM pembelian
UNION ALL
SELECT 'penjualan', COUNT(*) FROM penjualan;


SELECT
    table_name,
    ROUND(data_length / 1024 / 1024, 2) AS data_mb,
    ROUND(index_length / 1024 / 1024, 2) AS index_mb,
    ROUND((data_length + index_length) / 1024 / 1024, 2) AS total_mb
FROM information_schema.TABLES
WHERE table_schema = 'bisnis'
AND table_type = 'BASE TABLE';


SELECT COUNT(*) AS orphan_penjualan
FROM penjualan p
LEFT JOIN pelanggan c
    ON p.id_pelanggan = c.id_pelanggan
LEFT JOIN produk r
    ON p.id_produk = r.id_produk
WHERE c.id_pelanggan IS NULL
   OR r.id_produk IS NULL;


SELECT COUNT(*) AS orphan_pembelian
FROM pembelian p
LEFT JOIN supplier s
    ON p.id_supplier = s.id_supplier
LEFT JOIN produk r
    ON p.id_produk = r.id_produk
WHERE s.id_supplier IS NULL
   OR r.id_produk IS NULL;


SELECT COUNT(*) AS invalid_produk
FROM produk
WHERE stok < 0
   OR harga < 0;


SELECT COUNT(*) AS invalid_penjualan
FROM penjualan
WHERE jumlah <= 0
   OR harga_satuan < 0
   OR total < 0;



SELECT COUNT(*) AS invalid_pembelian
FROM pembelian
WHERE jumlah <= 0
   OR harga_beli < 0
   OR total < 0;



SELECT COUNT(*) AS invalid_total_penjualan
FROM penjualan
WHERE total <> jumlah * harga_satuan;



SELECT COUNT(*) AS invalid_total_pembelian
FROM pembelian
WHERE total <> jumlah * harga_beli;



SELECT
    id_produk,
    COUNT(*) AS jumlah_transaksi
FROM penjualan
GROUP BY id_produk
ORDER BY jumlah_transaksi DESC
LIMIT 10;



SELECT
    TABLE_NAME,
    CONSTRAINT_NAME,
    ENFORCED
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = 'bisnis'
    AND CONSTRAINT_TYPE = 'CHECK'
ORDER BY TABLE_NAME, CONSTRAINT_NAME;
