# MONO · kontrak HTTP aktif

Gunakan basis /api. Kirim JSON dan cookie sesi dengan credentials include. API lokal berada di http://127.0.0.1:8080 dan frontend di http://127.0.0.1:5500. Jangan sajikan root repositori. Dalam mode release tetapkan FRONTEND_ORIGIN yang tepat. GET / mengembalikan 200 dan GET /readyz mengembalikan 204 saat database siap.

| Metode dan jalur relatif | Hak akses dan kontrak |
|---|---|
| GET health | Publik, menghitung penjualan |
| POST register | name, username, email, password. Sukses 201 |
| POST login, logout | Login menerima username dan password. Logout mengakhiri sesi |
| GET me | Identitas sesi, 401 tanpa sesi |
| GET pelanggan/check, admin/check, super-admin/check | Pelanggan, kedua peran staf, khusus super_admin secara berurutan |
| POST recovery/request, verify, reset, admin | Lihat [pemulihan](../backend/RECOVERY.md). Jalur admin khusus super_admin |
| GET dan PUT profile | Pelanggan. PUT mengirim id_pelanggan dari GET, name, phone, address, city, postal. Email hanya baca. Konflik identitas 409 |
| GET produk, produk/:id | Sesi diperlukan. Daftar mendukung page, search, kategori, sort low-high, high-low atau name. view=featured membatasi empat hasil |
| POST produk, PUT dan DELETE produk/:id | Admin dan super_admin. id_produk, nama_produk, kategori, harga, stok |
| GET dan POST pelanggan, PUT dan DELETE pelanggan/:id | Admin dan super_admin. id_pelanggan, nama, alamat, email, telepon |
| GET penjualan | Semua peran. Gunakan before dengan ID penjualan terakhir untuk halaman berikutnya. Jangan gabungkan dengan page > 1. Pelanggan dibatasi ID dari sesi. Filter tambahan tidak memperluas akses |
| GET orders?page=1 | Pelanggan. data, page, limit 20 dan total_pages |
| POST checkout | Pelanggan. Keranjang atomik. Header Idempotency-Key wajib. Sukses 201 mengembalikan sale_ids. Retry yang sudah tersimpan mengembalikan 200. Input salah 400, stok kurang atau ID positif tidak ditemukan 409 |
| GET dashboard, laporan | Admin dan super_admin. Lihat [laporan](API_LAPORAN.md) |

## Checkout dan retry

Kirim header Idempotency-Key berisi 16–80 karakter ASCII berupa huruf, angka, tanda hubung atau garis bawah. Gunakan UUID baru untuk pembelian baru. Pakai kembali kunci yang sama saat respons hilang. Harga berasal dari produk, identitas dari sesi. ID pelanggan opsional menjadi pemeriksaan kecocokan. Backend menerima format tunggal lama dengan header yang sama.

```json
{"items":[{"id_produk":4,"jumlah":1},{"id_produk":5,"jumlah":2}],"metode_pembayaran":"QRIS"}
```

Maksimal 100 ID positif berbeda. Metode Tunai, Transfer, QRIS dan Kartu Debit. sale_ids berurutan menurut ID produk. Satu baris per produk masih dihitung sebagai satu penjualan oleh dashboard. HTTP 409 jika stok kurang, produk tidak ada atau kunci terpakai dengan isi lain. HTTP 422 jika total baris melebihi DECIMAL. HTTP 503 bila penyimpanan tidak tersedia. Ulangi permintaan yang hasilnya tidak pasti dengan kunci yang sama.

## Staf

| Endpoint setelah /api | Peran | Fungsi |
|---|---|---|
| GET categories, PUT categories | Kedua staf | Agregat dan rename melalui old dan name. Kategori berasal dari produk |
| GET dan POST suppliers, PUT dan DELETE suppliers/:id | Kedua staf | id_supplier, nama_supplier, alamat, telepon, email |
| PUT penjualan/:id/status | Kedua staf | Dari Diproses ke Selesai atau Dibatalkan. Pembatalan mengembalikan stok sekali |
| PUT produk/:id | Kedua staf | previous_stock memeriksa perubahan stok sejak formulir dibuka |
| PUT staff/password | Kedua staf | current dan next, panjang baru 12–72 byte. Login ulang setelah berhasil |
| GET admins, POST admins | super_admin | Daftar dan buat admin dengan username dan password |
| GET users, PUT users/:id/access | super_admin | active berupa boolean. Akun super_admin tidak dapat diubah |
| GET roles, audit, settings | super_admin | Jumlah akun per peran, aktivitas tanpa detail sensitif, informasi koneksi |

Daftar staf memakai search dan page dengan 20 baris per halaman. Filter penjualan memakai ID numerik. Dashboard dan laporan menggunakan agregat server. Tidak tersedia CRUD peran bebas, perubahan konfigurasi global, pembelian, pembayaran eksternal atau pengiriman.

## Prasyarat deployment

Migrasi yang disetujui telah diterapkan pada bisnis lokal port 3306. Lihat [SQL aktual](../Database/apply_checkout_v2.sql) dan verifikasi (bukti lokal `../testing/final_audit/v2/migration-verified.txt`). Untuk instance baru, ikuti [urutan instalasi dan upgrade](INSTALL_MONO.md) dan periksa hak akses berikut. Tidak ada migrasi otomatis. Berikan SELECT, INSERT, UPDATE(response_json) pada tabel baru. Kolom tambahan yang diperlukan pada hak awal ialah UPDATE(is_active) di users dan SELECT(id_log,waktu,id_user,aktivitas,nama_tabel,id_record) di audit_log. Jangan berikan akses baca detail log hanya untuk UI. Batasi UPDATE penjualan ke status bila sesuai kebutuhan sistem lain. Verifikasi dengan akun aplikasi pada staging sebelum deploy.
