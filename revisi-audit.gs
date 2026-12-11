// revisi-audit.gs — tambahan Apps Script untuk halaman Audit Patroli (audit.html).
// Pasang di proyek Apps Script yang sama dengan getInitData (Dashboard Kurir),
// lalu deploy ulang web app (versi baru). Lihat PASANG-REVISI-AUDIT.md.
//
// Aksi baru: POST action=revisiPaket
//   packageId, hargaPaket, ongkirDasar, tambahanOngkir, olshopName,
//   tandaiBenar (1/0), alasan, perevisi
// Perilaku: mengubah hanya kolom harga/ongkir/tambahan/olshop baris paket tsb,
// menghitung ulang totalTagihan = harga + ongkirDasar + tambahan,
// menulis log ke sheet LogRevisiAudit. tandaiBenar=1 (tombol Aman di halaman
// audit) tidak mengubah angka; WAJIB membawa alasan (mis. "Sudah
// transfer/lunas") — tanpa alasan aksi ditolak, tanda uang tidak boleh hilang
// tanpa jejak. Keterangan ditandai [AUDIT-BENAR] + alasan + perevisi agar
// tanda tertutup di halaman audit; alasan juga masuk kolom log.

var SHEET_PAKET = 'InputPaket';
var SHEET_LOG = 'LogRevisiAudit';

var ALIAS = {
  packageId: ['packageId', 'idPaket', 'ID Paket', 'Resi', 'resi'],
  hargaPaket: ['hargaPaket', 'Harga Paket', 'Harga', 'harga'],
  ongkirDasar: ['ongkirDasar', 'Ongkir Dasar', 'Ongkir', 'ongkir'],
  tambahanOngkir: ['tambahanOngkir', 'Tambahan Ongkir', 'Tambahan'],
  totalTagihan: ['totalTagihan', 'Total Tagihan', 'Total'],
  olshopName: ['olshopName', 'namaOlshop', 'Nama Olshop', 'Olshop'],
  keterangan: ['keterangan', 'Keterangan']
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
  var perevisi = String(p.perevisi || 'admin');
  var alasan = String(p.alasan || '').trim();
  if (tandaiBenar && !alasan) {
    return _json_({ status: 'error', message: 'Alasan wajib diisi untuk Aman (tandai benar) — tanda uang tidak boleh hilang tanpa jejak' });
  }

  if (!tandaiBenar) {
    if (col.hargaPaket >= 0) sh.getRange(row + 1, col.hargaPaket + 1).setValue(baru.hargaPaket);
    if (col.ongkirDasar >= 0) sh.getRange(row + 1, col.ongkirDasar + 1).setValue(baru.ongkirDasar);
    if (col.tambahanOngkir >= 0) sh.getRange(row + 1, col.tambahanOngkir + 1).setValue(baru.tambahanOngkir);
    if (col.totalTagihan >= 0) sh.getRange(row + 1, col.totalTagihan + 1).setValue(baru.totalTagihan);
    if (col.olshopName >= 0) sh.getRange(row + 1, col.olshopName + 1).setValue(baru.olshopName);
  } else if (col.keterangan >= 0) {
    var ket = String(data[row][col.keterangan] || '');
    var catatan = '[AUDIT-BENAR] ' + alasan + ' — ' + perevisi;
    if (ket.indexOf('[AUDIT-BENAR]') < 0) {
      sh.getRange(row + 1, col.keterangan + 1).setValue((ket + ' ' + catatan).trim());
    } else {
      sh.getRange(row + 1, col.keterangan + 1).setValue((ket + ' | ' + catatan).trim());
    }
  }

  var log = ss.getSheetByName(SHEET_LOG) || ss.insertSheet(SHEET_LOG);
  if (log.getLastRow() === 0) log.appendRow(['waktu', 'packageId', 'jenis', 'lama', 'baru', 'perevisi', 'alasan']);
  log.appendRow([new Date(), pid, tandaiBenar ? 'AMAN' : 'REVISI',
    JSON.stringify(lama), JSON.stringify(baru), perevisi, alasan]);

  return _json_({ status: 'success', packageId: pid, lama: lama, baru: baru, tandaiBenar: tandaiBenar, alasan: alasan });
}

// Tambahkan cabang ini ke doPost yang sudah ada (sebelum cabang default):
//   if (e.parameter.action === 'revisiPaket') return revisiPaket_(e.parameter);
// Bila doPost membaca JSON body, panggil revisiPaket_(JSON.parse(e.postData.contents)).
