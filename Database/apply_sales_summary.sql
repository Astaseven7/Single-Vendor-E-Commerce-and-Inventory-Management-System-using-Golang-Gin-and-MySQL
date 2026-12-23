-- Run only through deploy.py after a verified full restore. Batch mode, no --force.
SET SESSION lock_wait_timeout=10;
SET SESSION innodb_lock_wait_timeout=15;
SET @allowed=IF(DATABASE()='bisnis' AND @@port=@target_port AND @@server_uuid=@target_uuid
 AND @@innodb_buffer_pool_size=134217728
 AND NOT EXISTS (SELECT 1 FROM information_schema.triggers WHERE trigger_schema=DATABASE() AND event_object_table='penjualan')
 AND NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('mono_sales_daily','mono_product_sales')),
 'SELECT 1','STOP_INVALID_TARGET');
PREPARE guard FROM @allowed;
EXECUTE guard;
DEALLOCATE PREPARE guard;
CREATE TABLE mono_sales_daily (
    tanggal DATE NOT NULL,
    status_key VARCHAR(50) NOT NULL,
    status_is_null TINYINT NOT NULL,
    orders_count BIGINT NOT NULL,
    revenue DECIMAL(35,2) NOT NULL,
    units BIGINT NOT NULL,
    PRIMARY KEY (tanggal, status_key, status_is_null)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE mono_product_sales (
    id_produk INT NOT NULL PRIMARY KEY,
    units BIGINT NOT NULL,
    KEY idx_units_product (units DESC, id_produk ASC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TRIGGER mono_pause_insert BEFORE INSERT ON penjualan FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Sales maintenance in progress';
CREATE TRIGGER mono_pause_update BEFORE UPDATE ON penjualan FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Sales maintenance in progress';
CREATE TRIGGER mono_pause_delete BEFORE DELETE ON penjualan FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Sales maintenance in progress';

START TRANSACTION;
-- Initial load only into empty staging tables with a frozen source snapshot.
INSERT INTO mono_sales_daily
SELECT tanggal,COALESCE(status,''),status IS NULL,COUNT(*),SUM(total),SUM(jumlah)
FROM penjualan USE INDEX () GROUP BY tanggal,COALESCE(status,''),status IS NULL;

INSERT INTO mono_product_sales
SELECT id_produk,SUM(jumlah) FROM penjualan USE INDEX ()
WHERE status IN ('Diproses','Selesai') GROUP BY id_produk;

COMMIT;
DELIMITER //
CREATE TRIGGER mono_sales_insert AFTER INSERT ON penjualan
FOR EACH ROW
BEGIN
    INSERT INTO mono_sales_daily(tanggal,status_key,status_is_null,orders_count,revenue,units)
    VALUES(NEW.tanggal,COALESCE(NEW.status,''),NEW.status IS NULL,1,NEW.total,NEW.jumlah)
    ON DUPLICATE KEY UPDATE orders_count=orders_count+1,revenue=revenue+NEW.total,units=units+NEW.jumlah;
    IF NEW.status IN ('Diproses','Selesai') THEN
        INSERT INTO mono_product_sales(id_produk,units) VALUES(NEW.id_produk,NEW.jumlah)
        ON DUPLICATE KEY UPDATE units=units+NEW.jumlah;
    END IF;
END//
CREATE TRIGGER mono_sales_update AFTER UPDATE ON penjualan
FOR EACH ROW
BEGIN
    UPDATE mono_sales_daily
       SET orders_count=orders_count-1,revenue=revenue-OLD.total,units=units-OLD.jumlah
     WHERE tanggal=OLD.tanggal AND status_key=COALESCE(OLD.status,'')
       AND status_is_null=(OLD.status IS NULL)
       AND orders_count>0 AND revenue>=OLD.total AND units>=OLD.jumlah;
    IF ROW_COUNT()<>1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Invalid daily summary'; END IF;
    IF OLD.status IN ('Diproses','Selesai') THEN
        UPDATE mono_product_sales SET units=units-OLD.jumlah
         WHERE id_produk=OLD.id_produk AND units>=OLD.jumlah;
        IF ROW_COUNT()<>1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Invalid product summary'; END IF;
    END IF;
    INSERT INTO mono_sales_daily(tanggal,status_key,status_is_null,orders_count,revenue,units)
    VALUES(NEW.tanggal,COALESCE(NEW.status,''),NEW.status IS NULL,1,NEW.total,NEW.jumlah)
    ON DUPLICATE KEY UPDATE orders_count=orders_count+1,revenue=revenue+NEW.total,units=units+NEW.jumlah;
    IF NEW.status IN ('Diproses','Selesai') THEN
        INSERT INTO mono_product_sales(id_produk,units) VALUES(NEW.id_produk,NEW.jumlah)
        ON DUPLICATE KEY UPDATE units=units+NEW.jumlah;
    END IF;
END//
CREATE TRIGGER mono_sales_delete AFTER DELETE ON penjualan
FOR EACH ROW
BEGIN
    UPDATE mono_sales_daily
       SET orders_count=orders_count-1,revenue=revenue-OLD.total,units=units-OLD.jumlah
     WHERE tanggal=OLD.tanggal AND status_key=COALESCE(OLD.status,'')
       AND status_is_null=(OLD.status IS NULL)
       AND orders_count>0 AND revenue>=OLD.total AND units>=OLD.jumlah;
    IF ROW_COUNT()<>1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Invalid daily summary'; END IF;
    IF OLD.status IN ('Diproses','Selesai') THEN
        UPDATE mono_product_sales SET units=units-OLD.jumlah
         WHERE id_produk=OLD.id_produk AND units>=OLD.jumlah;
        IF ROW_COUNT()<>1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Invalid product summary'; END IF;
    END IF;
END//
DELIMITER ;
