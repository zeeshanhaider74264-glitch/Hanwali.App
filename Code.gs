/**
 * ہانڈی والی — Google Apps Script backend
 * Spreadsheet-bound project: Extensions > Apps Script
 */

const APP = {
  ADVANCE_SHEET: 'ایڈوانس',
  EXPENSE_SHEET: 'خرچ',
  SETTINGS_SHEET: 'ترتیبات',
  IMAGE_FOLDER: 'ہانڈی والی تصاویر',
  FONT_FOLDER: 'ہانڈی والی فونٹس'
};

function doGet() {
  setupSheets_();
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('ہانڈی والی — جھنگ آلیاں دی')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function setupSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(APP.ADVANCE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(APP.ADVANCE_SHEET);
    sh.appendRow(['ID', 'نام', 'ایڈوانس رقم', 'تاریخ', 'اندراج کا وقت']);
  }
  sh = ss.getSheetByName(APP.EXPENSE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(APP.EXPENSE_SHEET);
    sh.appendRow(['ID', 'سامان کا نام', 'قیمت', 'تاریخ', 'لینے والا', 'اندراج کا وقت']);
  }
  sh = ss.getSheetByName(APP.SETTINGS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(APP.SETTINGS_SHEET);
    sh.appendRow(['Key', 'Value']);
  }
  [APP.ADVANCE_SHEET, APP.EXPENSE_SHEET, APP.SETTINGS_SHEET].forEach(name => {
    const s = ss.getSheetByName(name);
    s.setFrozenRows(1);
    s.getRange(1, 1, 1, s.getLastColumn()).setFontWeight('bold');
  });
}

function getAppData() { return readDriveBackup_(); }

// A single permanent JSON file in Google Drive. Existing Sheet data is imported once.
function getDriveBackupFile_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('HANDIWALI_DRIVE_BACKUP_FILE_ID');
  if (id) {
    try { return DriveApp.getFileById(id); }
    catch (e) { props.deleteProperty('HANDIWALI_DRIVE_BACKUP_FILE_ID'); }
  }
  const legacy = readLegacySheets_();
  const file = DriveApp.createFile('HandiWali_Backup.json', JSON.stringify(legacy, null, 2), MimeType.PLAIN_TEXT);
  props.setProperty('HANDIWALI_DRIVE_BACKUP_FILE_ID', file.getId());
  return file;
}

function readLegacySheets_() {
  setupSheets_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const advances = rowsToObjects_(ss.getSheetByName(APP.ADVANCE_SHEET), 5).map(r => ({
    id: String(r[0]), name: String(r[1]), amount: Number(r[2]) || 0,
    date: dateForInput_(r[3]), createdAt: String(r[4] || '')
  }));
  const expenses = rowsToObjects_(ss.getSheetByName(APP.EXPENSE_SHEET), 6).map(r => ({
    id: String(r[0]), item: String(r[1]), amount: Number(r[2]) || 0,
    date: dateForInput_(r[3]), person: String(r[4]), createdAt: String(r[5] || '')
  }));
  const settingsRows = rowsToObjects_(ss.getSheetByName(APP.SETTINGS_SHEET), 2);
  const settings = {};
  settingsRows.forEach(r => settings[String(r[0])] = String(r[1] || ''));
  return { advances, expenses, settings };
}

function readDriveBackup_() {
  const file = getDriveBackupFile_();
  try {
    const data = JSON.parse(file.getBlob().getDataAsString('UTF-8'));
    return { advances: Array.isArray(data.advances) ? data.advances : [],
      expenses: Array.isArray(data.expenses) ? data.expenses : [],
      settings: data.settings && typeof data.settings === 'object' ? data.settings : {} };
  } catch (e) {
    throw new Error('Google Drive کی بیک اَپ فائل پڑھنے میں مسئلہ ہے؛ فائل کو تبدیل یا حذف نہ کریں۔');
  }
}

function writeDriveBackup_(data) {
  const file = getDriveBackupFile_();
  file.setContent(JSON.stringify(data, null, 2));
  return { ok: true, name: file.getName(), url: file.getUrl() };
}

function backupData_() {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { return writeDriveBackup_(readDriveBackup_()); }
  finally { lock.releaseLock(); }
}


