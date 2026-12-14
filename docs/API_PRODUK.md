# API Produk

Base URL: http://127.0.0.1:8080
Authentication: Session Cookie

## Hak Akses

| Fitur | Pelanggan | Admin | Super Admin |
|---|---|---|---|
| Read | Ya | Ya | Ya |
| Create | Tidak | Ya | Ya |
| Update | Tidak | Ya | Ya |
| Delete | Tidak | Ya | Ya |

## 1. Read Produk

Method: GET
Endpoint: /api/produk?page=1

Response JSON:

```json
{
    "status": "success",
    "page": 1,
    "limit": 20,
    "data": [
        {
            "id_produk": 1,
            "nama_produk": "Mouse Wireless",
            "kategori": "Elektronik",
            "harga": 150000,
            "stok": 50
        }
    ]
}
```

Pagination: 20 produk per halaman.

## 2. Create Produk

Method: POST
Endpoint: /api/produk

Request JSON:

```json
{
    "id_produk": 10001,
    "nama_produk": "Mouse Wireless",
    "kategori": "Elektronik",
    "harga": 150000,
    "stok": 50
}
```

Response JSON (201 Created):

```json
{
    "status": "success",
    "message": "INSERT produk berhasil",
    "id_produk": 10001
}
```

## 3. Update Produk

Method: PUT
Endpoint: /api/produk/10001

Request JSON:

```json
{
    "nama_produk": "Mouse Wireless",
    "kategori": "Elektronik",
    "harga": 175000,
    "stok": 75
}
```

Response JSON:

```json
{
    "status": "success",
    "message": "UPDATE produk berhasil",
    "id_produk": 10001
}
```

## 4. Delete Produk

Method: DELETE
Endpoint: /api/produk/10001
Request Body: None

Response JSON:

```json
{
    "status": "success",
    "message": "DELETE produk berhasil",
    "id_produk": 10001
}
```

## Ketentuan

- ID produk harus unik.
- ID produk dimasukkan secara manual.
- Nama produk wajib diisi.
- Harga dan stok tidak boleh negatif.
- Produk yang terhubung dengan transaksi tidak dapat dihapus.
- Konflik data menghasilkan HTTP 409.
- Perubahan data dicatat dalam audit_log.
- Seluruh data JSON di atas merupakan contoh.