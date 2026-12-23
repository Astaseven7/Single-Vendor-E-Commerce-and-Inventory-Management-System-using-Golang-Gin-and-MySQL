USE bisnis;
GRANT SELECT, INSERT, UPDATE (response_json) ON bisnis.checkout_requests TO 'bisnis_app'@'localhost';
GRANT SELECT ON bisnis.mono_sales_daily TO 'bisnis_app'@'localhost';
GRANT SELECT ON bisnis.mono_product_sales TO 'bisnis_app'@'localhost';
GRANT SELECT (aktivitas,id_log,id_record,id_user,nama_tabel,waktu) ON bisnis.audit_log TO 'bisnis_app'@'localhost';
GRANT UPDATE (is_active) ON bisnis.users TO 'bisnis_app'@'localhost';
