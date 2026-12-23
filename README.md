# Tugas Besar Sistem Basis Data — E-Commerce

## Instalasi MONO untuk integrasi

Ikuti [runbook instalasi baru dan upgrade](docs/INSTALL_MONO.md) dari root proyek. Konfigurasi backend memakai [backend/.env.example](backend/.env.example). Jangan salin kredensial atau dump antarperangkat melalui Git.

Lihat [kontrak API](docs/API_MONO.md), [audit sebelumnya](testing/final_audit/FINAL_AUDIT_REPORT.md), [optimasi dashboard](testing/final_audit/PERFORMANCE_OPTIMIZATION.md) dan [hasil Reports](testing/final_audit/reports/REPORTS.md). Angka historis tidak menggambarkan database baru.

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

1. Siapkan MySQL 8.0.46, Go 1.26 dan browser modern. Instalasi native sudah diuji untuk skema. Repository ini belum menyertakan Dockerfile atau Compose.
2. Pilih satu jalur di [INSTALL_MONO.md](docs/INSTALL_MONO.md). Instalasi kosong dimulai dari Database/schema.sql. Upgrade dimulai dengan backup dan inventaris. Jangan jalankan keduanya.
3. Konfigurasikan backend/.env lokal, lalu dari backend jalankan `go mod verify`, `go test ./...`, `go vet ./...` dan `go run .`.
4. Sajikan hanya direktori frontend di http://127.0.0.1:5500/ dengan server statis lokal. Jangan sajikan root repository.
5. Jalankan [pengujian JMeter](testing/README.md) hanya di QA terisolasi dengan data sintetis. Panduan integrasi terbaru ada di runbook.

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