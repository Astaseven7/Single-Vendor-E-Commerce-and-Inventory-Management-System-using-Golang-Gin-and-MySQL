-- Prevent duplicate supplier emails
USE bisnis;
CREATE UNIQUE INDEX uq_supplier_email
ON supplier ((NULLIF(LOWER(TRIM(email)), '')));