// Create or update one permanent PDF report in the user's Google Drive.
function savePdfBackup_(data) {
  if (!data || !Array.isArray(data.advances) || !Array.isArray(data.expenses)) {
    throw new Error('PDF کے لیے درست حساب موصول نہیں ہوا۔');
  }
  const html = buildPdfHtml_(data);
  const pdfBlob = Utilities.newBlob(html, 'text/html', 'HandiWali_Report.html').getAs(MimeType.PDF)
    .setName('HandiWali_Hisab.pdf');
  const props = PropertiesService.getScriptProperties();
  const folderName = 'ہانڈی والی PDF بیک اَپ';
  const folderIt = DriveApp.getFoldersByName(folderName);
  const folder = folderIt.hasNext() ? folderIt.next() : DriveApp.createFolder(folderName);
  let file = null;
  const id = props.getProperty('HANDIWALI_PDF_BACKUP_FILE_ID');
  if (id) { try { file = DriveApp.getFileById(id); } catch (e) { props.deleteProperty('HANDIWALI_PDF_BACKUP_FILE_ID'); } }
  if (file) {
    const url = 'https://www.googleapis.com/upload/drive/v3/files/' + encodeURIComponent(file.getId()) + '?uploadType=media';
    const response = UrlFetchApp.fetch(url, {
      method: 'patch', contentType: 'application/pdf', payload: pdfBlob.getBytes(),
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
      throw new Error('موجودہ PDF اپڈیٹ نہیں ہوئی؛ Google Drive اجازت دوبارہ منظور کریں۔');
    }
  } else {
    file = folder.createFile(pdfBlob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    props.setProperty('HANDIWALI_PDF_BACKUP_FILE_ID', file.getId());
  }
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { ok: true, name: file.getName(), url: file.getUrl(), id: file.getId() };
}
function buildPdfHtml_(data) {
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const advances = data.advances || [], expenses = data.expenses || [];
  const totalAdvance = advances.reduce((s,x)=>s+(Number(x.amount)||0),0);
  const totalExpense = expenses.reduce((s,x)=>s+(Number(x.amount)||0),0);
  const people = [...new Set(advances.map(x=>String(x.name||'').trim()).filter(Boolean))];
  const per = people.length ? totalExpense / people.length : 0;
  const rowsA = advances.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.date)+'</td><td>'+Number(x.amount||0).toLocaleString('en-PK')+'</td></tr>').join('');
  const rowsE = expenses.map(x=>'<tr><td>'+esc(x.item)+'</td><td>'+esc(x.person)+'</td><td>'+esc(x.date)+'</td><td>'+Number(x.amount||0).toLocaleString('en-PK')+'</td></tr>').join('');
  let fontCss = '';
  const fontId = PropertiesService.getScriptProperties().getProperty('HANDIWALI_NASTALEEQ_FONT_ID');
  if (fontId) {
    try {
      const fontFile = DriveApp.getFileById(fontId);
      const ext = fontFile.getName().toLowerCase().split('.').pop();
      const mime = ext === 'woff2' ? 'font/woff2' : (ext === 'woff' ? 'font/woff' : 'font/ttf');
      fontCss = '@font-face{font-family:HandiJameel;src:url(data:'+mime+';base64,'+Utilities.base64Encode(fontFile.getBlob().getBytes())+') format("'+ext+'")}body{font-family:HandiJameel,Arial,sans-serif}';
    } catch (e) {}
  }
  return '<html><head><meta charset="UTF-8"><style>@page{size:A4;margin:18mm}'+fontCss+'body{font-family:HandiJameel,Arial,sans-serif;color:#222}h1,h2{text-align:center;color:#8d1824}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #888;padding:7px;text-align:center}th{background:#eee}.summary{font-size:15px;line-height:2;text-align:center}</style></head><body dir="rtl"><h1>ہانڈی والی — جھنگ آلیاں دی</h1><h2>مکمل حساب</h2><div class="summary">کل ایڈوانس: '+totalAdvance.toLocaleString('en-PK')+' روپے　 |　 کل خرچ: '+totalExpense.toLocaleString('en-PK')+' روپے　 |　 بقایا: '+(totalAdvance-totalExpense).toLocaleString('en-PK')+' روپے　 |　 فی کس خرچ: '+per.toLocaleString('en-PK')+' روپے</div><h2>ایڈوانس کی تفصیل</h2><table><tr><th>نام</th><th>تاریخ</th><th>رقم</th></tr>'+rowsA+'</table><h2>خرچ کی تفصیل</h2><table><tr><th>سامان</th><th>لینے والا</th><th>تاریخ</th><th>رقم</th></tr>'+rowsE+'</table><p style="text-align:center;margin-top:30px">App Created And Design By ذیشان حیدر</p></body></html>';
}

function rowsToObjects_(sheet, width) {
  if (sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, width).getValues();
}

function dateForInput_(value) {
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const s = String(value || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(value);
  return isNaN(d.getTime()) ? s : Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function addAdvance(record) {
  validateRecord_(record, ['name', 'amount', 'date']);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const id = Utilities.getUuid();
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APP.ADVANCE_SHEET)
      .appendRow([id, clean_(record.name), Number(record.amount), record.date, new Date()]);
    return { ok: true, id };
  } finally { lock.releaseLock(); }
}

