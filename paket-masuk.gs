// paket-masuk.gs — penyimpanan input manual "Paket Masuk" untuk halaman
// Ringkasan Olshop (ringkasan.html). Arahan ell 2026-12-11 19:04 WIT:
// admin memasukkan angka paket masuk fisik per olshop per tanggal, menekan
// Submit, dan angka itu tersimpan persisten lintas perangkat; tombol Revisi
// mengubah angka dengan jejak nilai lama → nilai baru.
//
// Pasang di proyek Apps Script yang sama dengan getInitData (Dashboard Kurir,
// akun exceedexpress.id@gmail.com), lalu deploy ulang web app sebagai VERSI
// BARU — URL /exec tetap sama. Langkah persis: PASANG-PAKET-MASUK.md.
//
// Aksi:
//   GET  action=getPaketMasuk[&tanggalAwal=YYYY-MM-DD&tanggalAkhir=YYYY-MM-DD]
//        → { status:'success', data:[{tanggal, olshop, jumlah, diinputOleh,
//          waktu}], revisi:[{tanggal, olshop, nilaiLama, nilaiBaru, oleh,
//          waktu}] }
//   POST action=simpanPaketMasuk (JSON body: tanggal, olshop, jumlah, oleh,
//        revisi 0/1) → upsert per (tanggal, olshop). Bila baris sudah ada dan
//        jumlah berubah, perubahan dicatat sebagai revisi (nilai lama, nilai
//        baru, oleh siapa, waktu) — tombol Revisi di halaman memakai jalur
//        yang sama. → { status:'success', lama, baru }
//
// Penyimpanan di Spreadsheet yang sama (bukan Drive):
//   Sheet "PaketMasuk"        : tanggal | olshop | jumlah | diinputOleh | waktu
//   Sheet "PaketMasukRevisi"  : tanggal | olshop | nilaiLama | nilaiBaru | oleh | waktu
// Kedua sheet dibuat otomatis (beserta kepala kolom) saat pertama dibutuhkan,
// atau jalankan fungsi pasangPaketMasuk() satu kali dari editor.

var SHEET_MASUK = 'PaketMasuk';
var SHEET_MASUK_REVISI = 'PaketMasukRevisi';
var TZ_MASUK = 'Asia/Jayapura';

function _jsonMasuk_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function _sheetMasuk_(nama, kepala) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.getRange(1, 1, 1, kepala.length).setValues([kepala]);
    sh.setFrozenRows(1);
  }
  return sh;
}
function _normOlshopMasuk_(s) {
  return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ');
}
function _tglMasuk_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ_MASUK, 'yyyy-MM-dd');
  return String(v || '').slice(0, 10);
}
function _waktuMasuk_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ_MASUK, "yyyy-MM-dd'T'HH:mm:ssXXX");
  return String(v || '');
}

// Jalankan satu kali dari editor sesudah menempel berkas ini: membuat kedua
// sheet beserta kepala kolomnya. Aman dijalankan berulang.
function pasangPaketMasuk() {
  _sheetMasuk_(SHEET_MASUK, ['tanggal', 'olshop', 'jumlah', 'diinputOleh', 'waktu']);
  _sheetMasuk_(SHEET_MASUK_REVISI, ['tanggal', 'olshop', 'nilaiLama', 'nilaiBaru', 'oleh', 'waktu']);
  return 'PaketMasuk siap: sheet ' + SHEET_MASUK + ' dan ' + SHEET_MASUK_REVISI + ' tersedia.';
}

