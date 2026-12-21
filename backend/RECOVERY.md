# Pemulihan akun MONO

1. Jalankan Database/password_reset_grant.sql di MySQL Workbench dengan akun administrator. Izin tambahan hanya berlaku untuk pembaruan kolom password_hash.
2. Buat berkas .mono-recovery.env di direktori pengguna Windows yang menjalankan backend, di luar folder Projects. Batasi akses berkas ke akun Windows tersebut. Jangan menyimpan kata sandi dalam repositori atau mengirimnya lewat chat.

```dotenv
MONO_GMAIL=
MONO_GMAIL_APP_PASSWORD=
MONO_SUPER_USERNAME=superadmin01
MONO_SUPER_EMAIL=
```

Isi MONO_GMAIL dengan alamat pengirim Gmail dan MONO_GMAIL_APP_PASSWORD dengan sandi aplikasi Gmail tanpa spasi. Konfirmasikan kepemilikan alamat pemulihan superadmin secara terpisah sebelum mengisi MONO_SUPER_EMAIL. Hanya satu superadmin yang didukung. Pengaturan juga bisa diberikan lewat variabel lingkungan dengan nama yang sama.

3. Mulai ulang backend dari folder backend agar konfigurasi dibaca. Jika versi latar belakang yang dijalankan Codex masih aktif, hentikan hanya proses mono-recovery yang melayani port 8080, lalu gunakan perintah berikut di PowerShell.

```powershell
Set-Location "C:\Users\asus\Projects\Tubes SBD\backend"
go run -buildvcs=false .
```

4. Gunakan tautan Forgot password di login pelanggan atau di login khusus superadmin. Alamat pelanggan diambil dari pelanggan.email. Gunakan akun dengan email aktif yang unik. OTP berlaku lima menit, maksimal lima percobaan. Tunggu satu menit untuk permintaan berikutnya. Token reset setelah verifikasi berlaku lima menit dan hanya dapat dipakai satu kali. Restart backend membatalkan semua kode dan sesi.
5. Untuk admin, superadmin membuka Admin Management lalu Reset admin password. Gunakan username admin MySQL dan konfirmasikan password superadmin. Daftar admin simulasi di halaman ini masih memakai penyimpanan browser. Reset hanya berlaku bagi admin aktif di MySQL.
6. Uji dengan akun khusus pengujian. Pastikan password baru dapat digunakan, password lama ditolak dan sesi lama berakhir. Jika Gmail menolak pengiriman, periksa terminal backend. Respons awal bersifat umum untuk menjaga privasi akun.
