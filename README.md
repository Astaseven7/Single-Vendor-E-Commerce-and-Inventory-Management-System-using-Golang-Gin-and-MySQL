# Tugas Besar Sistem Basis Data — E-Commerce

## Deskripsi Proyek

Aplikasi web e-commerce berbasis MySQL yang dirancang untuk mengelola data pelanggan, produk, pembelian, supplier, dan penjualan. Sistem menerapkan keamanan database, pengendalian hak akses, transaksi, backup dan recovery, serta pengujian performa menggunakan Apache JMeter.

## Teknologi

- Frontend: HTML, CSS, JavaScript.
- Backend: Golang dengan Gin Framework.
- Database: MySQL 8.x dengan InnoDB.
- Data Generator: Python dan Faker.
- Performance Testing: Apache JMeter 5.6.3.
- Version Control: Git dan GitHub.

## Fitur Aplikasi

- Login dan autentikasi pengguna.
- Role pelanggan, admin, dan super admin.
- CRUD produk dan pelanggan.
- Pencarian, filter, dan pagination penjualan.
- Checkout dan pengurangan stok.
- Laporan agregasi penjualan.
- Password hashing menggunakan bcrypt.
- Enkripsi data sensitif menggunakan AES.
- Parameterized query untuk mencegah SQL Injection.
- Audit log.

## Struktur Proyek

| Folder | Keterangan |
|---|---|
| backend/ | Kode backend Golang |
| Database/ | Schema, generator, migration, dan validasi database |
| frontend/ | Antarmuka aplikasi |
| docs/ | Dokumentasi API |
| testing/ | Konfigurasi dan dokumentasi JMeter |

## Petunjuk Instalasi

### 1. Prasyarat

Pastikan perangkat telah memiliki:

- MySQL Server 8.x.
- MySQL Workbench.
- Golang.
- Python.
- Git.
- Visual Studio Code.
- Apache JMeter untuk pengujian performa.

### 2. Clone Repository

[text](https://github.com/Astaseven7/Single-Vendor-E-Commerce-and-Inventory-Management-System-using-Golang-Gin-and-MySQL.git)

```bash
git clone URL_REPOSITORY
```

Masuk ke folder proyek yang telah diunduh.

### 3. Persiapan Database

Buka MySQL Workbench menggunakan akun administrator.

Buat database:

```sql
CREATE DATABASE IF NOT EXISTS bisnis;
USE bisnis;
```

Pada database instalasi baru, jalankan file berikut sesuai urutan:

1. Database/schema.sql
2. Database/migration.sql

Jangan menjalankan ulang schema.sql pada database yang sudah berisi data karena dapat menghapus tabel sebelumnya.

Pastikan tabel pelanggan, produk, supplier, pembelian, penjualan, users, dan audit_log tersedia. Pastikan id_penjualan menggunakan AUTO_INCREMENT dan kolom telepon pelanggan mendukung penyimpanan hasil enkripsi.

### 4. Generate Data

Install library Python:

```bash
python -m pip install faker mysql-connector-python python-dotenv
```

Pastikan konfigurasi koneksi pada generator sesuai dengan database lokal, kemudian jalankan dari folder utama proyek:

```bash
python Database/generate.py
```

Target data:

| Tabel | Jumlah |
|---|---:|
| pelanggan | 10.000 |
| produk | 10.000 |
| supplier | 10.000 |
| pembelian | 10.000 |
| penjualan | 1.500.000 |

Jalankan Database/validation.sql untuk memeriksa jumlah data.

### 5. Persiapan Keamanan

Siapkan akun MySQL bisnis_app dengan hak akses minimum yang diperlukan backend.

Jalankan skrip security final yang disediakan oleh anggota database. Pastikan struktur tabel audit_log kompatibel dengan backend.

Siapkan akun aplikasi dengan role pelanggan, admin, dan super_admin pada tabel users. Password harus menggunakan bcrypt.

Untuk menghasilkan hash password, jalankan dari folder backend:

```bash
go run ./cmd/hash
```

Simpan hash yang dihasilkan pada tabel users sesuai akun yang dibuat.

### 6. Konfigurasi Backend

Masuk ke folder backend:

```powershell
cd backend
Copy-Item .env.example .env
```

Sesuaikan isi file .env:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=bisnis_app
DB_PASSWORD=PASSWORD_MYSQL_LOKAL
DB_NAME=bisnis
AES_KEY=KUNCI_AES_BASE64
```

Gunakan kunci AES 32 byte yang dikodekan dengan Base64. Apabila menggunakan database yang sudah terenkripsi, gunakan kunci yang sesuai dengan database tersebut.

Jangan mengunggah file .env ke GitHub.

### 7. Menjalankan Backend

Install dependency:

```bash
go mod download
```

Jika data telepon pada instalasi baru belum terenkripsi, jalankan migrasi enkripsi setelah konfigurasi AES selesai:

```bash
go run . -encrypt-telepon
```

Jalankan backend:

```bash
go run .
```

Backend tersedia pada:

http://127.0.0.1:8080

Pengecekan koneksi:

http://127.0.0.1:8080/api/health

### 8. Menjalankan Frontend

Buka folder frontend melalui Visual Studio Code.

Jalankan halaman utama frontend menggunakan Live Server apabila frontend menggunakan konfigurasi tersebut. Pastikan alamat API mengarah ke backend lokal pada port 8080.

Lakukan login menggunakan akun pengujian yang telah disiapkan.

### 9. Pengujian Keamanan

Jalankan pengujian SQL Injection dari folder backend:

```bash
go test -v -run TestSQLInjectionDemo
```

Pengujian keamanan mencakup autentikasi, pengendalian hak akses, password hashing, enkripsi, parameterized query, dan audit log.

### 10. Pengujian JMeter

Buka testing/performance_test.jmx menggunakan Apache JMeter.

Siapkan CSV kredensial lokal dan pastikan data ID penjualan, produk, serta rentang tanggal pada CSV sesuai dengan database yang diuji.

Pengujian dilakukan pada level 5, 10, 25, 50, 100, dan 200 pengguna.

Petunjuk pengujian dan hasil performa tersedia pada testing/README.md.

### 11. Backup dan Recovery

Gunakan skrip serta petunjuk backup dan recovery yang disediakan oleh anggota database. Proses tersebut mencakup backup, restore, dan Point-in-Time Recovery.

## Ringkasan Hasil Pengujian

- Data penjualan awal: 1.500.000 baris.
- Pengujian tertinggi: 200 pengguna virtual.
- Error rate pengujian akhir: 0%.
- Throughput tertinggi: 77,53 request/detik pada 100 pengguna.
- Bottleneck utama: laporan agregasi.
- Stok negatif setelah pengujian: 0.
- Transaksi tidak valid: 0.
- Total data penjualan akhir: 1.503.761.

Pada 200 pengguna, terjadi penurunan throughput dan peningkatan response time yang menunjukkan indikasi kejenuhan sistem.

## Pembagian Tugas

| Anggota | Tanggung Jawab |
|---|---|
| Aulia | Frontend dan dokumentasi |
| Thania | Database, security database, backup dan recovery |
| Asta | Backend, application security, dan performance testing |

## Keamanan Repository

File .env, password, kunci enkripsi, CSV kredensial, virtual environment, dan dump database berukuran besar tidak disertakan dalam repository publik.