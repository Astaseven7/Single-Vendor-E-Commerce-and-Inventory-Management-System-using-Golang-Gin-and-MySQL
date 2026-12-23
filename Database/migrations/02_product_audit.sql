USE bisnis;
CREATE TRIGGER trg_produk_insert
AFTER INSERT ON produk
FOR EACH ROW
INSERT INTO database_audit_log (
    nama_tabel,
    aksi,
    id_data,
    data_lama,
    data_baru,
    pengguna
)
VALUES (
    'produk',
    'INSERT',
    NEW.id_produk,
    NULL,
    JSON_OBJECT(
        'nama_produk', NEW.nama_produk,
        'kategori', NEW.kategori,
        'harga', NEW.harga,
        'stok', NEW.stok
    ),
    USER()
);


-- ==========================================
-- TRIGGER UPDATE
-- ==========================================

CREATE TRIGGER trg_produk_update
AFTER UPDATE ON produk
FOR EACH ROW
INSERT INTO database_audit_log (
    nama_tabel,
    aksi,
    id_data,
    data_lama,
    data_baru,
    pengguna
)
VALUES (
    'produk',
    'UPDATE',
    NEW.id_produk,
    JSON_OBJECT(
        'nama_produk', OLD.nama_produk,
        'kategori', OLD.kategori,
        'harga', OLD.harga,
        'stok', OLD.stok
    ),
    JSON_OBJECT(
        'nama_produk', NEW.nama_produk,
        'kategori', NEW.kategori,
        'harga', NEW.harga,
        'stok', NEW.stok
    ),
    USER()
);


-- ==========================================
-- TRIGGER DELETE
-- ==========================================

CREATE TRIGGER trg_produk_delete
AFTER DELETE ON produk
FOR EACH ROW
INSERT INTO database_audit_log (
    nama_tabel,
    aksi,
    id_data,
    data_lama,
    data_baru,
    pengguna
)
VALUES (
    'produk',
    'DELETE',
    OLD.id_produk,
    JSON_OBJECT(
        'nama_produk', OLD.nama_produk,
        'kategori', OLD.kategori,
        'harga', OLD.harga,
        'stok', OLD.stok
    ),
    NULL,
    USER()
);
