USE bisnis;
ALTER TABLE penjualan ADD KEY `idx_report_period` (`status`,`tanggal`,`id_produk`,`jumlah`,`total`), ALGORITHM=INPLACE, LOCK=NONE;
