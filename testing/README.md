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

Hasil pada bagian 3 sampai 8 berasal dari backend native sebelum optimasi dan sebelum stack Docker. Jangan digabung dengan hasil baru.

1. Siapkan project QA sesuai [INSTALL_DOCKER.md](../docs/INSTALL_DOCKER.md#project-qa-terpisah).
2. Jalankan `python testing/run_docker.py --stages 10,25,50,100,200 --durasi 150`. Tambah tahap 300 dan 400 bila 200 masih lulus.
3. Buka `testing/results/docker_<waktu>/`. Isinya `ringkasan.md` dan, untuk tiap tahap, laporan HTML, file JTL, serta `mysql.json` (Threads_connected, lock wait, slow query, CPU, RAM).

Skrip membuat CSV dari isi database, menjalankan JMeter non-GUI, dan memeriksa konsistensi checkout serta stok. Komposisi tiap tahap adalah 60% pencarian, 20% laporan, 10% checkout, dan 10% login, dengan think time 1 sampai 3 detik. Kriteria lulus: p95 setiap endpoint di bawah 2 detik dan error di bawah 1%.

Menjalankan rencana secara manual:

```
jmeter -n -t testing/performance_test.jmx -Jport=8181 -Jdata=data/docker -Jsearch=6 -Jlaporan=2 -Jcheckout=1 -Jlogin=1 -Jdurasi=150 -l hasil.jtl -e -o laporan_html
```

File CSV kredensial tidak disertakan dalam repository untuk menjaga keamanan password.

## 10. Hasil Stack Docker, 24 Desember 2026

JMeter 5.6.3, backend, dan MySQL 8.0.46 berjalan di laptop yang sama (Core i5-1235U, RAM 8 GB, 3,67 GB untuk Docker). Data awal 1.000.000 penjualan, buffer pool 128 MB, pool backend 25 koneksi, 130 detik per tahap, ramp-up 10 detik, `AUTH_RATE_LIMIT` dinaikkan khusus QA.

| Users | Sampel | req/s | Median (ms) | p95 total (ms) | p99 (ms) | p95 endpoint terburuk | Error | Koneksi maks | Lock wait | Slow query | Lulus |
|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---|
| 10 | 621 | 4,84 | 10 | 129 | 167 | Login 179 ms | 0% | 5 | 0 | 0 | ya |
| 25 | 1.534 | 11,95 | 10 | 133 | 183 | Login 292 ms | 0% | 5 | 1 | 0 | ya |
| 50 | 3.033 | 23,73 | 10 | 142 | 216 | Laporan 183 ms | 0% | 10 | 16 | 3 | ya |
| 100 | 5.871 | 45,73 | 12 | 678 | 1.380 | Laporan 1.422 ms | 0% | 12 | 100 | 4 | ya |
| 200 | 10.788 | 82,71 | 11 | 2.160 | 4.215 | Laporan 4.760 ms | 0% | 26 | 415 | 60 | tidak |

- Pengguna maksimum yang teruji lulus adalah 100. Batas p95 2 detik terlewati di antara 100 dan 200 pengguna.
- Pada 200 pengguna hanya laporan yang melewati batas. Pencarian p95 41 ms, checkout 1.080 ms, login 384 ms.
- CPU MySQL sekitar 290% sejak 50 pengguna dan CPU backend sampai 263% pada 200 pengguna. Setiap checkout membatalkan cache laporan, sehingga query produk terlaris dihitung ulang dari tabel `penjualan`.
- Throughput masih naik mendekati linear pada 200 pengguna, jadi puncak throughput belum ditemukan. Tahap 300 dan 400 belum diuji.
- Konsistensi: 2.181 checkout sukses menghasilkan 2.181 penjualan. Pengurangan stok cocok, stok negatif 0, total salah 0, selisih ringkasan 0.
- Usulan: hitung produk terlaris dari ringkasan harian per produk, atau izinkan cache laporan bertahan beberapa detik walau ada checkout baru.
