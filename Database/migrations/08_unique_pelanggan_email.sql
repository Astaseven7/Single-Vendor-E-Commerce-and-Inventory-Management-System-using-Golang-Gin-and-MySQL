-- Prevent duplicate customer emails
USE bisnis;
CREATE UNIQUE INDEX uq_pelanggan_email
ON pelanggan ((NULLIF(LOWER(TRIM(email)), '')));
