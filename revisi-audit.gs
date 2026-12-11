// revisi-audit.gs — tambahan Apps Script untuk halaman Audit Patroli (audit.html).
// Pasang di proyek Apps Script yang sama dengan getInitData (Dashboard Kurir),
// lalu deploy ulang web app (versi baru). Lihat PASANG-REVISI-AUDIT.md.
//
// Aksi:
//   POST action=revisiPaket — packageId, hargaPaket, ongkirDasar,
//     tambahanOngkir, olshopName, tandaiBenar (1/0), perevisi.
//     Revisi mengubah hanya kolom harga/ongkir/tambahan/olshop baris paket
//     tsb dan menghitung ulang totalTagihan = harga + ongkirDasar + tambahan.
//     tandaiBenar=1 (tombol Aman) tidak mengubah angka dan tidak memerlukan
//     alasan (keputusan ell 2026-12-11: jejak cukup nama perevisi + waktu).
//     Perevisi WAJIB "Nathan" atau "Boss" — nilai lain ditolak.
//   GET action=getAuditLog&tanggal=YYYY-MM-DD — entri log audit tanggal tsb.
//
// LOG AUDIT DI DRIVE, BUKAN DI SPREADSHEET (keputusan ell 2026-12-11):
// setiap tindakan dicatat sebagai satu baris JSON di berkas bulanan
// "log-audit-YYYY-MM.jsonl" dalam folder Drive "Exceed Audit Log"
// (folder + berkas dibuat otomatis oleh skrip saat pertama dibutuhkan).
// Spreadsheet bersih dari log: Aman tidak menulis apa pun ke baris paket;
// Revisi hanya mengubah field paket yang salah. Berkas Drive tidak
// dibagikan publik — hanya skrip ini (berjalan sebagai pemilik) yang
// membaca/menulisnya, dan halaman audit membacanya lewat getAuditLog.

var SHEET_PAKET = 'InputPaket';
var FOLDER_LOG = 'Exceed Audit Log';
var TZ = 'Asia/Jayapura';

var ALIAS = {
  packageId: ['packageId', 'idPaket', 'ID Paket', 'Resi', 'resi'],
  hargaPaket: ['hargaPaket', 'Harga Paket', 'Harga', 'harga'],
  ongkirDasar: ['ongkirDasar', 'Ongkir Dasar', 'Ongkir', 'ongkir'],
  tambahanOngkir: ['tambahanOngkir', 'Tambahan Ongkir', 'Tambahan'],
  totalTagihan: ['totalTagihan', 'Total Tagihan', 'Total'],
  olshopName: ['olshopName', 'namaOlshop', 'Nama Olshop', 'Olshop']
};

function _colMap_(headers) {
  var map = {};
  headers.forEach(function (h, i) { map[String(h).trim()] = i; });
  var out = {};
  Object.keys(ALIAS).forEach(function (k) {
    out[k] = -1;
    for (var j = 0; j < ALIAS[k].length; j++) {
      if (map[ALIAS[k][j]] !== undefined) { out[k] = map[ALIAS[k][j]]; break; }
    }
  });
  return out;
}

function _json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// --- Log audit di Drive (berkas .jsonl per bulan) ---
function _tanggalWIT_(d) {
  return Utilities.formatDate(d || new Date(), TZ, 'yyyy-MM-dd');
}
function _folderLog_() {
  var it = DriveApp.getFoldersByName(FOLDER_LOG);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_LOG);
}
function _berkasLog_(tanggal) {
  var nama = 'log-audit-' + String(tanggal).slice(0, 7) + '.jsonl';
  var folder = _folderLog_();
  var it = folder.getFilesByName(nama);
  return it.hasNext() ? it.next() : folder.createFile(nama, '', 'text/plain');
}
function _catatLog_(entri) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var berkas = _berkasLog_(entri.tanggal);
    var isi = berkas.getBlob().getDataAsString();
    berkas.setContent(isi + JSON.stringify(entri) + '\n');
  } finally {
    lock.releaseLock();
  }
}
function _bacaLog_(tanggal) {
  var nama = 'log-audit-' + String(tanggal).slice(0, 7) + '.jsonl';
  var it = _folderLog_().getFilesByName(nama);
  if (!it.hasNext()) return [];
  var baris = it.next().getBlob().getDataAsString().split('\n');
  var out = [];
  baris.forEach(function (b) {
    if (!b.trim()) return;
    try {
      var e = JSON.parse(b);
      if (e.tanggal === tanggal) out.push(e);
    } catch (err) { /* baris rusak dilewati */ }
  });
  return out;
}
function getAuditLog_(tanggal) {
  var tgl = String(tanggal || _tanggalWIT_()).slice(0, 10);
  var entri = _bacaLog_(tgl);
  return _json_({
    status: 'success', tanggal: tgl, entri: entri,
    resiSelesai: entri.map(function (e) { return e.resi; })
  });
}

