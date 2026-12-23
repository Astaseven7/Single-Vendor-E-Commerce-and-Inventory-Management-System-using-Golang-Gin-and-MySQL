# API Authentication

Base URL: http://127.0.0.1:8080
Authentication: Session Cookie

## Role Pengguna

- pelanggan
- admin
- super_admin

## 1. Login

Method: POST
Endpoint: /api/login

Request JSON:

```json
{
    "username": "pelanggan01",
    "password": "<local-test-password>"
}
```

Response JSON (200 OK):

```json
{
    "status": "success",
    "message": "Login berhasil",
    "user": {
        "id_user": 1,
        "id_pelanggan": 1,
        "username": "pelanggan01",
        "role": "pelanggan",
        "is_active": true
    }
}
```

Response gagal (401):

```json
{
    "message": "Username atau password salah"
}
```

Redirect halaman berdasarkan user.role.

## 2. Logout

Method: POST
Endpoint: /api/logout
Request Body: None

Response JSON:

```json
{
    "message": "Logout berhasil"
}
```

## 3. Current User

Method: GET
Endpoint: /api/me

Response JSON:

```json
{
    "id_user": 1,
    "id_pelanggan": 1,
    "username": "pelanggan01",
    "role": "pelanggan",
    "is_active": true
}
```

## 4. RBAC Checking

| Method | Endpoint | Role |
|---|---|---|
| GET | /api/pelanggan/check | pelanggan |
| GET | /api/admin/check | admin, super_admin |
| GET | /api/super-admin/check | super_admin |

## 5. HTTP Status

- 200: Success
- 400: Invalid Input
- 401: Unauthorized
- 403: Forbidden
- 415: Unsupported Media Type
- 500: Internal Server Error

## 6. Frontend Integration

Gunakan Content-Type: application/json untuk request JSON.
Gunakan credentials: "include" untuk session cookie.

Frontend dan backend sebaiknya menggunakan origin yang sama.
Jika berbeda origin, konfigurasi CORS perlu disesuaikan.

## 7. Akun Pengujian

- pelanggan01
- admin01
- superadmin01

Password dibagikan secara pribadi.