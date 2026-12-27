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

function getAppData() {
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
    else if (action === 'syncChanges') {
      result = syncChanges_(data.ops || []);
      saveDriveReadableReport_();
    }
    else if (action === 'saveDriveReport') result = saveDriveReadableReport_();
    else if (action === 'saveBackgroundImage') result = saveBackgroundImage(data.dataUrl, data.fileName);
    else if (action === 'saveNastaleeqFont') result = saveNastaleeqFont(data.dataUrl, data.fileName);
    else throw new Error('نامعلوم درخواست۔');
    return jsonOutput_({ok:true,data:result});
  } catch (err) { return jsonOutput_({ok:false,message:String(err && err.message || err)}); }
}

/**
 * Keep one human-readable Urdu text backup in the user's Google Drive.
 * Existing file is updated in place; it does not create a new file per sync.
 */
function saveDriveReadableReport_() {
  setupSheets_();
  const data = getAppData();
  const lines = [];
  lines.push('ہانڈی والی — حساب کتاب');
  lines.push('آخری اپڈیٹ: ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd-MM-yyyy HH:mm'));
  lines.push('');
  lines.push('==================== ایڈوانس کی تفصیل ====================');
  lines.push('نام | رقم | تاریخ');
  data.advances.forEach(x => lines.push([x.name, String(x.amount), x.date].join(' | ')));
  lines.push('کل ایڈوانس: ' + data.advances.reduce((sum, x) => sum + (Number(x.amount) || 0), 0));
  lines.push('');
  lines.push('==================== سامان / خرچ کی تفصیل ====================');
  lines.push('سامان کا نام | قیمت | تاریخ | لینے والا');
  data.expenses.forEach(x => lines.push([x.item, String(x.amount), x.date, x.person].join(' | ')));
  lines.push('کل خرچ: ' + data.expenses.reduce((sum, x) => sum + (Number(x.amount) || 0), 0));
  lines.push('');
  lines.push('==================== دنوں کا حساب ====================');
  lines.push('دنوں کا حساب: ' + (data.settings.daysMode === 'true' ? 'آن' : 'آف'));
  try {
    const days = JSON.parse(data.settings.personDays || '{}');
    Object.keys(days).forEach(name => lines.push(name + ': ' + days[name] + ' دن'));
  } catch (e) {}
  const content = lines.join('\n');
  const props = PropertiesService.getScriptProperties();
  const fileId = props.getProperty('HANDIWALI_DRIVE_REPORT_ID');
  let file;
  if (fileId) {
    try { file = DriveApp.getFileById(fileId); file.setContent(content); }
    catch (e) { file = null; }
  }
  if (!file) {
    file = DriveApp.createFile('ہانڈی والی - مکمل حساب.txt', content, MimeType.PLAIN_TEXT);
    props.setProperty('HANDIWALI_DRIVE_REPORT_ID', file.getId());
  }
  return { ok: true, fileName: file.getName(), updatedAt: new Date().toISOString() };
}

function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function syncChanges_(ops) {
  if (!Array.isArray(ops) || ops.length > 500) throw new Error('Sync ڈیٹا درست نہیں۔');
  setupSheets_();
  const lock=LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ss=SpreadsheetApp.getActiveSpreadsheet();
    const specs=[{kind:'advance',sheet:APP.ADVANCE_SHEET,width:5},{kind:'expense',sheet:APP.EXPENSE_SHEET,width:6}];
    ops.forEach(op=>{
      if(op.kind==='settings' && op.type==='upsert' && op.record){
        const key=String(op.record.key||'');
        if(!key) throw new Error('ترتیب کی شناخت موجود نہیں۔');
        saveSetting_(key,String(op.record.value||''));
        return;
      }
      const spec=specs.find(s=>s.kind===op.kind); if(!spec) throw new Error('ریکارڈ کی قسم درست نہیں۔');
      const sh=ss.getSheetByName(spec.sheet);
      if(op.type==='delete'){
        const id=String(op.id||''); if(!id) return;
        if(sh.getLastRow()>1){const ids=sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues().flat();const ix=ids.indexOf(id);if(ix>=0)sh.deleteRow(ix+2);}
      } else if(op.type==='upsert' && op.record){
        const x=op.record; const id=String(x.id||''); if(!id) throw new Error('ریکارڈ ID موجود نہیں۔');
        const amount=Number(x.amount); if(!isFinite(amount)||amount<=0||!/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||''))) throw new Error('رقم یا تاریخ درست نہیں۔');
        let row=0; if(sh.getLastRow()>1){const ids=sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues().flat();const ix=ids.indexOf(id);if(ix>=0)row=ix+2;}
        const values=spec.kind==='advance'?[id,clean_(x.name),amount,x.date,x.createdAt||new Date()]:[id,clean_(x.item),amount,x.date,clean_(x.person),x.createdAt||new Date()];
        if(spec.kind==='advance'&&!clean_(x.name))throw new Error('نام درج کریں۔');
        if(spec.kind==='expense'&&(!clean_(x.item)||!clean_(x.person)))throw new Error('سامان اور لینے والے کا نام درج کریں۔');
        if(row) sh.getRange(row,1,1,values.length).setValues([values]); else sh.appendRow(values);
      } else throw new Error('Sync آپریشن سمجھ نہیں آیا۔');
    });
    return {ok:true,processed:ops.length};
  } finally {lock.releaseLock();}
}
