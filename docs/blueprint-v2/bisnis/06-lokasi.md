# Lokasi fitur dan hak operasi

Kode peran owner = pemilik, manager = manajer, cashier = kasir, inventory = petugas stok, finance = keuangan, operator = pelaksana sesuai penugasan. Ini kandidat penerima izin, bukan pemberian hak otomatis. Pemilik membeli, lalu memilih staf yang boleh memakai. Setiap izin tambahan tetap dibatasi cakupan di dokumen 03. Fase menunjukkan urutan usulan.

| SKU | Letak UI | Scope | Izin | Kandidat | Fase |
|---|---|---|---|---|---|
| pay_auto | Bayar > Otomatis | business | payments.create | owner manager cashier | P3 |
| delivery | Pesanan > Pengiriman | business | shipping.book | owner manager operator | P3 |
| ai_dispatch | Pengiriman > Bandingkan | business | shipping.suggest | owner manager operator | P4 |
| ai_message | Pesanan > Buat draf | business | messages.draft | owner manager operator | P4 |
| wa_auto | Pengaturan > Pesan | business | messages.configure | owner | P3 |
| wa_credits | Pesanan > Pesan | business | messages.send | owner manager operator | P3 |
| ai_summary | Ringkasan > Jelaskan angka | business | reports.summarize | owner | P4 |
| loyalty | Bayar > Poin | business | loyalty.redeem | owner manager cashier | P4 |
| storefront | Barang > Terbitkan | business | storefront.publish | owner | P4 |
| qr_order | Pesanan > Permintaan meja | outlet | tables.accept | owner manager cashier | P3 |
| kds | Dapur > Layar | outlet | kitchen.update | owner manager operator | P3 |
| booking_online | Jadwal > Permintaan | business | booking.manage | owner manager operator | P4 |
| commission | Staf > Komisi | business | commission.review | owner manager finance | P4 |
| advanced_stock | Stok > Rencana beli | business | stock.propose | owner manager inventory | P4 |
| multichannel | Barang > Kanal jual | business | channels.manage | owner | P4 |
| service_plan | Layanan > Paket kunjungan | business | service.redeem | owner manager cashier | P4 |
| reports_plus | Laporan > Jadwal | tenant | reports.schedule | owner finance | P4 |
| staff5 | Staf > Tambah kapasitas | tenant | staff.manage | owner | P3 |
| outlet1 | Cabang > Tambah jatah | tenant | outlets.manage | owner | P3 |
| brand_receipt | Pengaturan > Nota | business | receipt.configure | owner | P2 |
| labels | Stok > Cetak label | business | labels.print | owner manager inventory | P3 |
| documents | Pengaturan > Dokumen | business | documents.configure | owner | P3 |
| scale_link | Jumlah > Ambil berat | outlet | scale.read | owner manager cashier | P3 |
| setup | Bantuan > Penyiapan | tenant | support.request | owner | P2 |
| migration | Barang > Bantuan impor | business | catalog.import_assisted | owner | P2 |
