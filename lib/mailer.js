import nodemailer from "nodemailer";
import { getSmtpConfig } from "./config.js";

export async function sendOtpEmail(to, code, ttlSeconds) {
  const config = getSmtpConfig();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  const minutes = Math.floor(ttlSeconds / 60);
  const subject = `رمز تسجيل الدخول إلى ${config.appName}`;
  const text = [
    `مرحباً بك في ${config.appName}.`,
    `رمز التحقق الخاص بك هو: ${code}`,
    `تنتهي صلاحية الرمز خلال ${minutes} دقائق.`,
    "لا تشارك هذا الرمز مع أي شخص.",
    "إذا لم تطلب تسجيل الدخول، فتجاهل هذه الرسالة.",
  ].join("\n");

  const html = `
  <!doctype html>
  <html lang="ar" dir="rtl">
    <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body style="margin:0;padding:32px 12px;background:#090d18;font-family:Arial,Tahoma,sans-serif;color:#f5f7fb;">
      <div style="max-width:520px;margin:0 auto;background:#111a2b;border:1px solid #263653;border-radius:22px;overflow:hidden;">
        <div style="padding:30px 28px 24px;text-align:center;background:linear-gradient(135deg,#152744,#101827);">
          <div style="display:inline-block;padding:9px 16px;border:1px solid #d5aa52;border-radius:999px;color:#e8c477;font-size:12px;font-weight:bold;letter-spacing:2px;">HAT TRICK</div>
          <h1 style="margin:22px 0 8px;font-size:25px;color:#ffffff;">تأكيد تسجيل الدخول</h1>
          <p style="margin:0;color:#aebbd0;font-size:14px;line-height:1.9;">استخدم رمز التحقق التالي للمتابعة إلى حسابك.</p>
        </div>
        <div style="padding:30px 24px;text-align:center;">
          <div style="margin:0 auto 16px;padding:19px 8px;max-width:340px;border:1px solid #876d39;border-radius:16px;background:#0c1423;color:#f2ca72;font-size:36px;font-weight:800;letter-spacing:10px;direction:ltr;unicode-bidi:bidi-override;">${code}</div>
          <p style="margin:0;color:#aebbd0;font-size:13px;line-height:1.9;">تنتهي صلاحية الرمز خلال <strong style="color:#f2ca72;">${minutes} دقائق</strong>، ويمكن استخدامه مرة واحدة فقط.</p>
          <div style="height:1px;margin:26px 0;background:#29364d;"></div>
          <p style="margin:0;color:#d1d9e6;font-size:13px;line-height:1.9;">لأمان حسابك، لا تشارك هذا الرمز مع أي شخص من فريق الدعم أو غيره.</p>
          <p style="margin:18px 0 0;color:#72819a;font-size:12px;line-height:1.8;">إذا لم تطلب تسجيل الدخول، يمكنك تجاهل هذه الرسالة.</p>
        </div>
        <div style="padding:16px;text-align:center;background:#0d1421;color:#718098;font-size:11px;">رسالة آلية من ${config.appName} · لا ترد على هذا البريد</div>
      </div>
    </body>
  </html>`;

  await transporter.sendMail({
    from: config.from,
    to,
    subject,
    text,
    html,
  });
}
