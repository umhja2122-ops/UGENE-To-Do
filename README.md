# UGENE To Do - مختبر يوجين العلمي

تطبيق مهام للمختبر: باحثون ومهام ومواعيد وتنبيهات وتذكير برفع النتائج إلى سيرفر المختبر.

## محتويات المجلد
- `www`: واجهة التطبيق.
- `android-src` و`android-res` و`assets`: ملفات أندرويد (الأيقونة وشاشة الفتح ومشاركة التطبيق).
- `.github/workflows`: ملفا البناء التلقائي (التطبيق، وموقع ويندوز).
- `capacitor.config.json` و`package.json`: إعدادات المشروع.

## الخطوات المختصرة
1. أنشئ حساباً على github.com، ثم مستودعاً عاماً (Public) باسم lab-tasks.
2. في المستودع: Settings ثم Secrets and variables ثم Actions ثم New repository secret.
   الاسم: DEBUG_KEYSTORE_B64 والقيمة: محتوى ملف keystore-secret.txt كاملاً.
3. ارفع كل محتويات هذا المجلد (بما فيها .github) عبر Add file ثم Upload files، ثم Commit changes.
4. تبويب Actions: انتظر نجاح Build UGENE To Do APK، ثم نزّل UGENE-To-Do-APK وثبّت الملف على الهاتف.
5. لنسخة ويندوز: Settings ثم Pages ثم Source: GitHub Actions، ثم شغّل Deploy web app.

للتفاصيل الكاملة بالصور والخطوات راجع المحادثة مع Claude.

حقوق النشر: © 2026 شركة بوابة العلوم. جميع الحقوق محفوظة. المالك: أيمن النقيب.
