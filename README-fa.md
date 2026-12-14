# آخرین مرز — نسخه فارسی OpenFront (Minesword Team)

## روش ۱: انتشار آنلاین روی GitHub Pages (پیشنهادی)
1. در گیت‌هاب ریپوی https://github.com/openfrontio/OpenFrontIO را Fork کن (این کار شرط AGPL درباره در دسترس بودن سورس را هم برآورده می‌کند).
2. محتوای پوشه `overlay` را روی ریپوی Fork خودت آپلود کن (ساختار پوشه‌ها حفظ شود).
3. پوشه `proprietary` را از ریپوی خودت پاک کن (دارایی‌های اختصاصی OpenFront؛ اجازه‌ی پخش مجدد ندارند. ما جایگزین‌های خودمان را گذاشته‌ایم).
4. Settings ← Pages ← Source = GitHub Actions. بعد در تب Actions ورکفلو «Build and deploy Persian build» را اجرا کن.

## روش ۲: ساخت و اجرای محلی (نیاز به Node 24)
    npm ci --ignore-scripts --force --engine-strict=false
    mkdir -p proprietary
    npx vite build
    cd static && python3 -m http.server 8080
بعد http://localhost:8080 را باز کن. (فایل را مستقیم با file:// باز نکن؛ ورکر و مپ‌ها سرور لازم دارند.)

## نکته‌ها
- حالت تک‌نفره آفلاین است؛ سرور آنلاین رسمی (حساب، رتبه‌بندی، فروشگاه) در این نسخه نیست.
- اسکریپت‌های تبلیغاتی/ردیاب شخص ثالث از index.html حذف شده‌اند.
- لوگو، موزیک، فونت و آیکون‌ها جایگزین‌های اصلی ماست؛ دارایی‌های اختصاصی OpenFront استفاده نشده.
- ۹۶ متن توضیح مپ‌ها هنوز انگلیسی است.