function revisiPaket_(p) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_PAKET);
  if (!sh) return _json_({ status: 'error', message: 'Sheet ' + SHEET_PAKET + ' tidak ditemukan' });
  var data = sh.getDataRange().getValues();
  var col = _colMap_(data[0]);
  if (col.packageId < 0) return _json_({ status: 'error', message: 'Kolom packageId tidak ditemukan' });
  var pid = String(p.packageId || p.idPaket || '').trim();
  var row = -1;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][col.packageId]).trim() === pid) { row = i; break; }
  }
  if (row < 0) return _json_({ status: 'error', message: 'Paket ' + pid + ' tidak ditemukan' });

  var num = function (v) { var n = parseInt(String(v == null ? '' : v).replace(/\./g, ''), 10); return isNaN(n) ? 0 : n; };
  var lama = {
    hargaPaket: col.hargaPaket >= 0 ? num(data[row][col.hargaPaket]) : 0,
    ongkirDasar: col.ongkirDasar >= 0 ? num(data[row][col.ongkirDasar]) : 0,
    tambahanOngkir: col.tambahanOngkir >= 0 ? num(data[row][col.tambahanOngkir]) : 0,
    totalTagihan: col.totalTagihan >= 0 ? num(data[row][col.totalTagihan]) : 0,
    olshopName: col.olshopName >= 0 ? String(data[row][col.olshopName]) : ''
  };
  var baru = {
    hargaPaket: p.hargaPaket !== undefined ? num(p.hargaPaket) : lama.hargaPaket,
    ongkirDasar: p.ongkirDasar !== undefined ? num(p.ongkirDasar) : lama.ongkirDasar,
    tambahanOngkir: p.tambahanOngkir !== undefined ? num(p.tambahanOngkir) : lama.tambahanOngkir,
    olshopName: p.olshopName ? String(p.olshopName) : lama.olshopName
  };
  baru.totalTagihan = baru.hargaPaket + baru.ongkirDasar + baru.tambahanOngkir;
  var tandaiBenar = String(p.tandaiBenar || '') === '1' || p.tandaiBenar === true;
  var perevisi = String(p.perevisi || '').trim();
  if (perevisi !== 'Nathan' && perevisi !== 'Boss') {
    return _json_({ status: 'error', message: 'Perevisi harus Nathan atau Boss' });
  }
  if (!tandaiBenar) {
    // Revisi: hanya field paket yang salah yang diubah — tanpa catatan log
    // tambahan di Spreadsheet (log tinggal di Drive).
    if (col.hargaPaket >= 0) sh.getRange(row + 1, col.hargaPaket + 1).setValue(baru.hargaPaket);
    if (col.ongkirDasar >= 0) sh.getRange(row + 1, col.ongkirDasar + 1).setValue(baru.ongkirDasar);
    if (col.tambahanOngkir >= 0) sh.getRange(row + 1, col.tambahanOngkir + 1).setValue(baru.tambahanOngkir);
    if (col.totalTagihan >= 0) sh.getRange(row + 1, col.totalTagihan + 1).setValue(baru.totalTagihan);
    if (col.olshopName >= 0) sh.getRange(row + 1, col.olshopName + 1).setValue(baru.olshopName);
  }
  // Aman: tidak menulis apa pun ke Spreadsheet — penyelesaian hanya di log Drive.

  var sekarang = new Date();
  _catatLog_({
    waktu: Utilities.formatDate(sekarang, TZ, "yyyy-MM-dd'T'HH:mm:ssXXX"),
    tanggal: _tanggalWIT_(sekarang),
    resi: pid,
    tindakan: tandaiBenar ? 'AMAN' : 'REVISI',
    lama: lama,
    baru: tandaiBenar ? lama : baru,
    perevisi: perevisi
  });

  return _json_({ status: 'success', packageId: pid, lama: lama, baru: baru, tandaiBenar: tandaiBenar });
}

// Tambahkan cabang ini ke doPost yang sudah ada (sebelum cabang default):
//   if (e.parameter.action === 'revisiPaket') return revisiPaket_(e.parameter);
// Bila doPost membaca JSON body, panggil revisiPaket_(JSON.parse(e.postData.contents)).
// Tambahkan cabang ini ke doGet yang sudah ada (sebelum cabang default):
//   if (e.parameter.action === 'getAuditLog') return getAuditLog_(e.parameter.tanggal);
