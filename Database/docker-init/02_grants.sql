-- ============================================
-- MONO E-Commerce
-- Database Access Control
-- ============================================

USE bisnis;

-- Hak akses audit log
GRANT INSERT ON bisnis.audit_log
TO 'bisnis_app'@'%';

-- Hak akses pelanggan
GRANT SELECT, INSERT, UPDATE, DELETE
ON bisnis.pelanggan TO 'bisnis_app'@'%';

-- Hak akses pembelian
GRANT SELECT, INSERT, UPDATE
ON bisnis.pembelian TO 'bisnis_app'@'%';

-- Hak akses penjualan
GRANT SELECT, INSERT, UPDATE
ON bisnis.penjualan TO 'bisnis_app'@'%';

-- Hak akses produk
GRANT SELECT, INSERT, UPDATE, DELETE
ON bisnis.produk TO 'bisnis_app'@'%';

-- Hak akses supplier
GRANT SELECT, INSERT, UPDATE, DELETE
ON bisnis.supplier TO 'bisnis_app'@'%';

-- Hak akses users
GRANT SELECT,
      INSERT (id_pelanggan, password_hash, role, username),
      UPDATE (password_hash)
ON bisnis.users TO 'bisnis_app'@'%';

-- Hak akses view
GRANT SELECT ON bisnis.v_katalog_produk
TO 'bisnis_app'@'%';

GRANT SELECT ON bisnis.v_laporan_penjualan
TO 'bisnis_app'@'%';

GRANT SELECT ON bisnis.v_pelanggan_aman
TO 'bisnis_app'@'%';