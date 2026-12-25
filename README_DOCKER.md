# MONO - Docker Deployment Guide

## 1. Project Overview

MONO merupakan sistem e-commerce dan inventory management yang dikembangkan untuk memenuhi Tugas Besar Sistem Basis Data.

### Technology Stack

- Backend: Golang 1.26 dan Gin Framework
- Database: MySQL 8.0
- Frontend: HTML, CSS, dan JavaScript
- Web Server dan Reverse Proxy: Nginx
- Containerization: Docker dan Docker Compose
- Database Security: RBAC, AES Encryption, Password Hashing, GRANT, REVOKE, dan Audit Log

## 2. System Requirements

- Docker Desktop dengan Linux containers.
- Docker Compose V2.
- Koneksi internet untuk build dan pengunduhan Docker image pertama kali.
- Ruang penyimpanan yang mencukupi untuk Docker image dan database.
- Port 5500, 8081, dan 3309 tidak digunakan aplikasi lain.

Instalasi MySQL, Golang, Nginx, dan Live Server secara manual tidak diperlukan.

## 3. System Architecture

```mermaid
flowchart LR
    A[Web Browser] --> B[Nginx Frontend]
    B --> C[Golang Gin Backend]
    C --> D[MySQL Database]
    D --> E[Persistent Docker Volume]
```

Frontend dan backend terintegrasi melalui reverse proxy Nginx. Backend berkomunikasi dengan MySQL melalui jaringan internal Docker.

## 4. Project Structure

```text
MONO/
|-- backend/
|   |-- Dockerfile
|   |-- Source code Go
|-- frontend/
|-- Database/
|   |-- docker-init/
|       |-- 00_create_user.sh
|       |-- 01_database.sql
|       |-- 02_grants.sql
|       |-- 03_checkout.sql
|-- docker/
|   |-- nginx/
|       |-- default.conf
|-- compose.yaml
|-- .env
|-- backend.env
|-- README_DOCKER.md
```

File environment dan database dump disediakan secara terpisah melalui paket distribusi privat.

## 5. Initial Database Dataset

| Table | Initial Records |
|---|---:|
| penjualan | 1,500,000 |
| pelanggan | 10,000 |
| produk | 10,000 |
| supplier | 10,000 |
| pembelian | 10,000 |
| Total | 1,540,000 |

Jumlah tersebut mencakup lima tabel utama dan tidak termasuk tabel pendukung.

Database diinisialisasi secara otomatis melalui direktori Database/docker-init ketika volume MySQL baru dibuat.

## 6. Installation

1. Instal dan jalankan Docker Desktop.
2. Ekstrak paket distribusi MONO.
3. Buka PowerShell atau terminal pada direktori utama proyek.
4. Pastikan file .env, backend.env, dan Database/docker-init/01_database.sql tersedia.
5. Jalankan perintah berikut.

```powershell
docker compose -p mono-demo up -d --build
```

Tunggu hingga proses build dan import database selesai.

Proses instalasi pertama dapat memerlukan waktu lebih lama karena database berisi 1,5 juta data penjualan.

## 7. Service Information

| Service | Address |
|---|---|
| Website | http://localhost:5500 |
| Backend API | http://localhost:8081 |
| MySQL | 127.0.0.1:3309 |
| Database Name | bisnis |
| Application Database User | bisnis_app |

Gunakan localhost:5500 untuk mengakses website melalui Nginx.

Seluruh port host dibatasi pada loopback interface untuk penggunaan lokal.

## 8. Demo Accounts

Pada instalasi baru dengan tabel users kosong, backend membuat akun demo secara otomatis apabila MONO_DEMO_PASSWORD tersedia.

| Username | Role | Login URL |
|---|---|---|
| pelanggan01 | Pelanggan | http://localhost:5500/customer/login.html |
| admin01 | Admin | http://localhost:5500/admin/login.html |
| superadmin01 | Super Admin | http://localhost:5500/superadmin/login.html |

Akun pelanggan dibuat apabila data pelanggan dengan ID 1 tersedia.

Password awal ketiga akun demo menggunakan nilai MONO_DEMO_PASSWORD pada file backend.env.

