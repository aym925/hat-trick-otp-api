import { randomInt } from "node:crypto";
import { getOtpConfig } from "../lib/config.js";
import { sendOtpEmail } from "../lib/mailer.js";
import { getRedis } from "../lib/redis.js";
import { digestEmail, digestIp, digestOtp } from "../lib/otp.js";
import { SEND_OTP_SCRIPT, ROLLBACK_SEND_SCRIPT } from "../lib/scripts.js";
import { getClientIp, normalizeEmail, prepareRequest, readJsonBody, sendJson } from "../lib/http.js";

export default async function handler(req, res) {
  if (!prepareRequest(req, res)) return;

  const body = readJsonBody(req);
  const email = normalizeEmail(body?.email);
  if (!email) {
    return sendJson(res, 400, { ok: false, error: "INVALID_EMAIL", message: "أدخل بريداً إلكترونياً صحيحاً." });
  }

  try {
    const config = getOtpConfig();
    const redis = getRedis();
    const emailId = digestEmail(email);
    const clientIp = getClientIp(req);
    // If the hosting layer supplies no IP header, fall back to a per-email bucket
    // rather than accidentally rate-limiting every user under one shared "unknown" key.
    const ipId = digestIp(clientIp === "unknown" ? `email:${email}` : clientIp);
    const otpKey = `hat-trick:otp:${emailId}`;
    const cooldownKey = `hat-trick:cooldown:${emailId}`;
    const lockKey = `hat-trick:lock:${emailId}`;
    const ipKey = `hat-trick:ip-send:${ipId}`;
    const attemptsKey = `hat-trick:attempts:${emailId}`;

    const code = String(randomInt(100000, 1000000));
    const codeHash = digestOtp(email, code);

    const result = await redis.eval(
      SEND_OTP_SCRIPT,
      [otpKey, cooldownKey, lockKey, ipKey, attemptsKey],
      [codeHash, config.ttlSeconds, 600, 20],
    );

    const [allowed, reason, rawTtl] = result;
    const retryAfterSeconds = Math.max(1, Number(rawTtl) || 1);

    if (Number(allowed) !== 1) {
      if (reason === "LOCKED") {
        return sendJson(res, 429, {
          ok: false,
          error: "TEMPORARILY_LOCKED",
          message: "تم إيقاف المحاولات مؤقتاً. حاول بعد انتهاء مدة الانتظار.",
          retryAfterSeconds,
        }, { "Retry-After": retryAfterSeconds });
      }
      if (reason === "COOLDOWN") {
        return sendJson(res, 429, {
          ok: false,
          error: "RESEND_COOLDOWN",
          message: "انتظر قليلاً قبل طلب رمز جديد.",
          retryAfterSeconds,
        }, { "Retry-After": retryAfterSeconds });
      }
      return sendJson(res, 429, {
        ok: false,
        error: "RATE_LIMITED",
        message: "وصلت إلى الحد المؤقت للطلبات. حاول لاحقاً.",
        retryAfterSeconds,
      }, { "Retry-After": retryAfterSeconds });
    }

    try {
      await sendOtpEmail(email, code, config.ttlSeconds);
    } catch {
      await redis.eval(ROLLBACK_SEND_SCRIPT, [otpKey, cooldownKey], [codeHash]);
      console.error("OTP_EMAIL_DELIVERY_FAILED");
      return sendJson(res, 503, {
        ok: false,
        error: "EMAIL_DELIVERY_FAILED",
        message: "تعذر إرسال الرسالة حالياً. حاول لاحقاً.",
      });
    }

    return sendJson(res, 200, {
      ok: true,
      message: "تم إرسال رمز التحقق إلى بريدك الإلكتروني.",
      expiresInSeconds: config.ttlSeconds,
      resendAfterSeconds: config.cooldownSeconds,
    });
  } catch {
    console.error("OTP_SEND_ENDPOINT_FAILED");
    return sendJson(res, 500, { ok: false, error: "SERVER_ERROR", message: "حدث خطأ في الخادم. حاول لاحقاً." });
  }
}
