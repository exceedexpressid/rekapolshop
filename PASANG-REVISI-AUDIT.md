# Pasang endpoint revisi + log audit Drive (satu duduk, ±5 menit)

Halaman `audit.html` bekerja dalam mode lokal sampai langkah ini selesai
(penyelesaian Revisi/Aman tersimpan di browser admin, berlabel
"tersimpan lokal, menunggu endpoint revisi", dan payload-nya ditampilkan).
Sesudahnya tombol **Revisi** dan **Aman** menulis lewat jalur Apps Script
yang sama dengan aplikasi kurir, dan tab **Selesai Hari Ini** serta
**Ringkasan per Olshop** membaca log dari server.

**Log audit tinggal di Drive, bukan di Spreadsheet** (keputusan ell
2026-12-11): setiap tindakan dicatat sebagai satu baris JSON di berkas
bulanan `log-audit-YYYY-MM.jsonl` dalam folder Drive **Exceed Audit Log**.
Folder dan berkas dibuat otomatis oleh skrip saat pertama dibutuhkan —
tidak ada yang perlu dibuat manual. Berkas tidak dibagikan publik; hanya
skrip (berjalan sebagai pemilik) yang mengaksesnya, dan halaman audit
membacanya lewat endpoint. Spreadsheet bersih dari log: **Aman** tidak
menulis apa pun ke baris paket; **Revisi** hanya mengubah field paket yang
salah (harga/ongkir/total/olshop). Aman = data input dinyatakan benar apa
adanya, tanpa alasan — jejak cukup nama perevisi + waktu di log. Perevisi
hanya dua pilihan tetap: **Nathan** atau **Boss**; server menolak perevisi
di luar keduanya.

1. Buka proyek Apps Script Dashboard Kurir (yang melayani `getInitData`).
2. Tambahkan berkas baru, tempel isi `revisi-audit.gs`.
3. Di fungsi `doPost` yang sudah ada, tambahkan cabang sebelum cabang default:
   `if (e.parameter.action === 'revisiPaket') return revisiPaket_(e.parameter);`
   (bila `doPost` membaca JSON body: `return revisiPaket_(JSON.parse(e.postData.contents));`)
4. Di fungsi `doGet` yang sudah ada, tambahkan cabang sebelum cabang default:
   `if (e.parameter.action === 'getAuditLog') return getAuditLog_(e.parameter.tanggal);`
5. Deploy → Kelola deployment → edit deployment web app aktif → Versi: **Baru** → Deploy.
   URL `/exec` tidak berubah.
6. Di `audit.html`, isi `REVISI_ENDPOINT` dengan URL `/exec` yang sama, lalu push repo.
7. Uji satu paket bertanda: tekan Revisi → pilih perevisi (Nathan/Boss) →
   Simpan Revisi → kartu pindah ke tab **Selesai Hari Ini** tanpa label
   lokal, field paket di Spreadsheet berubah, dan folder Drive
   **Exceed Audit Log** berisi berkas `log-audit-<bulan ini>.jsonl` dengan
   satu baris JSON tindakan REVISI. Uji juga satu paket dengan tombol
   **Aman**: pilih perevisi → Simpan Aman → kartu pindah ke Selesai Hari
   Ini, baris paket di Spreadsheet tidak berubah sama sekali, dan log
   bertambah satu baris AMAN. Muat ulang halaman: kedua paket tetap di
   Selesai Hari Ini (dibaca dari log Drive), dan tab **Ringkasan per
   Olshop** menunjukkan kolom Direvisi/Aman bertambah.

Catatan keamanan: aksi ini hanya mengubah harga/ongkir/tambahan/olshop satu
paket dan selalu menulis log. Jangan membagikan URL `/exec` di luar tim —
perlakukan sama seperti endpoint tulis aplikasi yang sudah ada.
