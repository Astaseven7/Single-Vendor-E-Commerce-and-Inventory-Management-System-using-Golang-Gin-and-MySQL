USE bisnis;

CREATE TABLE IF NOT EXISTS users (
    id_user INT AUTO_INCREMENT PRIMARY KEY,
    id_pelanggan INT UNIQUE,
    username VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('pelanggan', 'admin', 'super_admin') NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_users_pelanggan
        FOREIGN KEY (id_pelanggan)
        REFERENCES pelanggan(id_pelanggan),

    CONSTRAINT chk_users_role
        CHECK (
            (role = 'pelanggan' AND id_pelanggan IS NOT NULL)
            OR
            (role IN ('admin', 'super_admin') 
                AND id_pelanggan IS NULL)
        )
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS audit_log (
    id_log BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_user INT NOT NULL,
    aktivitas VARCHAR(100) NOT NULL,
    nama_tabel VARCHAR(100) NOT NULL,
    id_record BIGINT,
    detail TEXT,
    waktu DATETIME DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_audit_user
        FOREIGN KEY (id_user)
        REFERENCES users(id_user)
) ENGINE=InnoDB;


SHOW TABLES;

DESC users;

DESC audit_log;

SELECT COUNT(*) FROM penjualan;