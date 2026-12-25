USE bisnis;

CREATE TABLE IF NOT EXISTS `checkout_requests` (
  `id_pelanggan` int NOT NULL,
  `request_key` varbinary(80) NOT NULL,
  `fingerprint` binary(32) NOT NULL,
  `response_json` json DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pelanggan`,`request_key`),
  CONSTRAINT `fk_checkout_customer`
    FOREIGN KEY (`id_pelanggan`)
    REFERENCES `pelanggan` (`id_pelanggan`)
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_0900_ai_ci;

GRANT SELECT, INSERT, UPDATE
ON bisnis.checkout_requests
TO 'bisnis_app'@'%';