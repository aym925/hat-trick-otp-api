import jwt from "jsonwebtoken";
import { getJwtConfig, getOtpConfig } from "../lib/config.js";
import { getRedis } from "../lib/redis.js";
import { digestEmail, digestOtp } from "../lib/otp.js";
import { VERIFY_OTP_SCRIPT } from "../lib/scripts.js";
import { normalizeEmail, prepareRequest, readJsonBody, sendJson } from "../lib/http.js";

export default async function handler(req, res) {
  if (!prepareRequest(req, res)) return;

  const body = readJsonBody(req);
  const email = normalizeEmail(body?.email);
  const code = typeof body?.code === "string" ? body.code.trim() : String(body?.code ?? "").trim();

  if (!email || !/^\d{6}$/.test(code)) {
    return sendJson(res, 400, {
      ok: false,
      verified: false,
      error: "INVALID_INPUT",
      message: "تحقق من البريد الإلكتروني والرمز المكوّن من 6 أرقام.",
    });
  }

  try {
    const otpConfig = getOtpConfig();
    const jwtConfig = getJwtConfig();
    const redis = getRedis();
    const emailId = digestEmail(email);
    const otpKey = `hat-trick:otp:${emailId}`;
    const attemptsKey = `hat-trick:attempts:${emailId}`;
    const lockKey = `hat-trick:lock:${emailId}`;
    const candidateHash = digestOtp(email, code);

    const result = await redis.eval(
      VERIFY_OTP_SCRIPT,
      [otpKey, attemptsKey, lockKey],
      [candidateHash, otpConfig.ttlSeconds],
    );

    const [verified, reason, detail] = result;
    if (Number(verified) !== 1) {
      if (reason === "LOCKED") {
        const retryAfterSeconds = Math.max(1, Number(detail) || 300);
        return sendJson(res, 429, {
          ok: false,
          verified: false,
          error: "TOO_MANY_ATTEMPTS",
          message: "تم تجاوز عدد المحاولات. أعد المحاولة بعد 5 دقائق تقريباً.",
          retryAfterSeconds,
        }, { "Retry-After": retryAfterSeconds });
      }
      if (reason === "WRONG") {
        return sendJson(res, 401, {
          ok: false,
          verified: false,
          error: "WRONG_CODE",
          message: "رمز التحقق غير صحيح.",
          attemptsRemaining: Number(detail),
        });
      }
      return sendJson(res, 400, {
        ok: false,
        verified: false,
        error: "CODE_EXPIRED_OR_MISSING",
        message: "الرمز منتهي الصلاحية أو غير موجود. اطلب رمزاً جديداً.",
      });
    }

    const accessToken = jwt.sign(
      { email, email_verified: true },
      jwtConfig.secret,
      {
        algorithm: "HS256",
        expiresIn: jwtConfig.expiresIn,
        issuer: jwtConfig.issuer,
        audience: jwtConfig.audience,
        subject: email,
      },
    );

    return sendJson(res, 200, {
      ok: true,
      verified: true,
      message: "تم التحقق من بريدك بنجاح.",
      email,
      tokenType: "Bearer",
      accessToken,
      expiresIn: 604800,
    });
  } catch {
    console.error("OTP_VERIFY_ENDPOINT_FAILED");
    return sendJson(res, 500, { ok: false, verified: false, error: "SERVER_ERROR", message: "حدث خطأ في الخادم. حاول لاحقاً." });
  }
}
