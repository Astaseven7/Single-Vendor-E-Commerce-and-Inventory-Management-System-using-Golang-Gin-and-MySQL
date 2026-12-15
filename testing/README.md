# Performance Testing — Tubes Sistem Basis Data

## 1. Tujuan Pengujian

Pengujian dilakukan untuk mengukur performa backend Golang Gin dan database MySQL dengan lebih dari 1,5 juta data penjualan, mengetahui kapasitas sistem, mengidentifikasi bottleneck, serta memeriksa konsistensi transaksi.

## 2. Skenario Pengujian

- Login pengguna.
- Pencarian, filter, dan pagination penjualan.
- Laporan agregasi.
- Checkout transaction.

## 3. Konfigurasi Pengujian

- Apache JMeter 5.6.3.
- MySQL 8.0.46.
- Backend Golang Gin.
- Intel Core i5-1235U.
- RAM terdeteksi 7,69 GB.
- SSD 512 GB.
- Connection pool: max open 25 dan max idle 10.
- Think time: 1.000 ms.
- Ramp-up: 10 detik.
- Duration: 150 detik.
- CSV Data Set Config.
- HTTP Cookie Manager.
- Response Assertion.
- Once Only Controller untuk autentikasi skenario selain Login Dynamic.

## 4. Komposisi Thread Group

| Users | Search | Laporan | Checkout | Login |
|---:|---:|---:|---:|---:|
| 5 | 2 | 1 | 1 | 1 |
| 10 | 6 | 2 | 1 | 1 |
| 25 | 15 | 5 | 3 | 2 |
| 50 | 30 | 10 | 5 | 5 |
| 100 | 60 | 20 | 10 | 10 |
| 200 | 120 | 40 | 20 | 20 |

## 5. Hasil Pengujian

| Users | Samples | Average (ms) | Median (ms) | p95 (ms) | p99 (ms) | Throughput (req/s) | Error |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 5 | 610 | 205.59 | 10 | 2822 | 3355.27 | 4.11 | 0% |
| 10 | 1226 | 184.32 | 7 | 2428.95 | 2793.36 | 8.19 | 0% |
| 25 | 3035 | 188.29 | 10 | 2419.40 | 2860.92 | 19.90 | 0% |
| 50 | 5749 | 253.93 | 17 | 133 | 9920 | 38.09 | 0% |
| 100 | 11768 | 222.75 | 16 | 2664.55 | 3868.62 | 77.53 | 0% |
| 200 | 5238 | 4574.06 | 2549.50 | 16771 | 29719.81 | 33.83 | 0% |

Throughput pengujian 25 pengguna berasal dari terminal JMeter. Pengujian lainnya menggunakan HTML Dashboard.

## 6. Analisis Bottleneck

Bottleneck utama ditemukan pada endpoint laporan agregasi. Slow Query Log MySQL menunjukkan beberapa query agregasi membutuhkan waktu sekitar 14–16 detik selama pengujian 200 pengguna.

Throughput tertinggi tercatat pada 100 pengguna sebesar 77,53 request per detik. Pada 200 pengguna, throughput menurun menjadi 33,83 request per detik, disertai peningkatan response time.

## 7. Validasi Konsistensi Database

- Stok negatif: 0.
- Transaksi tidak valid: 0.
- Total data penjualan akhir: 1.503.761.
- Checkout pada stress test 200 pengguna: 528.
- Transaksi checkout tercatat: 528.
- Transaksi checkout hilang: 0.

## 8. Kesimpulan

Sistem mampu memproses beban hingga 200 pengguna virtual tanpa error HTTP maupun kegagalan assertion pada pengujian akhir. Namun, sistem menunjukkan indikasi kejenuhan antara 100 dan 200 pengguna.

Berdasarkan target p95 keseluruhan di bawah 2 detik dan error rate di bawah 1%, level tertinggi yang memenuhi target agregat adalah 50 pengguna. Meskipun demikian, belum ada level yang terbukti memenuhi target p95 pada seluruh endpoint.

Rekomendasi perbaikan meliputi optimasi query agregasi, evaluasi indeks, caching laporan, dan evaluasi connection pool.

## 9. Cara Menjalankan Pengujian

1. Jalankan MySQL dan backend Golang.
2. Siapkan file CSV data dan kredensial akun pengujian lokal.
3. Buka performance_test.jmx menggunakan Apache JMeter.
4. Sesuaikan jumlah thread berdasarkan tabel komposisi pengguna.
5. Simpan konfigurasi dan jalankan JMeter dalam mode non-GUI.
6. Buka HTML Dashboard untuk melihat hasil pengujian.

File CSV kredensial tidak disertakan dalam repository untuk menjaga keamanan password.