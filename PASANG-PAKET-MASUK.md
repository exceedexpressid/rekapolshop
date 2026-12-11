# Pasang Penyimpanan Paket Masuk Manual (paket-masuk.gs)

Satu duduk, ±5 menit. Pemasangan dijalankan Curut lewat browser atas arahan ell
2026-12-11 19:06 WIT ("km bisa pasang langsung itu").

## Konteks

- Proyek Apps Script: **EXCEED FINAL** (akun exceedexpress.id@gmail.com,
  project `1SDKmjc4iLtCEVmaMoCFfxIiSp101KcabenC5rXxmQo2sS_QkK7FjBc_1`).
- Web app exec saat ini (URL tidak berubah):
  `https://script.google.com/macros/s/AKfycbzVHojspm17WSZU42RaMtgiNWJikRfGyTlPh1FczlDJS9JL52PxX0d9RpkNJYM4g424/exec`
- Berkas kode: `paket-masuk.gs` (di repo ini, sejajar berkas ini).

## Langkah persis

1. Buka proyek Apps Script EXCEED FINAL di editor
   (script.google.com → proyek tersebut, masuk sebagai exceedexpress.id@gmail.com).
2. Buat berkas skrip baru: tombol **+** di panel Berkas → **Skrip** →
   beri nama `paket-masuk`.
3. Tempel seluruh isi `paket-masuk.gs` ke berkas itu. Simpan (Ctrl+S).
4. Di berkas yang memuat `doGet`, tambahkan cabang ini **sebelum** cabang
   default/terakhir:

   ```js
   if (e.parameter.action === 'getPaketMasuk') return getPaketMasuk_(e.parameter.tanggalAwal, e.parameter.tanggalAkhir);
   ```

5. Di berkas yang memuat `doPost`, tambahkan cabang ini **sebelum** cabang
   default/terakhir. Bila `doPost` membaca JSON body (seperti `revisiPaket`
   yang sudah terpasang), pakai bentuk kedua:

   ```js
   if (e.parameter.action === 'simpanPaketMasuk') return simpanPaketMasuk_(e.parameter);
   // atau, bila body JSON:
   var body = JSON.parse(e.postData.contents);
   if (body.action === 'simpanPaketMasuk') return simpanPaketMasuk_(body);
   ```

   Catatan: `revisiPaket` yang sudah hidup membaca JSON body dengan pola
   `JSON.parse(e.postData.contents)` — samakan dengan pola yang ada di
   `doPost` saat ini; jangan membuat `JSON.parse` kedua bila body sudah
   terurai di variabel lain, pakai variabel itu.
6. Jalankan fungsi **`pasangPaketMasuk`** satu kali dari editor (pilih fungsi
   di dropdown → Run). Setujui izin bila diminta (Spreadsheet aktif).
   Hasil yang benar: log "PaketMasuk siap…" dan dua sheet baru muncul di
   Spreadsheet: `PaketMasuk` dan `PaketMasukRevisi`, masing-masing berkepala
   kolom. (Langkah ini opsional — sheet juga dibuat otomatis saat aksi
   pertama — tetapi menjalankannya membuktikan kode bebas galat sintaks.)
7. **Deploy ulang sebagai versi baru**: Deploy → Kelola deployment →
   deployment web app yang aktif → ikon pensil (Edit) → Versi: **Versi baru**
   → Deploy. URL `/exec` tetap sama; jangan membuat deployment baru.
8. Verifikasi hidup:
   - Buka `…/exec?action=getPaketMasuk` → harus membalas
     `{"status":"success","data":[],"revisi":[]}`.
   - Buka https://exceedexpressid.github.io/rekapolshop/ringkasan.html →
     peringatan kuning "penyimpanan manual belum terpasang" hilang, status
     memuat "penyimpanan manual terpasang".
   - Uji submit+revisi: klik satu olshop, isi jumlah, Submit → angka
     tersimpan; ubah angka, Revisi → riwayat revisi menampilkan nilai lama
     → nilai baru. Muat ulang halaman di perangkat/browser lain: angka sama.

## Yang ditulis fungsi ini

- Sheet `PaketMasuk`: `tanggal | olshop | jumlah | diinputOleh | waktu`
  (satu baris per tanggal+olshop; Submit mengisi, Revisi memperbarui).
- Sheet `PaketMasukRevisi`: `tanggal | olshop | nilaiLama | nilaiBaru | oleh | waktu`
  (satu baris per perubahan nilai — jejak tidak ditimpa).

Tidak ada kolom paket yang diubah fungsi ini; data paket tetap hanya dibaca
lewat `getInitData`.
