# API Laporan

Base URL: http://127.0.0.1:8080
Authentication: Session Cookie

Method: GET
Endpoint: /api/laporan

Role: admin, super_admin

## Query Parameters

- tanggal_awal: YYYY-MM-DD
- tanggal_akhir: YYYY-MM-DD

## Contoh Endpoint

/api/laporan

/api/laporan?tanggal_awal=2026-01-01&tanggal_akhir=2026-12-31

## Contoh Response JSON

```json
{
    "status": "success",
    "tanggal_awal": "2026-01-01",
    "tanggal_akhir": "2026-12-31",
    "ringkasan": {
        "jumlah_transaksi": 500000,
        "total_pendapatan": "75000000000.00",
        "barang_terjual": 1500000,
        "rata_rata_transaksi": "150000.00"
    },
    "laporan_bulanan": [
        {
            "bulan": "2026-01",
            "jumlah_transaksi": 40000,
            "total_pendapatan": "6000000000.00"
        }
    ],
    "produk_terlaris": [
        {
            "id_produk": 25,
            "nama_produk": "Mouse Wireless",
            "total_terjual": 1500,
            "pendapatan": "225000000.00"
        }
    ]
}
```

## Ketentuan

- Hanya Admin dan Super Admin.
- Pendapatan dihitung dari transaksi Selesai.
- Default laporan menggunakan tahun berjalan.
- Nilai uang dikirim sebagai string desimal.
- Gunakan Number() jika diperlukan untuk grafik.
- Gunakan credentials: "include".
- Seluruh angka response merupakan contoh.