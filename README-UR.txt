ہانڈی والی PWA — تنصیب کے ضروری نوٹس

فائلیں:
- public/ : Cloudflare Pages پر اپ لوڈ ہونے والی ویب ایپ
- Code.gs : Google Apps Script کا نیا مکمل کوڈ (اپنے موجودہ Code.gs کی جگہ)
- functions/api/[[path]].js : Cloudflare Pages API proxy

اہم: موجودہ Google Sheet کا بیک اپ ضرور بنائیں۔ پرانا replaceAllData() فنکشن اب نئے ایپ کے Sync میں استعمال نہیں ہوتا؛ نئے Sync میں ہر ریکارڈ ID کے ذریعے محفوظ طریقے سے add/update/delete ہوتا ہے۔

سیٹ اپ کے لیے Apps Script میں Script Properties میں HANDIWALI_API_SECRET نام کی ایک لمبی، خفیہ قدر رکھیں۔ یہی قدر Cloudflare Pages کے Environment Variables میں API_SECRET کے نام سے رکھیں۔ Cloudflare میں GAS_URL کے نام سے اپنے Apps Script Web App کا /exec URL رکھیں۔

Apps Script کو Web App کے طور پر Deploy کریں: Execute as: Me؛ Who has access: Anyone. پھر نئے ورژن کو Deploy کریں۔ یہ API secret کے ذریعے درخواستیں چیک کرتا ہے۔ API_SECRET کسی کو نہ بتائیں۔

Cloudflare Pages میں Root directory خالی (project root)، Build command خالی، Build output directory public رکھیں، اور functions فولڈر project root میں رہنے دیں۔

نوٹ: ایپ آف لائن کھلے گی اور اندراج مقامی موبائل میں محفوظ ہوگا۔ Sync صرف انٹرنیٹ واپس آنے پر ممکن ہے۔ Background sync کی بجائے ایپ کھولنے یا نیٹ ورک واپس آنے پر Sync چلتا ہے۔

نئی سہولت: ایڈوانس والی فہرست میں 'ان دنوں کا حساب' آن کرنے پر ہر شخص کے سامنے دن درج کریں۔ جب تمام افراد کے دن درج ہوں تو کل خرچ دنوں کے تناسب سے تقسیم ہوگا؛ کسی کا دن خالی ہو تو پرانا برابر والا حساب برقرار رہے گا۔ آف کرنے پر ہمیشہ پرانا برابر والا حساب استعمال ہوگا۔ دنوں کی ترتیب Google Sheet کے 'ترتیبات' ٹیب میں بھی Sync ہوتی ہے۔
