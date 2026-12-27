ہانڈی والی PWA — Google Drive بیک اَپ اپ ڈیٹ

فائلیں:
- public/ : Cloudflare Pages پر اپ لوڈ ہونے والی ویب ایپ
- Code.gs : Google Apps Script کا نیا مکمل کوڈ
- functions/api/[[path]].js : Cloudflare Pages API proxy

اس اپ ڈیٹ میں:
- ایپ کے ٹول بار میں Google Drive بیک اَپ کا بٹن شامل ہے۔
- ہر نئی ایڈوانس/خرچ انٹری، ترمیم، حذف اور سیٹنگ انٹرنیٹ دستیاب ہونے پر خودکار طور پر Google Drive میں محفوظ ہوتی ہے۔
- تمام ریکارڈ Google Drive کی ایک ہی HandiWali_Backup.json فائل میں رہتے ہیں؛ ہر Sync اسی فائل کو اپ ڈیٹ کرتا ہے، نئی فائل نہیں بناتا۔
- پہلی بار Drive فائل بنتے وقت پرانے Google Sheet کے ایڈوانس، خرچ اور سیٹنگز ایک مرتبہ اس فائل میں منتقل کیے جاتے ہیں۔ اس کے بعد ایپ کا ڈیٹا پڑھنا/لکھنا Drive فائل سے ہوتا ہے؛ نئے اندراج Google Sheet میں نہیں لکھے جاتے۔
- آف لائن اندراج موبائل میں قطار میں رہتے ہیں اور انٹرنیٹ واپس آنے پر Drive میں Sync ہوتے ہیں۔
- باقی ڈیزائن، دنوں کا حساب، PDF، پس منظر، فونٹ اور دوسرے فیچرز برقرار رکھے گئے ہیں۔

اپ ڈیٹ کرنے کا طریقہ:
1. پہلے موجودہ Google Sheet اور موجودہ پروجیکٹ کا بیک اَپ بنا لیں۔
2. Google Apps Script کھولیں اور Code.gs کا پورا پرانا کوڈ ہٹا کر اس ZIP کا نیا Code.gs پیسٹ کریں، پھر Save کریں۔
3. Apps Script میں Deploy > Manage deployments > Edit > New version > Deploy کریں۔ پرانا /exec URL برقرار رکھیں۔
4. ZIP میں سے public فولڈر کے اندر موجود تمام فائلیں اپنے GitHub/Cloudflare Pages پروجیکٹ کے public فولڈر میں اپ ڈیٹ کریں۔ functions فولڈر بھی project root میں برقرار رکھیں۔
5. Cloudflare Pages کو دوبارہ deploy کریں۔ Environment Variables GAS_URL اور API_SECRET وہی رہیں گے۔

Apps Script کے Script Properties میں HANDIWALI_API_SECRET وہی خفیہ قدر ہونی چاہیے جو Cloudflare کے API_SECRET میں ہے۔ GAS_URL میں Apps Script Web App کا /exec URL ہونا چاہیے۔ کسی کو API_SECRET نہ بتائیں۔

اہم:
- پہلی مرتبہ ایپ آن لائن کھلنے پر موجودہ Sheet ڈیٹا Drive کی ایک فائل میں منتقل ہوگا۔ اسے مکمل ہونے دیں۔
- Drive میں HandiWali_Backup.json فائل خود بخود بنے گی۔ بیک اَپ بٹن دبانے سے اسی فائل کو تازہ کیا جائے گا۔
- پرانی Google Sheet کو فوراً حذف نہ کریں؛ تصدیق کر لیں کہ Drive میں تمام پرانا ڈیٹا موجود ہے۔
- آف لائن رہتے ہوئے ڈیٹا موبائل میں محفوظ رہتا ہے؛ Drive پر خودکار Sync انٹرنیٹ واپس آنے پر ہوگا۔