function getPaketMasuk_(awal, akhir) {
  var sh = _sheetMasuk_(SHEET_MASUK, ['tanggal', 'olshop', 'jumlah', 'diinputOleh', 'waktu']);
  var shr = _sheetMasuk_(SHEET_MASUK_REVISI, ['tanggal', 'olshop', 'nilaiLama', 'nilaiBaru', 'oleh', 'waktu']);
  var a = String(awal || '').slice(0, 10), b = String(akhir || '').slice(0, 10);
  var dalam = function (t) { return (!a || t >= a) && (!b || t <= b); };

  var data = [];
  var rows = sh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var t = _tglMasuk_(rows[i][0]);
    if (!t || !dalam(t)) continue;
    data.push({
      tanggal: t,
      olshop: String(rows[i][1] || ''),
      jumlah: Number(rows[i][2]) || 0,
      diinputOleh: String(rows[i][3] || ''),
      waktu: _waktuMasuk_(rows[i][4])
    });
  }
  var revisi = [];
  var rrows = shr.getDataRange().getValues();
  for (var j = 1; j < rrows.length; j++) {
    var rt = _tglMasuk_(rrows[j][0]);
    if (!rt || !dalam(rt)) continue;
    revisi.push({
      tanggal: rt,
      olshop: String(rrows[j][1] || ''),
      nilaiLama: Number(rrows[j][2]) || 0,
      nilaiBaru: Number(rrows[j][3]) || 0,
      oleh: String(rrows[j][4] || ''),
      waktu: _waktuMasuk_(rrows[j][5])
    });
  }
  return _jsonMasuk_({ status: 'success', data: data, revisi: revisi });
}

function simpanPaketMasuk_(p) {
  var tanggal = String(p.tanggal || '').slice(0, 10);
  var olshop = String(p.olshop || '').trim();
  var jumlah = parseInt(String(p.jumlah == null ? '' : p.jumlah).replace(/\./g, ''), 10);
  var oleh = String(p.oleh || '').trim() || 'Admin';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return _jsonMasuk_({ status: 'error', message: 'Tanggal tidak valid (YYYY-MM-DD)' });
  if (!olshop) return _jsonMasuk_({ status: 'error', message: 'Olshop wajib diisi' });
  if (isNaN(jumlah) || jumlah < 0) return _jsonMasuk_({ status: 'error', message: 'Jumlah harus angka >= 0' });

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sh = _sheetMasuk_(SHEET_MASUK, ['tanggal', 'olshop', 'jumlah', 'diinputOleh', 'waktu']);
    var shr = _sheetMasuk_(SHEET_MASUK_REVISI, ['tanggal', 'olshop', 'nilaiLama', 'nilaiBaru', 'oleh', 'waktu']);
    var rows = sh.getDataRange().getValues();
    var kunci = _normOlshopMasuk_(olshop);
    var row = -1, lama = null;
    for (var i = 1; i < rows.length; i++) {
      if (_tglMasuk_(rows[i][0]) === tanggal && _normOlshopMasuk_(rows[i][1]) === kunci) {
        row = i; lama = Number(rows[i][2]) || 0; break;
      }
    }
    var waktu = Utilities.formatDate(new Date(), TZ_MASUK, "yyyy-MM-dd'T'HH:mm:ssXXX");
    if (row < 0) {
      sh.appendRow([tanggal, olshop, jumlah, oleh, waktu]);
      return _jsonMasuk_({ status: 'success', tanggal: tanggal, olshop: olshop, lama: null, baru: jumlah, revisi: false });
    }
    if (lama !== jumlah) {
      // Perubahan nilai tercatat sebagai revisi: nilai lama, nilai baru,
      // oleh siapa, waktu — jejak tidak pernah ditimpa diam-diam.
      shr.appendRow([tanggal, olshop, lama, jumlah, oleh, waktu]);
    }
    sh.getRange(row + 1, 3).setValue(jumlah);
    sh.getRange(row + 1, 4).setValue(oleh);
    sh.getRange(row + 1, 5).setValue(waktu);
    return _jsonMasuk_({ status: 'success', tanggal: tanggal, olshop: olshop, lama: lama, baru: jumlah, revisi: lama !== jumlah });
  } finally {
    lock.releaseLock();
  }
}

// Tambahkan cabang ini ke doGet yang sudah ada (sebelum cabang default):
//   if (e.parameter.action === 'getPaketMasuk') return getPaketMasuk_(e.parameter.tanggalAwal, e.parameter.tanggalAkhir);
// Tambahkan cabang ini ke doPost yang sudah ada (sebelum cabang default):
//   if (e.parameter.action === 'simpanPaketMasuk') return simpanPaketMasuk_(e.parameter);
// Bila doPost membaca JSON body (seperti revisiPaket), pakai:
//   var body = JSON.parse(e.postData.contents);
//   if (body.action === 'simpanPaketMasuk') return simpanPaketMasuk_(body);
