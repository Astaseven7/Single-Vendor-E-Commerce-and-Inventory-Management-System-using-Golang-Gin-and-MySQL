from faker import Faker
import mysql.connector
import random
import os
import time
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))

fake = Faker("id_ID")

conn = mysql.connector.connect(
    host="127.0.0.1",
    port=int(os.getenv("DB_PORT", "3306")),
    user=os.getenv("DB_USER", "root"),
    password=os.getenv("DB_PASSWORD", ""),
    database=os.getenv("DB_NAME", "bisnis")
)

cursor = conn.cursor()

print("Koneksi MySQL berhasil!")

TARGET = 1500000
BATCH = 5000

cursor.execute("SELECT id_pelanggan FROM pelanggan")
pelanggan = [row[0] for row in cursor.fetchall()]

cursor.execute("SELECT id_produk, harga FROM produk")
produk = cursor.fetchall()

cursor.execute("""
    SELECT DISTINCT status FROM penjualan
    WHERE status IS NOT NULL
""")
status_list = [row[0] for row in cursor.fetchall()]

cursor.execute("""
    SELECT DISTINCT metode_pembayaran FROM penjualan
    WHERE metode_pembayaran IS NOT NULL
""")
metode_list = [row[0] for row in cursor.fetchall()]

if not all([pelanggan, produk, status_list, metode_list]):
    cursor.close()
    conn.close()
    raise ValueError("Data referensi belum lengkap!")

produk_populer = random.sample(
    produk, max(1, len(produk) // 10)
)

cursor.execute("SELECT COUNT(*) FROM penjualan")
jumlah_awal = cursor.fetchone()[0]

cursor.execute("""
    SELECT COALESCE(MAX(id_penjualan), 0)
    FROM penjualan
""")
id_terakhir = cursor.fetchone()[0]

tambahan = max(0, TARGET - jumlah_awal)

print("Jumlah data awal:", jumlah_awal)
print("Target data:", TARGET)
print("Data yang akan ditambahkan:", tambahan)

start_time = time.time()

query = """
INSERT INTO penjualan (
    id_penjualan,
    id_pelanggan,
    id_produk,
    tanggal,
    jumlah,
    harga_satuan,
    total,
    status,
    metode_pembayaran
)
VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
"""

data = []

for i in range(1, tambahan + 1):

    id_penjualan = id_terakhir + i
    id_pelanggan = random.choice(pelanggan)

    if random.random() < 0.6:
        id_produk, harga = random.choice(produk_populer)
    else:
        id_produk, harga = random.choice(produk)

    tanggal = fake.date_between(
        start_date="-2y",
        end_date="today"
    )

    jumlah = random.randint(1, 10)
    total = jumlah * harga

    status = random.choice(status_list)
    metode = random.choice(metode_list)

    data.append((
        id_penjualan,
        id_pelanggan,
        id_produk,
        tanggal,
        jumlah,
        harga,
        total,
        status,
        metode
    ))

    if len(data) == BATCH:
        cursor.executemany(query, data)
        conn.commit()
        data.clear()

        print(
            f"Progress: {jumlah_awal + i:,}/{TARGET:,}"
        )

if data:
    cursor.executemany(query, data)
    conn.commit()

end_time = time.time()
durasi = end_time - start_time

cursor.execute("SELECT COUNT(*) FROM penjualan")
jumlah_akhir = cursor.fetchone()[0]

print("\n===== GENERATE DATA SELESAI =====")
print(f"Jumlah data awal  : {jumlah_awal:,}")
print(f"Data ditambahkan  : {jumlah_akhir - jumlah_awal:,}")
print(f"Jumlah data akhir : {jumlah_akhir:,}")
print(f"Waktu generate    : {durasi:.2f} detik")
print(f"Waktu generate    : {durasi / 60:.2f} menit")

cursor.close()
conn.close()