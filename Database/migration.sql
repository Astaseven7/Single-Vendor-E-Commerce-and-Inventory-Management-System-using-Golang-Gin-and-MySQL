USE bisnis;
CREATE TABLE `users` (
  `id_user` int NOT NULL AUTO_INCREMENT,
  `id_pelanggan` int DEFAULT NULL,
  `username` varchar(100) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('pelanggan','admin','super_admin') NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_user`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `id_pelanggan` (`id_pelanggan`),
  CONSTRAINT `fk_users_pelanggan` FOREIGN KEY (`id_pelanggan`) REFERENCES `pelanggan` (`id_pelanggan`),
  CONSTRAINT `chk_users_role` CHECK ((((`role` = _utf8mb4'pelanggan') and (`id_pelanggan` is not null)) or ((`role` in (_utf8mb4'admin',_utf8mb4'super_admin')) and (`id_pelanggan` is null))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `audit_log` (
  `id_log` bigint NOT NULL AUTO_INCREMENT,
  `id_user` int NOT NULL,
  `aktivitas` varchar(100) NOT NULL,
  `nama_tabel` varchar(100) NOT NULL,
  `id_record` bigint DEFAULT NULL,
  `detail` text,
  `waktu` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_log`),
  KEY `fk_audit_user` (`id_user`),
  CONSTRAINT `fk_audit_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