Kredensial tersebut hanya diperuntukkan bagi lingkungan demonstrasi.

## 9. Service Validation

Periksa status container:

```powershell
docker compose -p mono-demo ps
```

Service yang diharapkan:

- mysql: Running dan Healthy.
- backend: Running.
- frontend: Running.

Periksa backend melalui reverse proxy Nginx:

```powershell
curl.exe -i http://localhost:5500/api/health
```

Expected HTTP status: 200 OK.

Contoh respons pada dataset awal:

```json
{
    "backend": "Golang Gin",
    "database": "MySQL",
    "status": "success",
    "total_penjualan": 1500000
}
```

Jumlah penjualan dapat berubah setelah transaksi baru dilakukan.

Periksa readiness backend:

```powershell
curl.exe -i http://localhost:8081/readyz
```

Expected HTTP status: 204 No Content.

## 10. Database Security

Mekanisme keamanan yang diterapkan:

- Role-Based Access Control (RBAC).
- Least Privilege melalui GRANT dan REVOKE.
- Enkripsi AES pada nomor telepon pelanggan.
- Password hashing menggunakan bcrypt.
- Parameterized queries untuk mengurangi risiko SQL injection.
- Database views.
- Application audit log.
- Database audit log dan triggers.
- Pemisahan kredensial database dari source code.
- Pembatasan akses port host pada localhost.

AES key harus kompatibel dengan dataset yang telah dienkripsi.

## 11. Container Management

Menghentikan container sementara:

```powershell
docker compose -p mono-demo stop
```

Menjalankan kembali container:

```powershell
docker compose -p mono-demo start
```

Menghapus container dan jaringan tanpa menghapus volume database:

```powershell
docker compose -p mono-demo down
```

Menjalankan kembali aplikasi setelah down:

```powershell
docker compose -p mono-demo up -d
```

Menampilkan log:

```powershell
docker compose -p mono-demo logs --tail 50
```

Jangan menggunakan docker compose down -v apabila data database masih diperlukan.

## 12. Troubleshooting

### MySQL masih dalam proses inisialisasi

```powershell
docker compose -p mono-demo logs --tail 50 mysql
```

Tunggu hingga proses import database selesai.

### Backend tidak berjalan

```powershell
docker compose -p mono-demo logs --tail 50 backend
```

Periksa kesesuaian APP_DB_PASSWORD pada .env dengan DB_PASSWORD pada backend.env.

### Website tidak dapat diakses

```powershell
docker compose -p mono-demo ps
docker compose -p mono-demo logs --tail 50 frontend
```

Pastikan Docker Desktop berjalan dan gunakan http://localhost:5500.

### Nginx menampilkan 502 Bad Gateway

Pastikan backend telah siap menerima request, kemudian jalankan:

```powershell
docker compose -p mono-demo restart frontend
```

### Port atau nama container sudah digunakan

Periksa container yang sedang berjalan:

```powershell
docker ps -a
```

Identifikasi container yang mengalami konflik sebelum menghentikan atau menghapusnya. Jangan menghapus volume database secara sembarangan.

### Akun demo tidak tersedia

Pastikan MONO_DEMO_PASSWORD telah dikonfigurasi.

Bootstrap akun demo hanya dijalankan apabila tabel users masih kosong.

## 13. Security and Distribution Notes

- File .env, backend.env, dan database dump tidak disertakan dalam repository Git publik.
- Paket distribusi privat menggunakan konfigurasi khusus demonstrasi.
- Jangan membagikan kredensial atau AES key melalui repository publik.
- Dataset demonstrasi menggunakan data sintetis.
- Jangan mengganti AES key tanpa prosedur migrasi data terenkripsi.
- Konfigurasi ini ditujukan untuk demonstrasi lokal, bukan deployment production.
- Jangan mengunggah paket distribusi privat ke repository publik.

## 14. Academic Information

Project: MONO - Single Vendor E-Commerce and Inventory Management System

Mata Kuliah: Sistem Basis Data

Program Studi: Bisnis Digital

Universitas: Telkom University