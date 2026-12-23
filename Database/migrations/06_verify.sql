USE bisnis;
-- Returns zero when every daily and product aggregate matches, including extra keys.
SELECT COUNT(*) AS mismatched_days FROM (
  SELECT tanggal,s,n FROM (
    SELECT tanggal,COALESCE(status,'') s,status IS NULL n,COUNT(*) c,SUM(total) r,SUM(jumlah) u
      FROM penjualan USE INDEX () GROUP BY tanggal,COALESCE(status,''),status IS NULL
    UNION ALL
    SELECT tanggal,status_key,status_is_null,-orders_count,-revenue,-units FROM mono_sales_daily
  ) totals GROUP BY tanggal,s,n HAVING SUM(c)<>0 OR SUM(r)<>0 OR SUM(u)<>0
) bad;
SELECT COUNT(*) AS mismatched_products FROM (
  SELECT id_produk FROM (
    SELECT id_produk,SUM(jumlah) u FROM penjualan USE INDEX ()
    WHERE status IN ('Diproses','Selesai') GROUP BY id_produk
    UNION ALL
    SELECT id_produk,-units FROM mono_product_sales
  ) totals GROUP BY id_produk HAVING SUM(u)<>0
) bad;