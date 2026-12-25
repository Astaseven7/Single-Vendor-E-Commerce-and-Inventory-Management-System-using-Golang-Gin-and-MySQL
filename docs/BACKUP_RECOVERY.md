# Tahap 5: Backup dan recovery

## Target

| Ukuran | Target | Alasan |
|---|---|---|
| RPO | 1 jam | Binlog disalin tiap jam. Transaksi satu jam masih bisa ditelusuri lewat bukti pembayaran |
| RTO | 15 menit | Toko boleh berhenti sebentar, dan database 1 sampai 1,5 juta baris harus bisa dipulihkan dalam satu sesi |

## Hasil terukur, 24 Desember 2026

Laptop pengembangan (Core i5-1235U, RAM 8 GB, Docker Desktop), 1.503.773 baris penjualan.

| Ukuran | Hasil |
|---|---|
| Full backup | 37,1 MB terkompresi, 32,1 detik termasuk verifikasi tiga salinan |
| Restore full backup | 150,4 detik |
| PITR dari binlog | 0,8 detik |
| RTO aktual | 152,9 detik dari target 900 detik, tercapai |
| Data hilang | 0 baris. 500 penjualan setelah backup ikut pulih |
| COUNT dan CHECKSUM 9 tabel | Sama dengan kondisi sebelum bencana |

RTO dihitung dari `DROP TABLE` sampai PITR selesai. Waktu manusia untuk menyadari kerusakan belum termasuk. RPO nol pada simulasi berlaku karena binlog masih terbaca. Jika disk server ikut hilang, kehilangan maksimum adalah satu jam sesuai jadwal penyalinan binlog.

## Jadwal satu minggu

| Hari dan jam | Jenis | Mode | Lokasi |
|---|---|---|---|
| Setiap hari 01.00 | Full, `mysqldump --single-transaction --routines --triggers --source-data=2` | Hot | salinan1_utama, salinan2_media_lain, salinan3_offsite |
| Setiap jam | Incremental, binary log format ROW | Hot | binlog, salinan2_media_lain, salinan3_offsite |
| Minggu, setelah full | Simulasi restore dan PITR | Container terpisah | simulasi |

Rotasi menghapus file yang lebih tua dari 14 hari. Full backup terbaru selalu disimpan. Folder bawaan adalah `%USERPROFILE%\tubes-backup`. Ketiga salinan disimulasikan di komputer lokal sesuai panduan. Isi `BACKUP_MEDIA2` dengan folder di drive lain bila ada.

## Perintah

```powershell
python backup/skrip/backup.py full
python backup/skrip/backup.py binlog
python backup/skrip/simulasi_recovery.py
backup\skrip\jadwalkan.bat                 # pasang di Task Scheduler
```

`simulasi_recovery.py` memakai container `mono-simulasi-recovery` yang dihapus setelah selesai. Database aplikasi tidak disentuh. Urutannya:

1. Restore full backup terbaru.
2. Tambah 500 penjualan, lalu catat `COUNT(*)` dan `CHECKSUM TABLE` untuk 9 tabel.
3. `DROP TABLE penjualan`.
4. Cari posisi DROP dengan `SHOW BINLOG EVENTS`, lalu salin binlog.
5. Restore ulang full backup, lalu `mysqlbinlog --start-position --stop-position` sampai tepat sebelum DROP.
6. Bandingkan jumlah baris dan checksum, lalu hitung RTO.

Bukti setiap percobaan tersimpan di `tubes-backup/simulasi/<waktu>/hasil.txt`.

`.env.docker` berisi kunci AES dan tidak ikut dalam dump. Simpan salinannya di tempat terpisah.
