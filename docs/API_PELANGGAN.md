# API Pelanggan

Base URL: http://127.0.0.1:8080
Authentication: Session Cookie

## Hak Akses

Hanya Admin dan Super Admin yang dapat mengakses CRUD pelanggan.

## 1. Read Pelanggan

Method: GET
Endpoint: /api/pelanggan?page=1

Response JSON:

```json
{
    "status": "success",
    "page": 1,
    "limit": 20,
    "data": [
        {
            "id_pelanggan": 1,
            "nama": "Pelanggan Testing",
            "alamat": "Surabaya",
            "email": "testing@example.com",
            "telepon": "000000000001"
        }
    ]
}
```

Pagination: 20 pelanggan per halaman.

## 2. Create Pelanggan

Method: POST
Endpoint: /api/pelanggan

Request JSON:

```json
{
    "id_pelanggan": 10001,
    "nama": "Pelanggan Testing",
    "alamat": "Surabaya",
    "email": "testing@example.com",
    "telepon": "000000010001"
}
```

Response JSON (201 Created):

```json
{
    "status": "success",
    "message": "INSERT pelanggan berhasil",
    "id_pelanggan": 10001
}
```

## 3. Update Pelanggan

Method: PUT
Endpoint: /api/pelanggan/10001

Request JSON:

```json
{
    "nama": "Pelanggan Testing Baru",
    "alamat": "Mojokerto",
    "email": "testing@example.com",
    "telepon": "000000010001"
}
```

Response JSON:

```json
{
    "status": "success",
    "message": "UPDATE pelanggan berhasil",
    "id_pelanggan": 10001
}
```

## 4. Delete Pelanggan

Method: DELETE
Endpoint: /api/pelanggan/10001
Request Body: None

Response JSON:

```json
{
    "status": "success",
    "message": "DELETE pelanggan berhasil",
    "id_pelanggan": 10001
}
```

## Ketentuan

- ID pelanggan harus unik.
- Nama pelanggan wajib diisi.
- Email harus memiliki format yang valid jika diisi.
- Pelanggan yang terhubung dengan transaksi atau akun tidak dapat dihapus.
- Menambahkan data pelanggan tidak otomatis membuat akun login.
- Perubahan data dicatat dalam audit_log.
- Seluruh data JSON di atas merupakan contoh.