function deleteAdvance(id) {
  return deleteById_(APP.ADVANCE_SHEET, id);
}

function addExpense(record) {
  validateRecord_(record, ['item', 'amount', 'date', 'person']);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const id = Utilities.getUuid();
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APP.EXPENSE_SHEET)
      .appendRow([id, clean_(record.item), Number(record.amount), record.date, clean_(record.person), new Date()]);
    return { ok: true, id };
  } finally { lock.releaseLock(); }
}

function deleteExpense(id) {
  return deleteById_(APP.EXPENSE_SHEET, id);
}

function deleteById_(sheetName, id) {
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
    if (sh.getLastRow() < 2) return { ok: false, message: 'ریکارڈ نہیں ملا' };
    const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().flat();
    const index = ids.indexOf(String(id));
    if (index < 0) return { ok: false, message: 'ریکارڈ نہیں ملا' };
    sh.deleteRow(index + 2);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function replaceAllData(data) {
  if (!data || !Array.isArray(data.advances) || !Array.isArray(data.expenses)) {
    throw new Error('درست ڈیٹا موصول نہیں ہوا۔');
  }
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const a = ss.getSheetByName(APP.ADVANCE_SHEET);
    const e = ss.getSheetByName(APP.EXPENSE_SHEET);
    if (a.getLastRow() > 1) a.deleteRows(2, a.getLastRow() - 1);
    if (e.getLastRow() > 1) e.deleteRows(2, e.getLastRow() - 1);
    data.advances.forEach(x => {
      if (x.name && Number(x.amount) > 0 && x.date) {
        a.appendRow([String(x.id || Utilities.getUuid()), clean_(x.name), Number(x.amount), x.date, new Date()]);
      }
    });
    data.expenses.forEach(x => {
      if (x.item && x.person && Number(x.amount) > 0 && x.date) {
        e.appendRow([String(x.id || Utilities.getUuid()), clean_(x.item), Number(x.amount), x.date, clean_(x.person), new Date()]);
      }
    });
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function clearAllData() {
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    [APP.ADVANCE_SHEET, APP.EXPENSE_SHEET].forEach(name => {
      const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
      if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
    });
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function saveBackgroundImage(dataUrl, fileName) {
  if (!dataUrl || !/^data:image\/(png|jpeg|jpg|webp);base64,/.test(dataUrl)) {
    throw new Error('درست تصویر منتخب کریں۔');
  }
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  const bytes = Utilities.base64Decode(match[2]);
  if (bytes.length > 4 * 1024 * 1024) throw new Error('تصویر 4 MB سے چھوٹی ہونی چاہیے۔');
  const blob = Utilities.newBlob(bytes, match[1], clean_(fileName || 'background'));
  const folders = DriveApp.getFoldersByName(APP.IMAGE_FOLDER);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(APP.IMAGE_FOLDER);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const url = 'https://drive.google.com/uc?export=view&id=' + file.getId();
  saveSetting_('backgroundUrl', url);
  return { ok: true, url };
}


/** Save the user's Nastaleeq font in Drive once for use on all devices. */
function saveNastaleeqFont(dataUrl, fileName) {
  if (!dataUrl || !fileName) throw new Error('فونٹ فائل منتخب کریں۔');
  const extension = String(fileName).toLowerCase().split('.').pop();
  if (!['ttf', 'woff2', 'woff'].includes(extension)) {
    throw new Error('صرف TTF، WOFF یا WOFF2 فونٹ فائل منتخب کریں۔');
  }
  const match = String(dataUrl).match(/^data:([^;,]+)?;base64,([\s\S]+)$/);
  if (!match) throw new Error('فونٹ فائل پڑھنے میں مسئلہ ہے۔');
  const bytes = Utilities.base64Decode(match[2]);
  if (bytes.length > 15 * 1024 * 1024) throw new Error('فونٹ فائل 15 MB سے چھوٹی ہونی چاہیے۔');

  const mimeByExt = { ttf: 'font/ttf', woff: 'font/woff', woff2: 'font/woff2' };
  const mime = mimeByExt[extension];
  const safeName = 'JameelNooriNastaleeq.' + extension;
  const folderIterator = DriveApp.getFoldersByName(APP.FONT_FOLDER);
  const folder = folderIterator.hasNext() ? folderIterator.next() : DriveApp.createFolder(APP.FONT_FOLDER);

  // Keep only one active font file in this folder.
  const oldFiles = folder.getFiles();
  while (oldFiles.hasNext()) oldFiles.next().setTrashed(true);

  const blob = Utilities.newBlob(bytes, mime, safeName);
  const file = folder.createFile(blob);
  PropertiesService.getScriptProperties().setProperty('HANDIWALI_NASTALEEQ_FONT_ID', file.getId());
  return { ok: true, name: safeName, size: bytes.length };
}

/** Return the saved font as base64 so the HTML page can register it locally. */
function getNastaleeqFontData() {
  const id = PropertiesService.getScriptProperties().getProperty('HANDIWALI_NASTALEEQ_FONT_ID');
  if (!id) return { available: false };
  const file = DriveApp.getFileById(id);
  const bytes = file.getBlob().getBytes();
  const ext = file.getName().toLowerCase().split('.').pop();
  const mimeByExt = { ttf: 'font/ttf', woff: 'font/woff', woff2: 'font/woff2' };
  return {
    available: true,
    name: file.getName(),
    mimeType: mimeByExt[ext] || file.getMimeType(),
    base64: Utilities.base64Encode(bytes)
  };
}

function saveSetting_(key, value) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APP.SETTINGS_SHEET);
  const values = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues() : [];
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][0]) === key) {
      sh.getRange(i + 2, 2).setValue(value);
      return;
    }
  }
  sh.appendRow([key, value]);
}

