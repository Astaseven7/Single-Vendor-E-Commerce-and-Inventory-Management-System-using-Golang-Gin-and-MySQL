-- Approved for the local MONO instance only. Use mysql in batch mode without --force.
USE bisnis;
SET SESSION lock_wait_timeout = 10;
SET @target_check = IF(
    @@server_uuid = '811dad12-50ce-11f1-8c0c-d4f32d0c65f6'
    AND @@port = 3306 AND DATABASE() = 'bisnis'
    AND EXISTS (SELECT 1 FROM mysql.user WHERE User='bisnis_app' AND Host='localhost')
    AND NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='bisnis' AND table_name='checkout_requests'),
    'SELECT 1', 'STOP_WRONG_INSTANCE_OR_EXISTING_TABLE'
);
PREPARE target_check FROM @target_check;
EXECUTE target_check;
DEALLOCATE PREPARE target_check;

CREATE TABLE bisnis.checkout_requests (
    id_pelanggan INT NOT NULL,
    request_key VARBINARY(80) NOT NULL,
    fingerprint BINARY(32) NOT NULL,
    response_json JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_pelanggan,request_key),
    CONSTRAINT fk_checkout_customer FOREIGN KEY (id_pelanggan) REFERENCES bisnis.pelanggan(id_pelanggan)
) ENGINE=InnoDB;
GRANT SELECT, INSERT, UPDATE (response_json) ON bisnis.checkout_requests TO 'bisnis_app'@'localhost';
GRANT SELECT (id_log,waktu,id_user,aktivitas,nama_tabel,id_record) ON bisnis.audit_log TO 'bisnis_app'@'localhost';
GRANT UPDATE (is_active) ON bisnis.users TO 'bisnis_app'@'localhost';
