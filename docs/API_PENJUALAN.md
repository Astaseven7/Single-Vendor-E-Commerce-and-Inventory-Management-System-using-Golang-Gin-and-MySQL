# API Penjualan

Base URL: http://127.0.0.1:8080
Authentication: Session Cookie

## Hak Akses

- Pelanggan: hanya melihat transaksi miliknya sendiri.
- Admin: melihat seluruh transaksi.
- Super Admin: melihat seluruh transaksi.

## 1. Read Penjualan

Method: GET
Endpoint: /api/penjualan

## 2. Query Parameters

| Parameter | Keterangan |
|---|---|
| page | Nomor halaman, default 1 |
| limit | Jumlah data, default 20, maksimal 100 |
| search | Pencarian ID penjualan |
| id_pelanggan | Filter ID pelanggan |
| id_produk | Filter ID produk |
| status | Filter status transaksi |
| tanggal_awal | Format YYYY-MM-DD |
| tanggal_akhir | Format YYYY-MM-DD |

## 3. Contoh Endpoint

Menampilkan data penjualan:

/api/penjualan?page=1

Search berdasarkan ID penjualan:

/api/penjualan?search=100

Filter berdasarkan ID pelanggan:

/api/penjualan?id_pelanggan=1

Filter berdasarkan ID produk:

/api/penjualan?id_produk=25

Filter berdasarkan status:

/api/penjualan?status=Selesai

Filter berdasarkan tanggal:

/api/penjualan?tanggal_awal=2026-01-01&tanggal_akhir=2026-12-31

Kombinasi filter dan pagination:

/api/penjualan?status=Selesai&page=1&limit=20

## 4. Response JSON

```json
{
    "status": "success",
    "page": 1,
    "limit": 20,
    "has_next": true,
    "data": [
        {
            "id_penjualan": 1500000,
            "id_pelanggan": 125,
            "id_produk": 25,
            "tanggal": "2026-12-10",
            "jumlah": 2,
            "harga_satuan": 150000,
            "total": 300000,
            "status": "Selesai",
            "metode_pembayaran": "Transfer"
        }
    ]
}
```

## 5. Status Penjualan

- Diproses
- Selesai
- Dibatalkan

## 6. Pagination

- Default: 20 data per halaman.
- Maksimal: 100 data per halaman.
- has_next = true berarti halaman berikutnya tersedia.
- has_next = false berarti tidak ada halaman berikutnya.

## Ketentuan

- Data penjualan tidak ditampilkan sekaligus.
- Parameter query divalidasi pada backend.
- Query menggunakan parameterized statement.
- Pelanggan tidak dapat melihat transaksi pelanggan lain.
- Data JSON di atas merupakan contoh, bukan hasil query aktual.

Lihat [checkout dan riwayat pelanggan](API_MONO.md).