function validateRecord_(record, fields) {
  if (!record) throw new Error('اندراج کی معلومات موجود نہیں۔');
  fields.forEach(k => {
    if (record[k] === undefined || record[k] === null || String(record[k]).trim() === '') {
      throw new Error('تمام خانے پُر کریں۔');
    }
  });
  if (!isFinite(Number(record.amount)) || Number(record.amount) <= 0) throw new Error('رقم صفر سے زیادہ لکھیں۔');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.date)) throw new Error('درست تاریخ منتخب کریں۔');
}

function clean_(value) {
  return String(value || '').trim().slice(0, 200);
}


// --- HandiWali PWA API bridge (Cloudflare Pages Function) ---
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const expected = PropertiesService.getScriptProperties().getProperty('HANDIWALI_API_SECRET');
    if (!expected || body.secret !== expected) return jsonOutput_({ok:false,message:'API key درست نہیں۔'});
    const action = String(body.action || '');
    const data = body.data || {};
    let result;
    if (action === 'getAppData') result = getAppData();
    else if (action === 'backupData') result = backupData_();
    else if (action === 'savePdfBackup') result = savePdfBackup_(data.data);
    else if (action === 'syncChanges') result = syncChanges_(data.ops || []);
    else if (action === 'saveBackgroundImage') result = saveBackgroundImage(data.dataUrl, data.fileName);
    else if (action === 'saveNastaleeqFont') result = saveNastaleeqFont(data.dataUrl, data.fileName);
    else throw new Error('نامعلوم درخواست۔');
    return jsonOutput_({ok:true,data:result});
  } catch (err) { return jsonOutput_({ok:false,message:String(err && err.message || err)}); }
}
function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function syncChanges_(ops) {
  if (!Array.isArray(ops) || ops.length > 500) throw new Error('Sync ڈیٹا درست نہیں۔');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const data = readDriveBackup_();
    ops.forEach(op => {
      if (op.kind === 'settings' && op.type === 'upsert' && op.record) {
        const key = String(op.record.key || '');
        if (!key) throw new Error('ترتیب کی شناخت موجود نہیں۔');
        data.settings[key] = String(op.record.value || '');
        return;
      }
      const bucket = op.kind === 'advance' ? 'advances' : (op.kind === 'expense' ? 'expenses' : '');
      if (!bucket) throw new Error('ریکارڈ کی قسم درست نہیں۔');
      if (op.type === 'delete') {
        const id = String(op.id || '');
        data[bucket] = data[bucket].filter(x => String(x.id) !== id);
      } else if (op.type === 'upsert' && op.record) {
        const x = op.record, id = String(x.id || ''), amount = Number(x.amount);
        if (!id) throw new Error('ریکارڈ ID موجود نہیں۔');
        if (!isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(x.date || ''))) throw new Error('رقم یا تاریخ درست نہیں۔');
        const record = bucket === 'advances'
          ? { id, name: clean_(x.name), amount, date: x.date, createdAt: x.createdAt || new Date().toISOString() }
          : { id, item: clean_(x.item), amount, date: x.date, person: clean_(x.person), createdAt: x.createdAt || new Date().toISOString() };
        if (bucket === 'advances' && !record.name) throw new Error('نام درج کریں۔');
        if (bucket === 'expenses' && (!record.item || !record.person)) throw new Error('سامان اور لینے والے کا نام درج کریں۔');
        const index = data[bucket].findIndex(y => String(y.id) === id);
        if (index >= 0) data[bucket][index] = record; else data[bucket].push(record);
      } else throw new Error('Sync آپریشن سمجھ نہیں آیا۔');
    });
    writeDriveBackup_(data);
    return { ok: true, processed: ops.length };
  } finally { lock.releaseLock(); }
}
