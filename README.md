# Hat Trick — Email OTP API (Vercel)

واجهة API مستقلة لتسجيل الدخول برمز بريد إلكتروني لمرة واحدة. تعمل كـ Vercel Node.js Functions وتستخدم Upstash Redis لتخزين الحالة بطريقة مشتركة بين نسخ Vercel.

## المزايا

- رمز تحقق من 6 أرقام يُنشأ باستخدام `crypto.randomInt`.
- صلاحية الرمز: 10 دقائق.
- الرمز يُستهلك مرة واحدة بعد التحقق الناجح.
- لا يمكن إرسال رمز آخر إلى البريد نفسه قبل مرور 60 ثانية.
- بعد 3 رموز خاطئة متتالية، يُقفل التحقق والإرسال لذلك البريد لمدة 5 دقائق.
- حد إضافي: 20 طلب إرسال لكل عنوان IP خلال 10 دقائق.
- تخزين HMAC للرمز بدلاً من تخزين الرمز الأصلي.
- عند نجاح التحقق، يصدر JWT موقّع صالحاً لمدة 7 أيام.
- قالب بريد HTML أنيق داكن وذهبي باسم Hat Trick.

## 1) إعداد Gmail

استخدم حساب البريد الذي تريد أن يرسل رسائل Hat Trick. فعّل التحقق بخطوتين، ثم أنشئ كلمة مرور تطبيق جديدة مخصصة لهذا المشروع. ضعها في متغير `SMTP_PASS` داخل إعدادات Vercel فقط، من دون مسافات.

**لا تضع كلمة مرور Gmail أو كلمة مرور التطبيق داخل ملفات المشروع أو التطبيق أو GitHub.** إذا سبق إرسال كلمة مرور تطبيق في محادثة أو مشاركتها، ألغها وأنشئ أخرى.

## 2) إعداد Upstash Redis

أنشئ قاعدة Redis في Upstash، ثم انسخ:

- REST URL إلى `UPSTASH_REDIS_REST_URL`
- REST Token إلى `UPSTASH_REDIS_REST_TOKEN`

تُستخدم Redis لأن ذاكرة ملفات Vercel المؤقتة لا تصلح لتخزين أكواد OTP ومحددات المحاولات بين الاستدعاءات.

## 3) متغيرات البيئة في Vercel

أضف القيم التالية في Project → Settings → Environment Variables، واختر Production وPreview بحسب حاجتك:

| المتغير | القيمة |
|---|---|
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_SECURE` | `true` |
| `SMTP_USER` | عنوان Gmail المرسل |
| `SMTP_PASS` | كلمة مرور التطبيق الجديدة، بلا مسافات |
| `EMAIL_FROM` | `Hat Trick <your-email@gmail.com>` |
| `UPSTASH_REDIS_REST_URL` | رابط Upstash REST |
| `UPSTASH_REDIS_REST_TOKEN` | رمز Upstash REST السري |
| `OTP_HMAC_SECRET` | سر عشوائي طويل وفريد |
| `JWT_SECRET` | سر عشوائي آخر مختلف عن السابق |
| `APP_NAME` | `Hat Trick` (اختياري) |
| `ALLOWED_ORIGINS` | نطاقات الويب المسموحة مفصولة بفواصل (اختياري) |

لتوليد سرّين مختلفين محلياً باستخدام Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

لا تضع قيم الأسرار في `vercel.json` أو `.env.example` أو داخل APK. ملف `.env.example` يحتوي أسماء المتغيرات فقط.

## 4) النشر على Vercel

1. ارفع محتويات هذا المجلد إلى مستودع خاص في GitHub، أو استورد المجلد في Vercel.
2. في Vercel اختر Add New → Project واربط المستودع.
3. أضف متغيرات البيئة المذكورة أعلاه.
4. اضغط Deploy.
5. بعد النشر سيكون عنوان API هو نطاق مشروعك، مثلاً `https://your-project.vercel.app`.

لا يحتاج المشروع إلى قاعدة بيانات تقليدية أو خادم دائم؛ Upstash Redis يحفظ حالة OTP ومحددات المعدل.

## 5) نقاط النهاية

### إرسال الرمز

`POST /api/send-otp`

JSON:

```json
{
  "email": "user@example.com"
}
```

نجاح (200):

```json
{
  "ok": true,
  "message": "تم إرسال رمز التحقق إلى بريدك الإلكتروني.",
  "expiresInSeconds": 600,
  "resendAfterSeconds": 60
}
```

### التحقق من الرمز

`POST /api/verify-otp`

JSON:

```json
{
  "email": "user@example.com",
  "code": "123456"
}
```

نجاح (200) يعيد `accessToken` من نوع Bearer وصالحاً لمدة 7 أيام. خزّنه في مخزن آمن على الجهاز، ولا تعتبر المستخدم مسجلاً بمجرد أن يضغط زر التحقق؛ انتظر استجابة `verified: true`.

رمز خطأ (401): `WRONG_CODE` مع `attemptsRemaining`.

ثلاث محاولات خاطئة (429): `TOO_MANY_ATTEMPTS` مع `retryAfterSeconds`.

إعادة إرسال قبل 60 ثانية (429): `RESEND_COOLDOWN` مع `retryAfterSeconds`.

### التحقق من جلسة الدخول

`POST /api/verify-session`

Header:

```text
Authorization: Bearer ACCESS_TOKEN
```

نجاح (200): يعيد `authenticated: true` والبريد المرتبط بالرمز.

## 6) اختبار سريع

بعد النشر، استبدل النطاق بعنوان مشروعك:

```bash
curl -X POST https://YOUR-PROJECT.vercel.app/api/send-otp \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com"}'
```

ثم أرسل الرمز الذي وصل إلى البريد:

```bash
curl -X POST https://YOUR-PROJECT.vercel.app/api/verify-otp \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","code":"123456"}'
```

## ملاحظات تكامل التطبيق

- التطبيق يستدعي نطاق Vercel فقط؛ لا يحتاج ولا يجوز أن يحتوي على SMTP password أو Upstash token أو JWT secret.
- لا تُضمّن رمز OTP أو أي سر في سجلات التطبيق.
- بعد نجاح التحقق احفظ `accessToken` بشكل آمن. عند فتح التطبيق لاحقاً، أرسل الرمز إلى `/api/verify-session` لتأكيد الجلسة.
- هذا المشروع يثبت ملكية البريد ويصدر جلسة موقعة. اربط صلاحيات الحساب وبيانات المستخدم على خادم موثوق، ولا تمنح Premium أو الإدارة اعتماداً على قيمة محلية داخل APK.
- إذا كان التطبيق Web، املأ `ALLOWED_ORIGINS` بنطاقه الفعلي. تطبيق Android الأصلي عادة لا يرسل Origin، لذلك يمكن تركه فارغاً إذا كان الاستخدام محصوراً بالتطبيق الأصلي مع الاعتماد على حدود المعدل.
