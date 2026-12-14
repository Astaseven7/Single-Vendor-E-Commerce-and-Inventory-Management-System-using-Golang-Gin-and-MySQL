USE bisnis;

-- 1. Validasi jumlah data

SELECT 'pelanggan' AS tabel, COUNT(*) AS jumlah FROM pelanggan
UNION ALL
SELECT 'produk', COUNT(*) FROM produk
UNION ALL
SELECT 'supplier', COUNT(*) FROM supplier
UNION ALL
SELECT 'pembelian', COUNT(*) FROM pembelian
UNION ALL
SELECT 'penjualan', COUNT(*) FROM penjualan;


-- 2. Validasi ukuran data dan index

SELECT
    table_name,
    ROUND(data_length / 1024 / 1024, 2) AS data_mb,
    ROUND(index_length / 1024 / 1024, 2) AS index_mb,
    ROUND((data_length + index_length) / 1024 / 1024, 2) AS total_mb
FROM information_schema.TABLES
WHERE table_schema = 'bisnis'
AND table_type = 'BASE TABLE';


-- 3. Validasi foreign key penjualan

SELECT COUNT(*) AS orphan_penjualan
FROM penjualan p
LEFT JOIN pelanggan c
    ON p.id_pelanggan = c.id_pelanggan
LEFT JOIN produk r
    ON p.id_produk = r.id_produk
WHERE c.id_pelanggan IS NULL
   OR r.id_produk IS NULL;


-- 4. Validasi foreign key pembelian

SELECT COUNT(*) AS orphan_pembelian
FROM pembelian p
LEFT JOIN supplier s
    ON p.id_supplier = s.id_supplier
LEFT JOIN produk r
    ON p.id_produk = r.id_produk
WHERE s.id_supplier IS NULL
   OR r.id_produk IS NULL;


-- 5. Validasi data produk

SELECT COUNT(*) AS invalid_produk
FROM produk
WHERE stok < 0
   OR harga < 0;


-- 6. Validasi data penjualan

SELECT COUNT(*) AS invalid_penjualan
FROM penjualan
WHERE jumlah <= 0
   OR harga_satuan < 0
   OR total < 0;


-- 7. Validasi data pembelian

SELECT COUNT(*) AS invalid_pembelian
FROM pembelian
WHERE jumlah <= 0
   OR harga_beli < 0
   OR total < 0;


-- 8. Validasi total penjualan

SELECT COUNT(*) AS invalid_total_penjualan
FROM penjualan
WHERE total <> jumlah * harga_satuan;


-- 9. Validasi total pembelian

SELECT COUNT(*) AS invalid_total_pembelian
FROM pembelian
WHERE total <> jumlah * harga_beli;


-- 10. Validasi distribusi data penjualan

SELECT
    id_produk,
    COUNT(*) AS jumlah_transaksi
FROM penjualan
GROUP BY id_produk
ORDER BY jumlah_transaksi DESC
LIMIT 10;


-- 11. Validasi CHECK constraint

SELECT
    TABLE_NAME,
    CONSTRAINT_NAME,
    ENFORCED
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = 'bisnis'
    AND CONSTRAINT_TYPE = 'CHECK'
ORDER BY TABLE_NAME, CONSTRAINT_NAME;