# Pasang endpoint revisi audit (satu duduk, ±5 menit)

Halaman `audit.html` bekerja baca-saja sampai langkah ini selesai (penyelesaian
Revisi/Aman tersimpan lokal di browser admin dan payload-nya ditampilkan).
Sesudahnya tombol **Revisi** dan **Aman** menulis langsung ke Spreadsheet lewat
jalur Apps Script yang sama dengan aplikasi kurir. Aman = data input dinyatakan
benar apa adanya; alasan wajib dipilih (Sudah transfer/lunas, Harga memang
Rp0, Label tidak memuat harga, Lainnya) dan tercatat di `LogRevisiAudit`
beserta nama perevisi.

1. Buka proyek Apps Script Dashboard Kurir (yang melayani `getInitData`).
2. Tambahkan berkas baru, tempel isi `revisi-audit.gs`.
3. Di fungsi `doPost` yang sudah ada, tambahkan cabang sebelum cabang default:
   `if (e.parameter.action === 'revisiPaket') return revisiPaket_(e.parameter);`
   (bila `doPost` membaca JSON body: `return revisiPaket_(JSON.parse(e.postData.contents));`)
4. Deploy → Kelola deployment → edit deployment web app aktif → Versi: **Baru** → Deploy.
   URL `/exec` tidak berubah.
5. Di `audit.html`, isi `REVISI_ENDPOINT` dengan URL `/exec` yang sama, lalu push repo.
6. Uji satu paket bertanda: tekan Revisi → Simpan Revisi → kartu pindah ke tab
   **Selesai Hari Ini** dan `LogRevisiAudit` bertambah satu baris
   (lama → baru + nama perevisi + alasan). Uji juga satu paket dengan tombol
   **Aman**: pilih alasan → Simpan Aman → kartu pindah ke Selesai Hari Ini,
   keterangan paket berpenanda `[AUDIT-BENAR]` + alasan, dan tab
   **Ringkasan per Olshop** menunjukkan kolom Aman bertambah.

Catatan keamanan: aksi ini hanya mengubah harga/ongkir/tambahan/olshop satu
paket dan selalu menulis log. Jangan membagikan URL `/exec` di luar tim —
perlakukan sama seperti endpoint tulis aplikasi yang sudah ada.
