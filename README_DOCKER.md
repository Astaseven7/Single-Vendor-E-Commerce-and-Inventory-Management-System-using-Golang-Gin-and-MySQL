\# MONO — Docker Deployment Guide



\## 1. Project Overview



MONO merupakan sistem e-commerce dan inventory management yang dikembangkan untuk memenuhi Tugas Besar Sistem Basis Data.



\### Technology Stack



\- Backend: Golang 1.26 dan Gin Framework

\- Database: MySQL 8.0

\- Frontend: HTML, CSS, dan JavaScript

\- Containerization: Docker dan Docker Compose

\- Database Security: RBAC, AES Encryption, GRANT dan REVOKE, serta Audit Log



\## 2. System Requirements



\- Docker Desktop dengan Linux containers

\- Docker Compose V2

\- Koneksi internet untuk proses build dan pengunduhan Docker image pertama kali

\- Ruang penyimpanan yang mencukupi untuk image dan database



Instalasi MySQL dan Golang secara manual tidak diperlukan untuk menjalankan backend dan database melalui Docker.



\## 3. Database Dataset



| Table | Total Records |

|---|---:|

| penjualan | 1,500,000 |

| pelanggan | 10,000 |

| produk | 10,000 |

| supplier | 10,000 |

| pembelian | 10,000 |

| Total | 1,540,000 |



Database diinisialisasi secara otomatis melalui direktori `Database/docker-init` ketika volume MySQL baru dibuat.



\## 4. Installation



Ekstrak paket project MONO, kemudian buka terminal pada direktori utama project.



Pastikan file konfigurasi `.env`, `backend.env`, dan database dump tersedia sesuai konfigurasi paket distribusi.



Jalankan:



```powershell

docker compose up -d --build

```



Tunggu hingga proses build dan import database selesai.



\## 5. Service Information



| Service | Address |

|---|---|

| Backend API | http://localhost:8081 |

| MySQL | localhost:3309 |

| Database Name | bisnis |

| Application Database User | bisnis\_app |



\## 6. Service Validation



Periksa status container:



```powershell

docker compose ps

```



Periksa koneksi backend dan database:



```powershell

curl.exe -i http://localhost:8081/api/health

```



Expected response:



```json

{

&#x20;   "backend": "Golang Gin",

&#x20;   "database": "MySQL",

&#x20;   "status": "success",

&#x20;   "total\_penjualan": 1500000

}

```



Readiness check:



```powershell

curl.exe -i http://localhost:8081/readyz

```



Expected HTTP status: 204 No Content.



\## 7. Database Security



Database MONO menggunakan mekanisme keamanan berupa:



\- Role-Based Access Control (RBAC).

\- Least Privilege melalui GRANT dan REVOKE.

\- Enkripsi AES pada data telepon pelanggan.

\- Password hashing.

\- Parameterized queries.

\- Database views.

\- Audit log dan database triggers.



\## 8. Container Management



Menghentikan container tanpa menghapus data:



```powershell

docker compose down

```



Menjalankan kembali container:



```powershell

docker compose up -d

```



Menampilkan log:



```powershell

docker compose logs --tail 50

```



Jangan menggunakan `docker compose down -v` apabila data database masih diperlukan karena perintah tersebut menghapus volume database.



\## 9. Security Notes



File environment dan database dump tidak disertakan dalam repository Git publik. Gunakan konfigurasi khusus lingkungan demonstrasi yang diberikan melalui paket distribusi.



Docker Compose ini menjalankan backend dan database. Frontend dijalankan secara terpisah sesuai konfigurasi frontend project.

