import { createHmac } from "node:crypto";
import { getOtpConfig } from "./config.js";

export function digestEmail(email) {
  const { secret } = getOtpConfig();
  return createHmac("sha256", secret).update(`email:${email}`).digest("hex");
}

export function digestOtp(email, code) {
  const { secret } = getOtpConfig();
  return createHmac("sha256", secret).update(`otp:${email}:${code}`).digest("hex");
}

export function digestIp(ip) {
  const { secret } = getOtpConfig();
  return createHmac("sha256", secret).update(`ip:${ip}`).digest("hex");
}
